import { Feather } from '@expo/vector-icons';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Palette } from './theme';

type Report = { id: string; student_id: string | null; created_at: string; message: string };
const pageSize = 10;
export const dateFormat = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export function CounselorInbox({ client, colors, userId }: {
  client: SupabaseClient; colors: Palette; userId: string;
}) {
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [rows, setRows] = useState<Report[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [active, setActive] = useState(AppState.currentState === 'active');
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
        const { data, error } = await client.from('reports')
          .select('id, student_id, created_at, message')
          .eq('counselor_id', userId)
          .order('created_at', { ascending: false }).order('id', { ascending: false })
          .range(start, start + pageSize).abortSignal(controller.signal);
        if (disposed) return;
        if (error) throw error;
        setRows(data);
        setStatus('ready');
      } catch {
        if (!disposed) setStatus('error');
      } finally {
        clearTimeout(timeout);
      }
    }
    void load();
    return () => { disposed = true; clearTimeout(timeout); controller.abort(); };
  }, [active, client, userId, page, revision]);

  function action(label: string, run: () => void) {
    return (
      <Pressable accessibilityRole="button" disabled={status === 'loading'}
        onPress={run} style={styles.action}>
        <Text style={styles.link}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <View style={{ gap: 10 }}>
      <View style={styles.row}>
        <Text accessibilityRole="header" style={styles.title}>Gelen kutusu</Text>
        {action('Yenile', () => { setPage(0); setRevision(v => v + 1); })}
      </View>
      {status === 'loading' && <ActivityIndicator color={colors.accent} accessibilityLabel="Bildirimler yükleniyor" />}
      {status === 'error' && <Text accessibilityRole="alert" style={styles.body}>Bildirimler alınamadı. Bağlantını kontrol edip yenile.</Text>}
      {status === 'ready' && !rows.length && <Text style={styles.body}>Gösterilecek bildirim yok.</Text>}
      {active && rows.slice(0, pageSize).map(row => {
        const open = expanded === row.id;
        return (
          <View key={row.id} style={styles.card}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
              onPress={() => setExpanded(open ? null : row.id)} style={styles.row}>
              <Feather name={row.student_id ? 'user' : 'shield'} color={colors.accent} size={19} />
              <View style={{ flex: 1 }}>
                <Text style={styles.link}>{row.student_id ? 'Kimlik paylaşıldı' : 'Kimlik gizli'}</Text>
                <Text style={styles.date}>{dateFormat.format(new Date(row.created_at))}</Text>
              </View>
              <Feather name={open ? 'chevron-up' : 'chevron-down'} color={colors.muted} size={20} />
            </Pressable>
            {open && <>
              <Text style={styles.body}>{row.message}</Text>
              {row.student_id && <Text style={styles.date}>Öğrenci hesap kodu · {row.student_id}</Text>}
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
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 14, backgroundColor: c.highlight },
  title: { fontSize: 21, color: c.text, fontWeight: '700' },
  link: { fontSize: 15, color: c.accent, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24, color: c.text },
  date: { fontSize: 13, lineHeight: 20, color: c.muted },
});
