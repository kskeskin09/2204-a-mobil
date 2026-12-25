import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Pressable, Text, TextInput, View } from 'react-native';
import { styles } from './Appointments';
import { dateFormat } from './CounselorInbox';
import { MoodChart, moodLabel, type MoodEntry } from './Mood';
import { findStudents, supportRpc, type Assignment } from './StudentSupport';
import { studentInfoText, type StudentInfo } from './studentInfo';
import type { Palette } from './theme';
import { videoPool } from './videos';

type Detail = {
  moods: MoodEntry[];
  reports: { id: string; created_at: string; message: string }[];
  meetings: { id: string; created_at: string; met_at: string | null }[];
  videos: string[];
};
type Props = { client: SupabaseClient; colors: Palette };

function useRpc<T>(client: SupabaseClient, name: string, args?: Record<string, unknown>) {
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(true);
  const mounted = useRef(true);
  async function load() {
    setBusy(true);
    try {
      const response = await supportRpc(client, name, args);
      if (response.error) throw response.error;
      if (!mounted.current) return;
      setData(response.data);
      setFailed(false);
    } catch {
      if (mounted.current) setFailed(true);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  useEffect(() => {
    mounted.current = true;
    void load();
    return () => {
      mounted.current = false;
    };
  }, []);
  return { data, failed, busy, load };
}

export function Students({ client, colors, onNavigate }: Props & { onNavigate: () => void }) {
  const [student, setStudent] = useState<Assignment>();
  const [search, setSearch] = useState('');
  const { data, failed, busy, load } = useRpc<Assignment[]>(client, 'assigned_videos');
  const s = styles(colors);
  function open(next?: Assignment) {
    setStudent(next);
    onNavigate();
  }
  if (student) {
    return (
      <StudentDetail
        key={student.id}
        client={client}
        colors={colors}
        student={student}
        onBack={() => open()}
      />
    );
  }
  const rows = data && findStudents(data, search);
  return (
    <>
      <Header colors={colors} title="Öğrencilerim" busy={busy} onRefresh={load} />
      {failed && (
        <Text accessibilityRole="alert" style={s.text}>
          Öğrenciler alınamadı. Listeyi yenile.
        </Text>
      )}
      {!!data?.length && (
        <TextInput
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Ad, sınıf veya okul no ara"
          accessibilityLabel="Öğrenci ara"
          placeholderTextColor={colors.muted}
          style={[s.card, s.text]}
        />
      )}
      {data && !data.length && <Text style={s.muted}>Atanmış öğrenci yok.</Text>}
      {!!data?.length && !rows?.length && <Text style={s.muted}>Aramana uyan öğrenci yok.</Text>}
      {rows?.map((r) => (
        <Pressable key={r.id} accessibilityRole="button" style={s.card} onPress={() => open(r)}>
          <Text style={s.title}>{r.label}</Text>
          {r.info && <Text style={s.muted}>{studentInfoText(r.info)}</Text>}
        </Pressable>
      ))}
    </>
  );
}

function Header({
  colors,
  title,
  busy,
  onRefresh,
}: {
  colors: Palette;
  title: string;
  busy: boolean;
  onRefresh: () => void;
}) {
  const s = styles(colors);
  return (
    <View style={s.row}>
      <Text accessibilityRole="header" style={s.heading}>
        {title}
      </Text>
      <Pressable accessibilityRole="button" style={s.action} disabled={busy} onPress={onRefresh}>
        {busy ? <ActivityIndicator color={colors.accent} /> : <Text style={s.link}>Yenile</Text>}
      </Pressable>
    </View>
  );
}

function StudentDetail({
  client,
  colors,
  student,
  onBack,
}: Props & { student: Assignment; onBack: () => void }) {
  const { data, failed, busy, load } = useRpc<Detail>(client, 'student_detail', { p_student: student.id });
  const s = styles(colors);
  const back = useRef(onBack);
  back.current = onBack;
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back.current();
      return true;
    });
    return () => subscription.remove();
  }, []);
  const latest = data?.moods[0];
  const videos = videoPool.filter((v) => data?.videos.includes(v.id));
  return (
    <>
      <Pressable
        accessibilityRole="button"
        style={[s.action, { alignSelf: 'flex-start' }]}
        onPress={onBack}
      >
        <Text style={s.link}>‹ Öğrenci listesi</Text>
      </Pressable>
      <Header colors={colors} title="Öğrenci detayı" busy={busy} onRefresh={load} />
      <View>
        <Text style={s.title}>{student.label ?? student.id}</Text>
        {student.info && <Text style={s.text}>{studentInfoText(student.info)}</Text>}
      </View>
      {failed && (
        <Text accessibilityRole="alert" style={s.text}>
          Öğrenci bilgileri alınamadı. Yenileyip tekrar dene.
        </Text>
      )}
      {data && (
        <>
          <View style={s.card}>
            <Text style={s.title}>Duygu durumu</Text>
            {latest && <Text style={s.text}>Son kayıt: {moodLabel(latest.mood)}</Text>}
            <MoodChart entries={data.moods} colors={colors} />
          </View>
          <View style={s.card}>
            <Text style={s.title}>Bildirimler</Text>
            {!data.reports.length && <Text style={s.muted}>Adıyla gönderdiği bildirim yok.</Text>}
            {data.reports.map((r) => (
              <View key={r.id} style={s.option}>
                <Text style={s.muted}>{dateFormat.format(new Date(r.created_at))}</Text>
                <Text style={s.text}>{r.message}</Text>
              </View>
            ))}
          </View>
          <View style={s.card}>
            <Text style={s.title}>Görüşme talepleri</Text>
            {!data.meetings.length && <Text style={s.muted}>Görüşme talebi yok.</Text>}
            {data.meetings.map((m) => (
              <View key={m.id} style={s.option}>
                <Text style={s.text}>{m.met_at ? 'Görüşüldü' : 'Bekliyor'}</Text>
                <Text style={s.muted}>Talep: {dateFormat.format(new Date(m.created_at))}</Text>
                {m.met_at && (
                  <Text style={s.muted}>Görüşme: {dateFormat.format(new Date(m.met_at))}</Text>
                )}
              </View>
            ))}
          </View>
          <View style={s.card}>
            <Text style={s.title}>Önerdiğin videolar</Text>
            {!videos.length && <Text style={s.muted}>Henüz video önermedin.</Text>}
            {videos.map((v) => (
              <Text key={v.id} style={s.text}>
                {v.title}
              </Text>
            ))}
          </View>
        </>
      )}
    </>
  );
}

/** The student's own card in the settings tab. Hidden until the school has added the details. */
export function MyDetails({ client, colors }: Props) {
  const { data } = useRpc<(StudentInfo & { name: string }) | null>(client, 'my_details');
  const s = styles(colors);
  if (!data) return null;
  return (
    <View style={[s.card, { gap: 4 }]}>
      <Text accessibilityRole="header" style={s.title}>
        {data.name}
      </Text>
      <Text style={s.text}>{studentInfoText(data)}</Text>
    </View>
  );
}

/** Sends a request, never deletes by itself. Hidden while its state is unknown. */
export function DeleteAccount({ client, colors }: Props) {
  const { data, load } = useRpc<boolean>(client, 'deletion_request');
  const [saving, setSaving] = useState(false);
  const s = styles(colors);
  if (data === undefined) return null;
  async function send(wanted: boolean) {
    setSaving(true);
    try {
      const { error } = await supportRpc(client, 'deletion_request', { p_wanted: wanted });
      if (error) throw error;
      await load();
    } catch {
      Alert.alert('Gönderilemedi', 'Biraz sonra tekrar dene.');
    } finally {
      setSaving(false);
    }
  }
  function confirm() {
    Alert.alert('Emin misin?', 'Hesabın bir hafta içinde silinir.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Evet, sil', style: 'destructive', onPress: () => void send(true) },
    ]);
  }
  if (data) {
    return (
      <View style={[s.card, s.row]}>
        <Text accessibilityLiveRegion="polite" style={[s.text, { flex: 1 }]}>
          Hesabın silinecek.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hesabımı silmekten vazgeç"
          disabled={saving}
          style={[s.action, saving && s.dim]}
          onPress={() => void send(false)}
        >
          <Text style={s.link}>Vazgeç</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      disabled={saving}
      style={[s.action, { backgroundColor: 'transparent' }, saving && s.dim]}
      onPress={confirm}
    >
      <Text style={[s.link, { color: colors.clay }]}>Hesabımı sil</Text>
    </Pressable>
  );
}
