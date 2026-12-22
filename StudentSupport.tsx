import Slider from '@react-native-community/slider';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, TextInput, View } from 'react-native';
import { longDate, styles } from './Appointments';
import { MoodChart, MoodFace, moods } from './Mood';
import type { Palette } from './theme';
import { videoPool, type Video } from './videos';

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
type Entry = { week: string; mood: number; note: string; shared: boolean };
type Diary = { week: string; entries: Entry[] };
const middleMood = 3;

export function Journal({ client, colors }: Props) {
  const [diary, setDiary] = useState<Diary>();
  const [mood, setMood] = useState(middleMood);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const s = styles(colors);
  async function load(action: 'list' | 'save' | 'delete') {
    setBusy(true);
    try {
      const { data, error } = await supportRpc(client, 'mood_diary', {
        p_action: action,
        p_mood: Math.round(mood),
        p_note: note.trim(),
      });
      if (error) throw error;
      const value: Diary = data;
      const current = value.entries.find((e) => e.week === value.week);
      setDiary(value);
      setMood(current?.mood ?? middleMood);
      setNote(current?.note ?? '');
      setFailed(false);
      if (action !== 'list')
        Alert.alert(action === 'save' ? 'Günlüğün kaydedildi' : 'Bu haftanın kaydı silindi');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void load('list');
  }, []);
  const existing = diary?.entries.some((e) => e.week === diary.week);
  return (
    <View style={s.card}>
      <Text style={s.title}>Kendini nasıl hissediyorsun?</Text>
      <Text style={s.muted}>
        Günlük isteğe bağlıdır. Burada paylaştıkların sen ve psikolojik danışmanının arasında kalır. Yabancı
        hiç kimse göremez.
      </Text>
      {failed && (
        <Text accessibilityRole="alert" style={s.text}>
          İşlem tamamlanamadı. Tekrar dene.
        </Text>
      )}
      {!diary && !busy && (
        <Pressable style={s.action} onPress={() => load('list')}>
          <Text style={s.link}>Tekrar dene</Text>
        </Pressable>
      )}
      {busy && <ActivityIndicator color={colors.accent} />}
      {diary && (
        <>
          <Text style={s.muted}>{longDate(diary.week)} haftası</Text>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <MoodFace value={mood} size={132} />
            <Text style={s.title}>{moods[Math.round(mood) - 1]}</Text>
          </View>
          <View style={s.row}>
            <MoodFace value={1} size={32} />
            <Slider
              style={{ flex: 1, height: 48 }}
              minimumValue={1}
              maximumValue={5}
              value={mood}
              disabled={busy}
              onValueChange={setMood}
              onSlidingComplete={(value) => setMood(Math.round(value))}
              minimumTrackTintColor={colors.accent}
              maximumTrackTintColor={colors.muted}
              thumbTintColor={colors.accent}
              accessibilityLabel="Duygu durumu, soldan sağa mutsuzdan mutluya"
              accessibilityValue={{ text: moods[Math.round(mood) - 1] }}
            />
            <MoodFace value={5} size={32} />
          </View>
          <TextInput
            multiline
            maxLength={500}
            editable={!busy}
            value={note}
            onChangeText={setNote}
            accessibilityLabel="Haftalık notum"
            placeholder="İstersen kendine kısa bir not yaz…"
            placeholderTextColor={colors.muted}
            style={[s.option, s.text, { minHeight: 95, textAlignVertical: 'top' }]}
          />
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={[s.action, s.primary, busy && s.dim]}
            onPress={() => load('save')}
          >
            <Text style={[s.link, { color: colors.onAccent }]}>{existing ? 'Güncelle' : 'Kaydet'}</Text>
          </Pressable>
          {existing && (
            <Pressable
              disabled={busy}
              accessibilityRole="button"
              style={s.action}
              onPress={() =>
                Alert.alert('Bu haftanın kaydı silinsin mi?', undefined, [
                  { text: 'Vazgeç' },
                  { text: 'Sil', style: 'destructive', onPress: () => void load('delete') },
                ])
              }
            >
              <Text style={s.link}>Bu haftayı sil</Text>
            </Pressable>
          )}
          <Text style={s.title}>Zaman içinde duygun</Text>
          <MoodChart entries={diary.entries} colors={colors} />
          {diary.entries
            .filter((e) => e.week !== diary.week)
            .map((e) => (
              <View key={e.week} style={s.option}>
                <Text style={s.muted}>{longDate(e.week)} haftası</Text>
                <Text style={s.title}>{moods[e.mood - 1]}</Text>
                {!!e.note && <Text style={s.text}>{e.note}</Text>}
                {!e.shared && <Text style={s.muted}>Bu kaydı yalnızca sen görürsün.</Text>}
              </View>
            ))}
        </>
      )}
    </View>
  );
}

export type Assignment = { id: string; label: string | null; videos: string[] };

export function Recommendations({
  client,
  colors,
  counselor,
  card,
  catalog,
}: Props & {
  counselor: boolean;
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
  const person = counselor ? rows.find((r) => r.id === selected) : rows[0];
  const videos = videoPool.filter((v) => person?.videos.includes(v.id));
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
                <Text style={s.muted}>{person.id}</Text>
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
                placeholder="E-posta veya hesap kodu ara"
                accessibilityLabel="Öğrenci ara"
                placeholderTextColor={colors.muted}
                style={[s.card, s.text]}
              />
              {!busy && !rows.length && <Text style={s.muted}>Atanmış öğrenci yok.</Text>}
              {rows
                .filter((r) => (r.label + ' ' + r.id).toLowerCase().includes(search.trim().toLowerCase()))
                .map((r) => (
                  <Pressable
                    key={r.id}
                    accessibilityRole="button"
                    style={s.card}
                    onPress={() => setSelected(r.id)}
                  >
                    <Text style={s.title}>{r.label}</Text>
                    <Text style={s.muted}>{r.id}</Text>
                    <Text style={s.text}>{r.videos.length} öneri</Text>
                  </Pressable>
                ))}
            </>
          )}
        </>
      ) : !busy && !videos.length ? (
        <View style={s.card}>
          <Text style={s.text}>Danışmanın henüz sana video önermedi.</Text>
          <Pressable accessibilityRole="button" style={s.action} onPress={catalog}>
            <Text style={s.link}>Tüm videoları gör</Text>
          </Pressable>
        </View>
      ) : (
        videos.map(card)
      )}
    </>
  );
}
