import { Feather } from '@expo/vector-icons';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { reportTypes } from './reportTypes';
import type { Assignment } from './StudentSupport';
import { studentInfoText } from './studentInfo';
import type { Palette } from './theme';

type Report = {
  id: string;
  student_id: string | null;
  created_at: string;
  message: string;
  category: string | null;
  risk_level: number | null;
  ai_rated: boolean;
  handled_at: string | null;
};
const pageSize = 10;
export const dateFormat = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export function CounselorInbox({ client, colors, userId }: {
  client: SupabaseClient; colors: Palette; userId: string;
}) {
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [newest, setNewest] = useState(false);
  const [type, setType] = useState<string | null>(null);
  const [choosing, setChoosing] = useState<'filter' | 'type' | null>(null);
  const [rows, setRows] = useState<Report[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [students, setStudents] = useState<Assignment[]>([]);
  const [saving, setSaving] = useState(false);
  const [active, setActive] = useState(AppState.currentState === 'active');
  const attempted = useRef(new Set<string>());
  const styles = createStyles(colors);

  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      setActive(state === 'active');
      setExpanded(null);
    });
    return () => listener.remove();
  }, []);

  useEffect(() => {
    setRows([]);
    setExpanded(null);
    setStatus('loading');
    if (!active) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let disposed = false;
    const start = page * pageSize;
    async function load() {
      try {
        let query = client.from('reports')
          .select('id, student_id, created_at, message, category, risk_level, ai_rated, handled_at')
          .eq('counselor_id', userId);
        if (type) query = query.eq('category', type);
        if (!newest) query = query.order('priority', { ascending: false });
        const { data, error } = await query
          .order('created_at', { ascending: false }).order('id', { ascending: false })
          .range(start, start + pageSize).abortSignal(controller.signal);
        if (disposed) return;
        if (error) throw error;
        setRows(data);
        setStatus('ready');
        void rateMissing(data);
      } catch {
        if (!disposed) setStatus('error');
      } finally {
        clearTimeout(timeout);
      }
    }
    // Reports whose first rating failed get one more try each time the inbox is opened.
    async function rateMissing(loaded: Report[]) {
      for (const row of loaded) {
        if (disposed) return;
        if (row.risk_level || row.handled_at || attempted.current.has(row.id)) continue;
        attempted.current.add(row.id);
        const { data } = await client.functions.invoke('rate-report', { body: { id: row.id } })
          .catch(() => ({ data: null }));
        // Stop on the first failure, for example when the daily free limit is used up.
        if (!data?.rated) return;
        const fresh = await client.from('reports').select('category, risk_level, ai_rated').eq('id', row.id).maybeSingle();
        if (disposed) return;
        if (fresh.data) setRows(current => current.map(r => (r.id === row.id ? { ...r, ...fresh.data } : r)));
      }
    }
    void load();
    return () => { disposed = true; clearTimeout(timeout); controller.abort(); };
  }, [active, client, userId, page, revision, newest, type]);

  // Names come separately, so the inbox still opens when they cannot be loaded.
  useEffect(() => {
    if (!active) return;
    let disposed = false;
    void client.rpc('assigned_videos').then(({ data }) => { if (!disposed && data) setStudents(data); },
      () => undefined);
    return () => { disposed = true; };
  }, [active, client, revision]);

  async function change(row: Report, name: string, args: Record<string, unknown>, next: Partial<Report>) {
    if (saving) return;
    setSaving(true);
    try {
      const { error } = await client.rpc(name, { p_id: row.id, ...args });
      if (error) throw error;
      setRows(current => current.map(r => (r.id === row.id ? { ...r, ...next } : r)));
      setChoosing(null);
    } catch {
      Alert.alert('Kaydedilemedi', 'Bağlantını kontrol edip tekrar dene.');
    } finally {
      setSaving(false);
    }
  }
  function rate(row: Report, category: string, risk: number) {
    void change(row, 'rate_report', { p_category: category, p_risk: risk },
      { category, risk_level: risk, ai_rated: false });
  }

  function action(label: string, run: () => void) {
    return (
      <Pressable accessibilityRole="button" disabled={status === 'loading' || saving}
        onPress={run} style={styles.action}>
        <Text style={styles.link}>{label}</Text>
      </Pressable>
    );
  }
  function typeChips(selected: string | null, all: boolean, pick: (value: string | null) => void) {
    return (
      <View style={styles.chips}>
        {[...(all ? [null] : []), ...Object.keys(reportTypes)].map(id => (
          <Pressable key={id ?? 'all'} accessibilityRole="button" accessibilityState={{ selected: id === selected }}
            disabled={saving} onPress={() => pick(id)} style={[styles.chip, id === selected && styles.chosen]}>
            <Text style={[styles.chipText, id === selected && { color: colors.onAccent }]}>
              {id ? reportTypes[id].label : 'Tüm türler'}
            </Text>
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <View style={{ gap: 10 }}>
      <View style={styles.row}>
        <Text accessibilityRole="header" style={styles.title}>Gelen kutusu</Text>
        {action('Yenile', () => { attempted.current.clear(); setPage(0); setRevision(v => v + 1); })}
      </View>
      <View style={styles.tools}>
        {action(newest ? 'Sıra: En yeni' : 'Sıra: En acil', () => { setPage(0); setNewest(!newest); })}
        {action('Tür: ' + (type ? reportTypes[type].label : 'Tümü'), () => {
          setExpanded(null);
          setChoosing(choosing === 'filter' ? null : 'filter');
        })}
      </View>
      {choosing === 'filter' && typeChips(type, true, value => { setPage(0); setType(value); setChoosing(null); })}
      {status === 'loading' && <ActivityIndicator color={colors.accent} accessibilityLabel="Bildirimler yükleniyor" />}
      {status === 'error' && <Text accessibilityRole="alert" style={styles.body}>Bildirimler alınamadı. Bağlantını kontrol edip yenile.</Text>}
      {status === 'ready' && !rows.length && <Text style={styles.body}>Gösterilecek bildirim yok.</Text>}
      {active && rows.slice(0, pageSize).map(row => {
        const open = expanded === row.id;
        // A report sent without a name has no student_id, so nothing about the sender can be shown.
        const student = row.student_id ? students.find(r => r.id === row.student_id) : undefined;
        const risk = row.risk_level;
        const urgent = !!risk && risk >= 4 && !row.handled_at;
        return (
          <View key={row.id} style={[styles.card, !!row.handled_at && !open && styles.handled]}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
              onPress={() => { setChoosing(null); setExpanded(open ? null : row.id); }} style={styles.row}>
              <View accessible accessibilityLabel={risk ? 'Aciliyet ' + risk : 'Aciliyet değerlendirilmedi'}
                style={[styles.risk, urgent && styles.urgent]}>
                <Text style={[styles.riskText, urgent && { color: colors.surface }]}>{risk ?? '–'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.link}>
                  {row.category ? reportTypes[row.category]?.label ?? 'Diğer' : 'Değerlendirilmedi'}
                </Text>
                <Text style={styles.date}>
                  {dateFormat.format(new Date(row.created_at))} · {row.student_id ? student?.label ?? 'Kimlik paylaşıldı' : 'Kimlik gizli'}
                </Text>
                {!!row.handled_at && <Text style={styles.date}>İlgilenildi</Text>}
              </View>
              <Feather name={open ? 'chevron-up' : 'chevron-down'} color={colors.muted} size={20} />
            </Pressable>
            {open && <>
              <Text style={styles.body}>{row.message}</Text>
              {row.student_id && <View>
                <Text style={styles.date}>Gönderen</Text>
                <Text style={styles.body}>{student?.label ?? 'Öğrenci bilgisi görüntülenemiyor'}</Text>
                {student?.info && <Text style={styles.date}>{studentInfoText(student.info)}</Text>}
              </View>}
              <View style={styles.rating}>
                <Text style={styles.date}>
                  {row.ai_rated ? 'Aciliyet · Yapay zekâ önerisi, değiştirebilirsin' : 'Aciliyet'}
                </Text>
                <View style={styles.chips}>
                  {[1, 2, 3, 4, 5].map(value => (
                    <Pressable key={value} accessibilityRole="button" accessibilityLabel={'Aciliyet ' + value}
                      accessibilityState={{ selected: value === risk }} disabled={saving}
                      onPress={() => rate(row, row.category ?? 'other', value)}
                      style={[styles.number, value === risk && styles.chosen]}>
                      <Text style={[styles.chipText, value === risk && { color: colors.onAccent }]}>{value}</Text>
                    </Pressable>
                  ))}
                </View>
                {action('Türü değiştir', () => setChoosing(choosing === 'type' ? null : 'type'))}
                {choosing === 'type' && typeChips(row.category, false, value => value && rate(row, value, risk ?? 3))}
              </View>
              {row.handled_at
                ? action('İlgilenilmedi olarak işaretle', () =>
                    void change(row, 'set_report_handled', { p_handled: false }, { handled_at: null }))
                : action('İlgilendim', () => void change(row, 'set_report_handled', { p_handled: true },
                    { handled_at: new Date().toISOString() }))}
            </>}
          </View>
        );
      })}
      {(page > 0 || rows.length > pageSize) && <View style={styles.row}>
        {page > 0 && action('Önceki', () => setPage(page - 1))}
        <Text style={styles.date}>Sayfa {page + 1}</Text>
        {rows.length > pageSize && action('Sonraki', () => setPage(page + 1))}
      </View>}
    </View>
  );
}

const createStyles = (c: Palette) => StyleSheet.create({
  card: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, padding: 16, borderRadius: 18, gap: 14 },
  handled: { opacity: 0.62 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  tools: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 14, backgroundColor: c.highlight },
  title: { fontSize: 21, color: c.text, fontWeight: '700' },
  link: { fontSize: 15, color: c.accent, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24, color: c.text },
  date: { fontSize: 13, lineHeight: 20, color: c.muted },
  risk: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: c.highlight },
  urgent: { backgroundColor: c.clay },
  riskText: { fontSize: 17, fontWeight: '800', color: c.accent },
  rating: { gap: 8, alignItems: 'flex-start' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  number: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: c.border },
  chosen: { backgroundColor: c.accent, borderColor: c.accent },
  chipText: { fontSize: 14, fontWeight: '700', color: c.text },
});
