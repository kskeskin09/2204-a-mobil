import { Feather } from '@expo/vector-icons';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Palette } from './theme';

type Visit = {
  id: string;
  day: string;
  lesson: number;
  student: string | null;
  unread: boolean;
  status: 'approved' | 'cancelled' | 'declined' | 'pending';
};
type Schedule = {
  today: string;
  assigned: boolean;
  items: Visit[];
  days: { day: string; full: boolean }[];
};

export function longDate(day: string) {
  const date = new Date(day + 'T12:00:00Z');
  const months = 'Ocak Şubat Mart Nisan Mayıs Haziran Temmuz Ağustos Eylül Ekim Kasım Aralık'.split(' ');
  const names = 'Pazar Pazartesi Salı Çarşamba Perşembe Cuma Cumartesi'.split(' ');
  return [date.getUTCDate(), months[date.getUTCMonth()], date.getUTCFullYear(), names[date.getUTCDay()]].join(
    ' ',
  );
}

export function useAppointments(client: SupabaseClient, visible: boolean, counselor: boolean) {
  const [data, setData] = useState<Schedule>();
  const [failed, setFailed] = useState(false);
  const [week, setWeek] = useState(0);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const current = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await client
        .rpc('appointment_overview', { p_week: week })
        .abortSignal(controller.signal);
      if (current.current !== controller) return;
      if (response.error || !response.data) throw response.error;
      setData(response.data);
      setFailed(false);
    } catch {
      if (current.current === controller) setFailed(true);
    } finally {
      clearTimeout(timer);
    }
  }, [client, week]);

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

  async function mutate(args: { p_day: string; p_lesson: number } | { p_id: string; p_action: string }) {
    if (locked.current) return false;
    locked.current = true;
    setBusy(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const { error } = await client
        .rpc('p_day' in args ? 'request_appointment' : 'appointment_action', args)
        .abortSignal(controller.signal);
      if (error) {
        const messages: Record<string, string> = {
          P0001: 'Bu gün doldu. Başka bir gün seç.',
          P0002: 'İsteğin durumu değişti. Listeyi kontrol et.',
          '23505': 'Bu gün için zaten bir istek veya randevu var.',
          '22023': 'Geçerli bir hafta içi günü ve ders seç.',
          '42501': 'Danışman atamasını ve hesap yetkilerini kontrol et.',
        };
        Alert.alert('İşlem doğrulanamadı', messages[error.code] ?? 'Listeyi yenileyip kontrol et.');
        return false;
      }
      return true;
    } catch {
      Alert.alert('Bağlantı kurulamadı', 'Listeyi yenileyip kontrol et.');
      return false;
    } finally {
      clearTimeout(timer);
      await refresh();
      locked.current = false;
      setBusy(false);
    }
  }

  const badge = data?.items.some((v) =>
    counselor ? v.status === 'pending' && v.day >= data.today : v.unread,
  );
  return {
    data,
    failed,
    refresh,
    busy,
    mutate,
    badge,
    week,
    changeWeek: (n: number) => {
      setData(undefined);
      setFailed(false);
      setWeek(n);
    },
  };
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
  const { data, failed, refresh, busy, mutate, week, changeWeek } = model;
  const [booking, setBooking] = useState(false);
  const [day, setDay] = useState('');
  const [lesson, setLesson] = useState(0);
  const s = styles(colors);
  const action = (title: string, run: () => void, primary = false, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy || disabled}
      onPress={run}
      style={({ pressed }) => [s.action, primary && s.primary, (busy || disabled || pressed) && s.dim]}
    >
      <Text style={[s.link, primary && { color: colors.onAccent }]}>{title}</Text>
    </Pressable>
  );
  if (failed || !data)
    return failed ? (
      <View style={s.card}>
        <Text style={s.text}>Randevular alınamadı. Bağlantıyı ve okul sisteminin kurulumunu kontrol et.</Text>
        {action('Tekrar dene', refresh)}
      </View>
    ) : (
      <ActivityIndicator color={colors.accent} />
    );
  const pending = data.items.filter((v) => v.status === 'pending' && v.day >= data.today);
  const visits = data.items.filter((v) => v.status === 'approved' || v.status === 'cancelled');
  const unread = data.items.filter((v) => v.unread);
  const available = (date: string) =>
    date >= data.today &&
    !pending.some((v) => v.day === date) &&
    !visits.some((v) => v.day === date && v.status === 'approved');
  const valid = data.days.some((d) => d.day === day && !d.full && available(day));
  function confirm(v: Visit, command: 'approve' | 'cancel' | 'decline') {
    const details = {
      approve: 'Bu gün tamamen dolacak ve diğer bekleyen istekler geri çevrilecek.',
      cancel: 'Öğrenciye uygulama içi bildirim gönderilecek ve gün yeniden açılacak.',
      decline: 'Öğrenciye isteğin kabul edilmediği bildirilecek.',
    };
    Alert.alert(longDate(v.day) + ' · ' + v.lesson + '. ders', details[command], [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: command === 'approve' ? 'Onayla' : command === 'cancel' ? 'İptal et' : 'Geri çevir',
        style: command === 'approve' ? 'default' : 'destructive',
        onPress: () => void mutate({ p_id: v.id, p_action: command }),
      },
    ]);
  }
  async function send() {
    if (!valid || !lesson) return;
    if (await mutate({ p_day: day, p_lesson: lesson })) {
      setBooking(false);
      setDay('');
      setLesson(0);
      Alert.alert('İstek gönderildi', 'Danışmanın onayladığında randevun listede görünecek.');
    }
  }
  function move(n: number) {
    setDay('');
    setLesson(0);
    changeWeek(n);
  }
  return (
    <>
      <View style={s.row}>
        <Text style={s.heading}>Randevularım</Text>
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
      {unread.map((v) => (
        <View key={v.id} style={[s.card, { backgroundColor: colors.sand }]}>
          <Text accessibilityRole="alert" style={s.text}>
            {longDate(v.day)} · {v.lesson}. ders
            {v.status === 'cancelled'
              ? ' randevun danışmanın tarafından iptal edildi.'
              : ' isteğin kabul edilmedi. Başka bir gün seçebilirsin.'}
          </Text>
          {action('Okudum', () => void mutate({ p_id: v.id, p_action: 'read' }))}
        </View>
      ))}
      {!counselor &&
        (data.assigned ? (
          action(booking ? 'İstek formunu kapat' : 'Randevu iste', () => setBooking(!booking), !booking)
        ) : (
          <Text style={s.text}>Randevu için önce okulunun sana bir danışman ataması gerekiyor.</Text>
        ))}
      {booking && data.assigned && (
        <View style={s.card}>
          <View style={s.row}>
            {action('Önceki', () => move(week - 1), false, !week)}
            <Text style={s.link}>{week ? '+' + week + ' hafta' : 'Bu hafta'}</Text>
            {action('Sonraki', () => move(week + 1))}
          </View>
          {data.days.map((d) => {
            const reason =
              d.day < data.today ? 'Geçti' : d.full ? 'Dolu' : !available(d.day) ? 'İstek var' : '';
            const chosen = valid && d.day === day;
            return (
              <Pressable
                key={d.day}
                accessibilityRole="button"
                accessibilityState={{ selected: chosen, disabled: !!reason }}
                onPress={() => {
                  setDay(d.day);
                  setLesson(0);
                }}
                disabled={!!reason || busy}
                style={[s.row, s.option, chosen && s.selected]}
              >
                <Text style={[s.text, { flex: 1 }]}>{longDate(d.day)}</Text>
                {reason ? (
                  <Text style={s.muted}>{reason}</Text>
                ) : (
                  <Feather name={chosen ? 'check-circle' : 'circle'} color={colors.accent} size={18} />
                )}
              </Pressable>
            );
          })}
          {valid && (
            <View style={[s.row, { flexWrap: 'wrap' }]}>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <Pressable
                  key={n}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityState={{ selected: lesson === n }}
                  onPress={() => setLesson(n)}
                  style={[s.option, { width: '47%' }, lesson === n && s.selected]}
                >
                  <Text style={s.link}>{n}. ders</Text>
                </Pressable>
              ))}
            </View>
          )}
          <Text style={s.muted}>Danışmanın isteğini okul hesabındaki e-posta adresiyle görecek.</Text>
          {action('İsteği gönder', send, true, !valid || !lesson)}
        </View>
      )}
      {!!pending.length && (
        <Text style={s.title}>{counselor ? 'Gelen istekler' : 'Onay bekleyen istekler'}</Text>
      )}
      {pending.map((v) => (
        <View key={v.id} style={s.card}>
          <Text style={s.text}>
            {longDate(v.day)} · {v.lesson}. ders
          </Text>
          {counselor && (
            <>
              <Text style={s.muted}>Öğrenci · {v.student}</Text>
              <View style={s.row}>
                {action('Geri çevir', () => confirm(v, 'decline'))}
                {action('Onayla', () => confirm(v, 'approve'), true)}
              </View>
            </>
          )}
        </View>
      ))}
      <Text style={s.title}>Randevular</Text>
      {!visits.length && <Text style={s.muted}>Henüz onaylanmış randevu yok.</Text>}
      {visits.map((v) => {
        const past = v.day < data.today;
        const cancelled = v.status === 'cancelled';
        return (
          <View key={v.id} style={[s.card, past && { opacity: 0.6 }]}>
            <View style={[s.row, { alignItems: 'flex-start' }]}>
              <Text style={[s.title, { flex: 1 }]}>{longDate(v.day)}</Text>
              <Text style={[s.badge, cancelled && { backgroundColor: colors.sand, color: colors.clay }]}>
                {cancelled ? 'İptal edildi' : past ? 'Bitti' : 'Aktif'}
              </Text>
            </View>
            <Text style={s.text}>{v.lesson}. ders</Text>
            {counselor && <Text style={s.muted}>Öğrenci · {v.student}</Text>}
            {counselor && !past && !cancelled && action('Randevuyu iptal et', () => confirm(v, 'cancel'))}
          </View>
        );
      })}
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
