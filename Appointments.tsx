import { Feather } from '@expo/vector-icons';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { dateFormat } from './CounselorInbox';
import { studentInfoText, type StudentInfo } from './studentInfo';
import type { Palette } from './theme';

type Meeting = {
  id: string;
  student: string | null;
  info?: StudentInfo | null;
  created_at: string;
  met_at: string | null;
};
type Overview = { assigned: boolean; items: Meeting[] };

export function longDate(day: string) {
  const date = new Date(day + 'T12:00:00Z');
  const months = 'Ocak Şubat Mart Nisan Mayıs Haziran Temmuz Ağustos Eylül Ekim Kasım Aralık'.split(' ');
  const names = 'Pazar Pazartesi Salı Çarşamba Perşembe Cuma Cumartesi'.split(' ');
  return [date.getUTCDate(), months[date.getUTCMonth()], date.getUTCFullYear(), names[date.getUTCDay()]].join(
    ' ',
  );
}

export function useAppointments(client: SupabaseClient, visible: boolean, counselor: boolean) {
  const [data, setData] = useState<Overview>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const current = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await client.rpc('meeting_overview').abortSignal(controller.signal);
      if (current.current !== controller) return;
      if (response.error || !response.data) throw response.error;
      setData(response.data);
      setFailed(false);
    } catch {
      if (current.current === controller) setFailed(true);
    } finally {
      clearTimeout(timer);
    }
  }, [client]);

  useEffect(() => {
    const check = () => {
      if (AppState.currentState === 'active' && !locked.current) void refresh();
    };
    check();
    const timer = setInterval(check, visible ? 20000 : 60000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
      current.current?.abort();
      current.current = null;
    };
  }, [refresh, visible]);

  async function mutate(name: 'request_meeting' | 'complete_meeting', args?: { p_id: string }) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const { error } = await client.rpc(name, args).abortSignal(controller.signal);
      if (error) {
        const messages: Record<string, string> = {
          P0002: 'Bu talep artık listede değil.',
          '42501': 'Şu an gönderilemedi. Okul danışmanınla konuşabilirsin.',
        };
        Alert.alert('İşlem tamamlanamadı', messages[error.code] ?? 'Biraz sonra tekrar dene.');
      }
    } catch {
      Alert.alert('Bağlantı kurulamadı', 'Biraz sonra tekrar dene.');
    } finally {
      clearTimeout(timer);
      await refresh();
      locked.current = false;
      setBusy(false);
    }
  }

  const badge = counselor && data?.items.some((m) => !m.met_at);
  return { data, failed, refresh, busy, mutate, badge };
}

export function Appointments({
  model,
  colors,
  counselor,
}: {
  model: ReturnType<typeof useAppointments>;
  colors: Palette;
  counselor: boolean;
}) {
  const { data, failed, refresh, busy, mutate } = model;
  const s = styles(colors);
  const action = (title: string, run: () => void, primary = false) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      onPress={run}
      style={({ pressed }) => [s.action, primary && s.primary, (busy || pressed) && s.dim]}
    >
      <Text style={[s.link, primary && { color: colors.onAccent }]}>{title}</Text>
    </Pressable>
  );
  if (failed || !data)
    return failed ? (
      <View style={s.card}>
        <Text style={s.text}>Randevular alınamadı.</Text>
        {action('Tekrar dene', refresh)}
      </View>
    ) : (
      <ActivityIndicator color={colors.accent} />
    );
  const waiting = data.items.filter((m) => !m.met_at);
  const history = data.items.filter((m) => m.met_at);
  const when = (value: string) => dateFormat.format(new Date(value));
  function confirm(m: Meeting) {
    Alert.alert(
      m.student ?? 'Görüşme talebi',
      'Bu öğrencinin görüşme talebi görüşüldü olarak işaretlensin mi?',
      [
        { text: 'Hayır', style: 'cancel' },
        { text: 'Evet', onPress: () => void mutate('complete_meeting', { p_id: m.id }) },
      ],
    );
  }
  return (
    <>
      <View style={s.row}>
        <Text accessibilityRole="header" style={s.heading}>
          {counselor ? 'Randevular' : 'Randevularım'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Randevuları yenile"
          disabled={busy}
          style={s.action}
          onPress={refresh}
        >
          <Feather name="refresh-cw" size={18} color={colors.accent} />
        </Pressable>
      </View>
      {counselor ? (
        <>
          <Text style={s.title}>Görüşme talepleri</Text>
          {!waiting.length && <Text style={s.muted}>Bekleyen görüşme talebi yok.</Text>}
          {waiting.map((m) => (
            <View key={m.id} style={s.card}>
              <Text style={s.title}>{m.student}</Text>
              {m.info && <Text style={s.muted}>{studentInfoText(m.info)}</Text>}
              <Text style={s.text}>Bu öğrenci randevu istiyor.</Text>
              <Text style={s.muted}>{when(m.created_at)}</Text>
              {action('Görüştüm', () => confirm(m), true)}
            </View>
          ))}
        </>
      ) : waiting.length ? (
        <View style={s.card}>
          <Text accessibilityLiveRegion="polite" style={s.title}>
            Görüşme talebin danışmanına iletildi.
          </Text>
          <Text style={s.text}>Danışmanın seninle yüz yüze görüşecek.</Text>
          <Text style={s.muted}>{when(waiting[0].created_at)}</Text>
        </View>
      ) : data.assigned ? (
        <View style={s.card}>
          <Text style={s.text}>Danışmanınla yüz yüze konuşmak istersen ona haber verebilirsin.</Text>
          {action('Randevu istiyorum', () => void mutate('request_meeting'), true)}
        </View>
      ) : (
        <Text style={s.text}>Randevu için önce okulunun sana bir danışman ataması gerekiyor.</Text>
      )}
      <Text style={s.title}>Geçmiş</Text>
      {!history.length && <Text style={s.muted}>Henüz tamamlanan görüşme yok.</Text>}
      {history.map((m) => (
        <View key={m.id} style={s.card}>
          <View style={s.row}>
            <Text style={[s.title, { flex: 1 }]}>{counselor ? m.student : when(m.met_at!)}</Text>
            <Text style={s.badge}>Görüşüldü</Text>
          </View>
          {counselor && m.info && <Text style={s.muted}>{studentInfoText(m.info)}</Text>}
          {counselor && <Text style={s.muted}>{when(m.met_at!)}</Text>}
        </View>
      ))}
    </>
  );
}

export const styles = (c: Palette) =>
  StyleSheet.create({
    heading: { fontSize: 25, fontWeight: '800', color: c.text, letterSpacing: -0.6, flexShrink: 1 },
    title: { fontSize: 17, lineHeight: 23, fontWeight: '700', color: c.text },
    text: { fontSize: 15, lineHeight: 22, color: c.text },
    muted: { fontSize: 13, lineHeight: 19, color: c.muted },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
    card: {
      backgroundColor: c.surface,
      borderColor: c.border,
      borderWidth: 1,
      borderRadius: 20,
      padding: 16,
      gap: 12,
    },
    action: {
      padding: 12,
      minHeight: 46,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: c.highlight,
      flexShrink: 1,
    },
    primary: { backgroundColor: c.accent },
    link: { fontSize: 15, fontWeight: '700', textAlign: 'center', color: c.accent },
    dim: { opacity: 0.52 },
    option: {
      padding: 12,
      minHeight: 46,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
      justifyContent: 'space-between',
    },
    selected: { backgroundColor: c.highlight, borderColor: c.accent },
    badge: {
      fontWeight: '700',
      fontSize: 12,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 12,
      backgroundColor: c.highlight,
      color: c.accent,
    },
  });
