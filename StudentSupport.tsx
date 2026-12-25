import { Feather } from '@expo/vector-icons';
import type { SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'expo-crypto';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, Text, TextInput, View } from 'react-native';
import { styles } from './Appointments';
import { dateFormat } from './CounselorInbox';
import { MoodChart, MoodPicker, moodLabel, type MoodEntry } from './Mood';
import { studentInfoText, type StudentInfo } from './studentInfo';
import type { Palette } from './theme';
import { normalize, videoPool, type Video } from './videos';

export async function supportRpc(client: SupabaseClient, name: string, args?: Record<string, unknown>) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    return await client.rpc(name, args).abortSignal(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

type Props = { client: SupabaseClient; colors: Palette };
type Entry = MoodEntry & { id: string; note: string; weekly: boolean };
type Log = { wait: number; entries: Entry[] };
const middleMood = 3;
const dayFormat = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });
const pageSize = 10;

export function Journal({ client, colors }: Props) {
  const [entries, setEntries] = useState<Entry[]>();
  const [start, setStart] = useState({ mood: middleMood });
  const mood = useRef(middleMood);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [visible, setVisible] = useState(pageSize);
  const pendingId = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);
  const s = styles(colors);

  function resetMood(value: number) {
    mood.current = value;
    setStart({ mood: value });
  }
  async function refresh() {
    const { data, error } = await supportRpc(client, 'mood_log');
    if (error) throw error;
    if (!mounted.current) return;
    const log: Log = data;
    setEntries(log.entries);
    setSent(log.wait > 0);
    if (timer.current) clearTimeout(timer.current);
    if (log.wait > 0) {
      resetMood(log.entries[0].mood);
      setNote('');
      timer.current = setTimeout(() => {
        setSent(false);
        resetMood(middleMood);
      }, log.wait * 1000);
    }
  }
  async function run(change?: () => Promise<void>) {
    setBusy(true);
    try {
      await change?.();
      await refresh();
      if (mounted.current) setFailed(false);
    } catch {
      if (mounted.current) setFailed(true);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  useEffect(() => {
    mounted.current = true;
    void run();
    // Timers can pause in the background, so check again when the app returns.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && timer.current) void run();
    });
    return () => {
      mounted.current = false;
      subscription.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const send = () =>
    run(async () => {
      pendingId.current ??= randomUUID().toLowerCase();
      const { error } = await supportRpc(client, 'record_mood', {
        p_id: pendingId.current,
        p_mood: Number(mood.current.toFixed(2)),
        p_note: note.trim(),
      });
      // P0001 means a mood was already sent within the hour, for example from another phone.
      if (error && error.code !== 'P0001') throw error;
      pendingId.current = null;
    });
  const remove = (id: string) =>
    run(async () => {
      const { error } = await supportRpc(client, 'delete_mood', { p_id: id });
      if (error) throw error;
    });

  return (
    <View style={s.card}>
      <Text style={s.title}>Kendini nasıl hissediyorsun?</Text>
      <Text style={s.muted}>
        Burada paylaştıkların sen ve psikolojik danışmanının arasında kalır. Yabancı hiç kimse göremez.
      </Text>
      {failed && (
        <Text accessibilityRole="alert" style={s.text}>
          Bir sorun oluştu. Tekrar dene.
        </Text>
      )}
      {!entries && !busy && (
        <Pressable accessibilityRole="button" style={s.action} onPress={() => run()}>
          <Text style={s.link}>Tekrar dene</Text>
        </Pressable>
      )}
      {!entries && busy && <ActivityIndicator color={colors.accent} />}
      {entries && (
        <>
          <MoodPicker
            start={start}
            colors={colors}
            disabled={busy || sent}
            onChange={(value) => {
              pendingId.current = null;
              mood.current = value;
            }}
          />
          {!sent && (
            <TextInput
              multiline
              maxLength={500}
              editable={!busy}
              value={note}
              onChangeText={(value) => {
                pendingId.current = null;
                setNote(value);
              }}
              accessibilityLabel="Notum"
              placeholder="İstersen kısa bir not yaz…"
              placeholderTextColor={colors.muted}
              style={[s.option, s.text, { minHeight: 95, textAlignVertical: 'top' }]}
            />
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: busy || sent, busy }}
            disabled={busy || sent}
            style={[s.action, !sent && s.primary, busy && s.dim]}
            onPress={() => void send()}
          >
            <Text style={[s.link, !sent && { color: colors.onAccent }]}>{sent ? 'Gönderildi' : 'Gönder'}</Text>
          </Pressable>
          {!!entries.length && (
            <>
              <Text style={s.title}>Zaman içinde duygun</Text>
              <MoodChart entries={entries} colors={colors} />
            </>
          )}
          {entries.slice(0, visible).map((e) => (
            <View key={e.id} style={s.option}>
              <View style={s.row}>
                <Text style={[s.title, { flex: 1 }]}>{moodLabel(e.mood)}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Kaydı sil"
                  hitSlop={12}
                  disabled={busy}
                  onPress={() =>
                    Alert.alert('Bu kayıt silinsin mi?', undefined, [
                      { text: 'Vazgeç', style: 'cancel' },
                      { text: 'Sil', style: 'destructive', onPress: () => void remove(e.id) },
                    ])
                  }
                >
                  <Feather name="trash-2" size={17} color={colors.muted} />
                </Pressable>
              </View>
              <Text style={s.muted}>
                {e.weekly ? dayFormat.format(new Date(e.at)) + ' haftası' : dateFormat.format(new Date(e.at))}
              </Text>
              {!!e.note && <Text style={s.text}>{e.note}</Text>}
            </View>
          ))}
          {entries.length > visible && (
            <Pressable
              accessibilityRole="button"
              style={s.action}
              onPress={() => setVisible(visible + pageSize)}
            >
              <Text style={s.link}>Daha fazla göster</Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}

/** Watched videos move to their own section at the very bottom. */
export function VideoList({
  videos,
  watched,
  colors,
  card,
}: {
  videos: readonly Video[];
  watched: readonly string[];
  colors: Palette;
  card: (v: Video) => ReactNode;
}) {
  const done = videos.filter((v) => watched.includes(v.id));
  return (
    <>
      {videos.filter((v) => !watched.includes(v.id)).map(card)}
      {!!done.length && (
        <Text accessibilityRole="header" style={[styles(colors).title, { marginTop: 10 }]}>
          İzlendi
        </Text>
      )}
      {done.map(card)}
    </>
  );
}

export type Assignment = {
  id: string;
  label: string | null;
  info?: StudentInfo | null;
  videos: string[];
};

/** Turkish order and search over the name, class and school number. */
export function findStudents(rows: readonly Assignment[], search: string) {
  const words = normalize(search.trim()).split(/\s+/);
  return rows
    .filter((r) => {
      const content = normalize([r.label, studentInfoText(r.info)].join(' '));
      return words.every((word) => content.includes(word));
    })
    .sort((a, b) => (a.label ?? '').localeCompare(b.label ?? '', 'tr'));
}

export function Recommendations({
  client,
  colors,
  counselor,
  card,
  suggested,
  watched,
  catalog,
}: Props & {
  counselor: boolean;
  suggested: readonly string[];
  watched: readonly string[];
  card: (v: Video) => ReactNode;
  catalog: () => void;
}) {
  const [rows, setRows] = useState<Assignment[]>([]);
  const [selected, setSelected] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const locked = useRef(false);
  const s = styles(colors);
  async function update(video?: Video) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      if (video && person) {
        const { error } = await supportRpc(client, 'set_video_assignment', {
          p_student: person.id,
          p_video: video.id,
          p_enabled: !person.videos.includes(video.id),
        });
        if (error) throw error;
      }
      const { data, error } = await supportRpc(client, 'assigned_videos');
      if (error) throw error;
      setRows(data);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    void update();
  }, []);
  const found = findStudents(rows, search);
  const person = counselor ? rows.find((r) => r.id === selected) : rows[0];
  const videos = videoPool.filter(
    (v) => person?.videos.includes(v.id) || (!counselor && suggested.includes(v.id)),
  );
  return (
    <>
      <View style={s.row}>
        <Text style={s.title}>{counselor ? 'Öğrencilerim' : videos.length + ' video'}</Text>
        <Pressable accessibilityRole="button" style={s.action} disabled={busy} onPress={() => update()}>
          {busy ? <ActivityIndicator color={colors.accent} /> : <Text style={s.link}>Yenile</Text>}
        </Pressable>
      </View>
      {failed ? (
        <Text accessibilityRole="alert" style={s.text}>
          Öneriler alınamadı. Listeyi yenile.
        </Text>
      ) : counselor ? (
        <>
          {person ? (
            <>
              <View style={s.card}>
                <Text style={s.title}>{person.label}</Text>
                {person.info && <Text style={s.muted}>{studentInfoText(person.info)}</Text>}
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => setSelected('')}
                  style={s.action}
                >
                  <Text style={s.link}>Öğrenci değiştir</Text>
                </Pressable>
              </View>
              {videoPool.map((v) => (
                <View key={v.id} style={{ gap: 4 }}>
                  {card(v)}
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    style={[s.action, busy && s.dim]}
                    onPress={() => update(v)}
                  >
                    <Text style={s.link}>
                      {person.videos.includes(v.id) ? 'Önerilerden kaldır' : 'Öğrenciye öner'}
                    </Text>
                  </Pressable>
                </View>
              ))}
            </>
          ) : (
            <>
              <TextInput
                value={search}
                onChangeText={setSearch}
                autoCapitalize="none"
                placeholder="Ad, sınıf veya okul no ara"
                accessibilityLabel="Öğrenci ara"
                placeholderTextColor={colors.muted}
                style={[s.card, s.text]}
              />
              {!busy && !rows.length && <Text style={s.muted}>Atanmış öğrenci yok.</Text>}
              {!!rows.length && !found.length && <Text style={s.muted}>Aramana uyan öğrenci yok.</Text>}
              {found.map((r) => (
                <Pressable
                  key={r.id}
                  accessibilityRole="button"
                  style={s.card}
                  onPress={() => setSelected(r.id)}
                >
                  <Text style={s.title}>{r.label}</Text>
                  {r.info && <Text style={s.muted}>{studentInfoText(r.info)}</Text>}
                  <Text style={s.text}>{r.videos.length} öneri</Text>
                </Pressable>
              ))}
            </>
          )}
        </>
      ) : !busy && !videos.length ? (
        <View style={s.card}>
          <Text style={s.text}>Henüz sana önerilen bir video yok.</Text>
          <Pressable accessibilityRole="button" style={s.action} onPress={catalog}>
            <Text style={s.link}>Tüm videoları gör</Text>
          </Pressable>
        </View>
      ) : (
        <VideoList videos={videos} watched={watched} colors={colors} card={card} />
      )}
    </>
  );
}
