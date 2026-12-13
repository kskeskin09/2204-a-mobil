import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'expo-crypto';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator, Alert, AppState, Keyboard, Linking, Pressable,
  ScrollView, StyleSheet, Switch, Text, TextInput, View, useColorScheme,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AccountForm } from './AccountForm';
import { supabase } from './supabaseClient';
import { palettes, type Palette, type ThemePreference } from './theme';
import { useKeyboardScroll, type KeyboardScrollTarget } from './useKeyboardScroll';
import { grades, recommendedVideos, topics, videoPool, type Video } from './videos';

type Icon = ComponentProps<typeof Feather>['name'];
type Tab = 'report' | 'recommended' | 'catalog' | 'settings';
type AccountRole = 'student' | 'administrator' | 'counselor';
type RoleState = AccountRole | 'loading' | 'unassigned' | 'error';

const tabs: readonly { id: Tab; label: string; icon: Icon }[] = [
  { id: 'report', label: 'Bildirim', icon: 'edit-3' },
  { id: 'recommended', label: 'Öneriler', icon: 'bookmark' },
  { id: 'catalog', label: 'Katalog', icon: 'grid' },
  { id: 'settings', label: 'Ayarlar', icon: 'settings' },
];

const themeOptions: readonly {
  value: ThemePreference;
  label: string;
  description: string;
  icon: Icon;
}[] = [
  { value: 'system', label: 'Sistem', description: 'Cihazının görünümünü takip eder.', icon: 'smartphone' },
  { value: 'light', label: 'Açık', description: 'Açık zemin ve yumuşak yeşil tonları.', icon: 'sun' },
  { value: 'dark', label: 'Koyu', description: 'Koyu zemin ve yumuşak yeşil tonları.', icon: 'moon' },
];

const themeStorageKey = 'yaninda.theme';
const messageLimit = 2000;

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const appearance = useAppearance();
  const { colors, styles } = appearance;

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, value) => setSession(value));
    const setRefreshState = (state: string) => {
      if (state === 'active') void client.auth.startAutoRefresh();
      else void client.auth.stopAutoRefresh();
    };
    const appState = AppState.addEventListener('change', setRefreshState);
    setRefreshState(AppState.currentState);
    return () => {
      subscription.unsubscribe();
      appState.remove();
      void client.auth.stopAutoRefresh();
    };
  }, []);

  if (supabase && session) {
    return <AuthenticatedApp key={session.user.id} userId={session.user.id}
      client={supabase} appearance={appearance} />;
  }

  return (
    <EntryScreen appearance={appearance} title="Okulda Ben" subtitle="Okulunun verdiği hesapla giriş yap.">
      {(setKeyboardTarget) => (
        <>
          {supabase && session === undefined
            ? <ActivityIndicator accessibilityLabel="Oturum kontrol ediliyor" color={colors.accent} />
            : <AccountForm client={supabase} colors={colors} mode="login" onKeyboardTarget={setKeyboardTarget} />}
          {!supabase && <Text accessibilityRole="alert" style={styles.body}>Giriş bağlantısı henüz yapılandırılmadı.</Text>}
        </>
      )}
    </EntryScreen>
  );
}

function EntryScreen({ appearance, title, subtitle, children }: {
  appearance: ReturnType<typeof useAppearance>;
  title: string;
  subtitle?: string;
  children: (setKeyboardTarget: (target: KeyboardScrollTarget | null) => void) => ReactNode;
}) {
  const { dark, styles, colors } = appearance;
  const { scrollRef, setKeyboardTarget, scrollProps } = useKeyboardScroll();
  return (
    <SafeAreaProvider>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <SafeAreaView style={styles.root}>
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.loginPage}
          {...scrollProps}
        >
          <View style={styles.entryHeader}>
            <View style={styles.brandIcon}>
              <Feather name="message-circle" size={20} color={colors.onAccent} />
            </View>
            <View style={styles.flex}>
              <Text accessibilityRole="header" style={styles.pageTitle}>{title}</Text>
              {subtitle && <Text style={styles.body}>{subtitle}</Text>}
            </View>
          </View>
          {children(setKeyboardTarget)}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function AuthenticatedApp({ client, userId, appearance }: {
  client: SupabaseClient;
  userId: string;
  appearance: ReturnType<typeof useAppearance>;
}) {
  const [role, setRole] = useState<RoleState>('loading');
  const [attempt, setAttempt] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const { styles, colors } = appearance;

  useEffect(() => {
    let active = true;
    async function loadRole() {
      try {
        const { data, error } = await client.from('account_profiles').select('role')
          .eq('user_id', userId).maybeSingle();
        if (!active) return;
        const accountRole = data?.role;
        if (error) setRole('error');
        else if (accountRole === 'student' || accountRole === 'administrator' || accountRole === 'counselor') {
          setRole(accountRole);
        } else setRole('unassigned');
      } catch {
        if (active) setRole('error');
      }
    }
    void loadRole();
    return () => { active = false; };
  }, [client, userId, attempt]);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw error;
    } catch {
      Alert.alert('Oturum kapatılamadı', 'Tekrar deneyebilirsin.');
    } finally {
      setSigningOut(false);
    }
  }

  if (role === 'student') return <StudentApp client={client} appearance={appearance} />;

  if (role === 'administrator' || role === 'counselor') {
    return (
      <EntryScreen appearance={appearance}
        title={role === 'administrator' ? 'İdareci hesabı' : 'Psikolojik danışman hesabı'}>
        {(setKeyboardTarget) => (
          <AccountForm client={client} colors={colors} mode="password" onKeyboardTarget={setKeyboardTarget} />
        )}
      </EntryScreen>
    );
  }

  return (
    <EntryScreen appearance={appearance} title="Okulda Ben">
      {() => role === 'loading'
        ? <ActivityIndicator accessibilityLabel="Hesap türü kontrol ediliyor" color={colors.accent} />
        : (
          <View style={styles.form}>
            <Text accessibilityRole="alert" style={styles.body}>
              {role === 'unassigned'
                ? 'Bu hesaba bir hesap türü atanmamış. Okul idaresiyle iletişime geç.'
                : 'Hesap türü alınamadı. Bağlantını kontrol edip tekrar dene.'}
            </Text>
            <Pressable accessibilityRole="button" disabled={signingOut} style={styles.button}
              onPress={() => { setRole('loading'); setAttempt((value) => value + 1); }}>
              <Text style={styles.buttonText}>Tekrar dene</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={signingOut} style={styles.button}
              onPress={() => void signOut()}>
              <Text style={styles.buttonText}>{signingOut ? 'Çıkış yapılıyor…' : 'Çıkış yap'}</Text>
            </Pressable>
          </View>
        )}
    </EntryScreen>
  );
}

function useAppearance() {
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [themeReady, setThemeReady] = useState(false);
  const systemTheme = useColorScheme();
  const dark = preference === 'system' ? systemTheme === 'dark' : preference === 'dark';
  const colors = dark ? palettes.dark : palettes.light;
  const styles = useMemo(() => createStyles(colors), [colors]);

  useEffect(() => {
    let active = true;
    async function loadTheme() {
      try {
        const saved = await AsyncStorage.getItem(themeStorageKey);
        if (active && (saved === 'system' || saved === 'dark' || saved === 'light')) {
          setPreference(saved);
        }
      } catch {
        // Keep following the system appearance when storage is unavailable.
      } finally {
        if (active) setThemeReady(true);
      }
    }
    void loadTheme();
    return () => { active = false; };
  }, []);

  async function changeTheme(value: ThemePreference) {
    setPreference(value);
    try {
      await AsyncStorage.setItem(themeStorageKey, value);
    } catch {
      Alert.alert('Tema kaydedilemedi', 'Seçimin bu oturumda geçerli.');
    }
  }

  return { dark, colors, styles, preference, themeReady, changeTheme };
}

function StudentApp({ client, appearance }: {
  client: SupabaseClient;
  appearance: ReturnType<typeof useAppearance>;
}) {
  const [tab, setTab] = useState<Tab>('report');
  const [message, setMessage] = useState('');
  const [hideName, setHideName] = useState(false);
  const [sending, setSending] = useState(false);
  const [grade, setGrade] = useState<number | null>(null);
  const sendingRef = useRef(false);
  const pendingId = useRef<string | null>(null);
  const reportSubmitButton = useRef<View>(null);
  const { scrollRef, setKeyboardTarget, resetKeyboardScroll, scrollProps } = useKeyboardScroll();
  const { dark, colors, styles, preference, themeReady, changeTheme } = appearance;
  const canSubmit = !sending && message.trim().length > 0;

  async function submitReport() {
    if (!canSubmit || sendingRef.current) return;
    Keyboard.dismiss();
    sendingRef.current = true;
    setSending(true);
    try {
      const reportId = pendingId.current ?? randomUUID().toLowerCase();
      pendingId.current = reportId;
      const { data, error } = await client.rpc('submit_report', {
        p_message: message,
        p_hide_name: hideName,
        p_report_id: reportId,
      });
      if (error?.code === 'P0002') {
        Alert.alert('Danışman atanmadı', 'Bu hesap için danışman ataması yapılması gerekiyor.');
        return;
      }
      if (error || data !== reportId) throw new Error('Report submission was not confirmed');
      pendingId.current = null;
      setMessage('');
      setHideName(false);
      Alert.alert('Bildirim gönderildi', 'Bildirimin danışmanına iletildi.');
    } catch {
      Alert.alert('Gönderim doğrulanamadı', 'Bağlantını kontrol edip aynı bildirimle tekrar deneyebilirsin.');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  async function openVideo(video: Video) {
    try {
      await Linking.openURL(`https://www.youtube.com/watch?v=${video.youtubeId}`);
    } catch {
      Alert.alert('Video açılamadı', 'Bağlantını kontrol edip tekrar deneyebilirsin.');
    }
  }

  function videoCard(video: Video) {
    return (
      <Pressable
        key={video.id}
        accessibilityRole="link"
        accessibilityLabel={`${video.title}, ${video.speaker}, İngilizce, YouTube`}
        onPress={() => void openVideo(video)}
        style={({ pressed }) => [styles.videoCard, pressed && styles.pressed]}
      >
        <View style={styles.videoIcon}>
          <Feather name="play" size={20} color={colors.accent} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>{video.title}</Text>
          <Text style={styles.caption}>{video.speaker} · İngilizce</Text>
        </View>
        <Feather name="arrow-up-right" size={17} color={colors.muted} />
      </Pressable>
    );
  }

  const headings: Record<Exclude<Tab, 'report'>, { title: string; subtitle: string; icon: Icon }> = {
    recommended: {
      title: 'Sana özel öneriler',
      subtitle: 'Danışmanın sana özel video önerileri burada yer alır. Şu an örnek önerileri görüyorsun.',
      icon: 'bookmark',
    },
    catalog: {
      title: 'Video kataloğu',
      subtitle: 'Tüm videolara göz at veya sınıfına göre filtrele.',
      icon: 'grid',
    },
    settings: {
      title: 'Ayarlar',
      subtitle: 'Uygulamanın görünümünü seç.',
      icon: 'settings',
    },
  };

  return (
    <SafeAreaProvider>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={styles.root}>
        <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
          <View style={styles.header}>
            <View style={styles.brandIcon}>
              <Feather name="message-circle" size={20} color={colors.onAccent} />
            </View>
            <View>
              <Text accessibilityRole="header" style={styles.brand}>Okulda Ben</Text>
              <Text style={styles.caption}>Öğrenci destek alanı</Text>
            </View>
          </View>
          <View style={styles.flex}>
            <ScrollView
              key={tab}
              ref={scrollRef}
              contentContainerStyle={styles.page}
              {...scrollProps}
            >
              {tab === 'report' ? (
                <>
                  <View style={styles.hero}>
                    <View pointerEvents="none" style={styles.heroDecoration}>
                      <View style={styles.heroRing} />
                      <View style={styles.heroBubble}>
                        <Feather name="heart" size={23} color={colors.accent} />
                      </View>
                      <View style={styles.heroDot} />
                    </View>
                    <Text accessibilityRole="header" style={styles.heroTitle}>
                      Aklındakileri yazabilirsin.
                    </Text>
                    <Text style={styles.heroBody}>
                      Okulda, evde ya da arkadaşlarınla yaşadığın bir durumu paylaşabilirsin.
                    </Text>
                  </View>
                  <View style={styles.form}>
                    <Text accessibilityRole="header" style={styles.sectionTitle}>Yeni bildirim</Text>
                    <Text style={styles.body}>Neler oluyor?</Text>
                    <TextInput
                      accessibilityLabel="Bildirim metni"
                      placeholder="İstediğin yerden başlayabilirsin…"
                      placeholderTextColor={colors.muted}
                      selectionColor={colors.accent}
                      keyboardAppearance={dark ? 'dark' : 'light'}
                      onFocus={() => setKeyboardTarget(reportSubmitButton.current)}
                      onBlur={() => setKeyboardTarget(null)}
                      value={message}
                      onChangeText={(value) => {
                        if (sendingRef.current) return;
                        pendingId.current = null;
                        setMessage(value);
                      }}
                      editable={!sending}
                      maxLength={messageLimit}
                      multiline
                      textAlignVertical="top"
                      style={styles.input}
                    />
                    <Text style={styles.counter}>{message.length} / {messageLimit}</Text>
                    <View style={styles.privacyRow}>
                      <Feather name="shield" size={20} color={colors.accent} />
                      <Text style={[styles.cardTitle, styles.flex]}>Adımı gizle</Text>
                      <Switch
                        accessibilityLabel="Adımı gizle"
                        value={hideName}
                        onValueChange={(value) => {
                          if (sendingRef.current) return;
                          pendingId.current = null;
                          setHideName(value);
                        }}
                        disabled={sending}
                        trackColor={{ false: colors.border, true: colors.accent }}
                        ios_backgroundColor={colors.border}
                      />
                    </View>
                    <Pressable
                      ref={reportSubmitButton}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: !canSubmit, busy: sending }}
                      disabled={!canSubmit}
                      onPress={() => void submitReport()}
                      style={({ pressed }) => [
                        styles.button,
                        !canSubmit && styles.buttonDisabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.buttonText, !canSubmit && styles.disabledText]}>
                        {sending ? 'Gönderiliyor…' : 'Gönder'}
                      </Text>
                      <Feather name="send" size={17} color={canSubmit ? colors.onAccent : colors.muted} />
                    </Pressable>
                    {hideName && <View style={styles.demoNote}>
                      <Feather name="info" color={colors.clay} size={16} />
                      <Text style={styles.demoText}>
                        Danışmanın mesajını görür. Adının gizli kalması için metne kimlik bilgilerini ekleme.
                      </Text>
                    </View>}
                  </View>
                </>
              ) : (
                <View style={styles.hero}>
                  <View style={styles.heroIcon}>
                    <Feather name={headings[tab].icon} size={21} color={colors.accent} />
                  </View>
                  <Text accessibilityRole="header" style={styles.pageTitle}>{headings[tab].title}</Text>
                  <Text style={styles.body}>{headings[tab].subtitle}</Text>
                </View>
              )}
              {tab === 'recommended' && topics.map((topic) => {
                const videos = recommendedVideos.filter((video) => video.topic === topic);
                if (!videos.length) return null;
                return (
                  <View key={topic} style={styles.section}>
                    <Text accessibilityRole="header" style={styles.sectionTitle}>{topic}</Text>
                    {videos.map(videoCard)}
                  </View>
                );
              })}
              {tab === 'catalog' && (
                <>
                  <View style={styles.chips}>
                    {[null, ...grades].map((value) => (
                      <Pressable
                        key={value ?? 'all'}
                        accessibilityRole="button"
                        accessibilityState={{ selected: value === grade }}
                        onPress={() => setGrade(value)}
                        style={[styles.chip, value === grade && styles.selected]}
                      >
                        <Text style={styles.cardTitle}>{value ? `${value}. sınıf` : 'Tümü'}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {(grade === null ? grades : [grade]).map((value) => (
                    <View key={value} style={styles.section}>
                      <Text accessibilityRole="header" style={styles.sectionTitle}>{value}. sınıf</Text>
                      {videoPool.filter((video) => video.grades.includes(value)).map(videoCard)}
                    </View>
                  ))}
                </>
              )}
              {tab === 'settings' && (
                <View style={styles.section}>
                  <Text accessibilityRole="header" style={styles.sectionTitle}>Tema</Text>
                  <View accessibilityRole="radiogroup" style={styles.section}>
                    {themeOptions.map((option) => {
                      const selected = preference === option.value;
                      return (
                        <Pressable
                          key={option.value}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: selected, disabled: !themeReady }}
                          disabled={!themeReady}
                          onPress={() => void changeTheme(option.value)}
                          style={[styles.videoCard, selected && styles.selected]}
                        >
                          <View style={styles.videoIcon}>
                            <Feather name={option.icon} size={20} color={colors.accent} />
                          </View>
                          <View style={styles.flex}>
                            <Text style={styles.cardTitle}>{option.label}</Text>
                            <Text style={styles.caption}>{option.description}</Text>
                          </View>
                          <Feather name={selected ? 'check-circle' : 'circle'} size={20}
                            color={selected ? colors.accent : colors.muted} />
                        </Pressable>
                      );
                    })}
                  </View>
                  <AccountForm
                    client={client}
                    colors={colors}
                    mode="password"
                    disabled={sending}
                    onKeyboardTarget={setKeyboardTarget}
                  />
                </View>
              )}
            </ScrollView>
          </View>
        </SafeAreaView>
        <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.navSurface}>
          <View accessibilityRole="tablist" style={styles.nav}>
            {tabs.map((item) => {
              const selected = tab === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    if (item.id !== tab) resetKeyboardScroll();
                    Keyboard.dismiss();
                    setTab(item.id);
                  }}
                  style={styles.navItem}
                >
                  <View style={[styles.navIcon, selected && styles.navIconSelected]}>
                    <Feather name={item.icon} size={19} color={selected ? colors.accent : colors.muted} />
                  </View>
                  <Text style={[styles.navLabel, selected && styles.navLabelSelected]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </SafeAreaView>
      </View>
    </SafeAreaProvider>
  );
}

const createStyles = (c: Palette) => StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, backgroundColor: c.background },
  header: {
    paddingHorizontal: 22, paddingTop: 10, paddingBottom: 12, gap: 11,
    flexDirection: 'row', alignItems: 'center', alignSelf: 'center', width: '100%', maxWidth: 640,
  },
  brandIcon: {
    width: 39, height: 39, borderRadius: 14, backgroundColor: c.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  brand: { fontSize: 21, fontWeight: '800', color: c.text, letterSpacing: -0.5 },
  caption: { fontSize: 13, color: c.muted, lineHeight: 18 },
  page: { paddingHorizontal: 18, paddingTop: 3, paddingBottom: 20, gap: 14,
    width: '100%', maxWidth: 640, alignSelf: 'center' },
  loginPage: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 24, gap: 14,
    width: '100%', maxWidth: 480, alignSelf: 'center' },
  entryHeader: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  hero: { backgroundColor: c.hero, borderRadius: 24, padding: 18, gap: 8, overflow: 'hidden' },
  heroTitle: { color: c.text, fontSize: 31, lineHeight: 36, fontWeight: '800',
    letterSpacing: -0.9, maxWidth: '76%' },
  heroBody: { color: c.muted, fontSize: 14, lineHeight: 20, maxWidth: '76%' },
  pageTitle: { fontSize: 29, lineHeight: 34, fontWeight: '800', letterSpacing: -0.7, color: c.text },
  body: { color: c.muted, fontSize: 14, lineHeight: 20 },
  heroIcon: { height: 39, width: 39, borderRadius: 13, justifyContent: 'center',
    alignItems: 'center', backgroundColor: c.heroArt, marginBottom: 3 },
  heroDecoration: { width: 108, height: 120, position: 'absolute', top: 11, right: -8 },
  heroRing: { width: 90, height: 90, borderRadius: 45, borderWidth: 1,
    borderColor: c.accent, opacity: 0.26, position: 'absolute', right: -2, top: 15 },
  heroBubble: { width: 55, height: 55, borderRadius: 19, backgroundColor: c.heroArt,
    position: 'absolute', top: 30, right: 19, transform: [{ rotate: '12deg' }],
    alignItems: 'center', justifyContent: 'center' },
  heroDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: c.accent,
    position: 'absolute', right: 16, top: 10, opacity: 0.65 },
  form: { gap: 8, padding: 15, borderRadius: 22, borderWidth: 1,
    borderColor: c.border, backgroundColor: c.surface },
  section: { gap: 8 },
  sectionTitle: { color: c.text, fontSize: 19, fontWeight: '700', lineHeight: 25 },
  input: { minHeight: 105, maxHeight: 210, padding: 12, fontSize: 16, lineHeight: 23,
    color: c.text, borderWidth: 1, borderColor: c.border, borderRadius: 14,
    backgroundColor: c.input },
  counter: { alignSelf: 'flex-end', color: c.muted, fontSize: 12 },
  privacyRow: { alignItems: 'center', flexDirection: 'row', gap: 10, paddingHorizontal: 10,
    minHeight: 52, borderRadius: 13, backgroundColor: c.input, borderWidth: 1, borderColor: c.border },
  button: { minHeight: 47, paddingVertical: 10, backgroundColor: c.accent, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9 },
  buttonText: { color: c.onAccent, fontSize: 16, fontWeight: '700' },
  buttonDisabled: { backgroundColor: c.highlight },
  disabledText: { color: c.muted },
  pressed: { opacity: 0.74 },
  demoNote: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 7,
    paddingHorizontal: 9, backgroundColor: c.sand, borderRadius: 10 },
  demoText: { flex: 1, fontSize: 12, lineHeight: 17, color: c.clay },
  videoCard: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12,
    borderRadius: 15, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
  videoIcon: { width: 43, height: 43, borderRadius: 13, alignItems: 'center',
    justifyContent: 'center', backgroundColor: c.highlight },
  cardTitle: { color: c.text, fontSize: 15, fontWeight: '600', lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { paddingHorizontal: 11, paddingVertical: 9, justifyContent: 'center', minHeight: 44,
    borderRadius: 13, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  selected: { borderColor: c.accent, backgroundColor: c.highlight },
  navSurface: { borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surface },
  nav: { flexDirection: 'row', alignSelf: 'center', width: '100%', maxWidth: 640,
    paddingHorizontal: 10, paddingTop: 5, paddingBottom: 5 },
  navItem: { flex: 1, minHeight: 48, gap: 2, alignItems: 'center', justifyContent: 'center' },
  navIcon: { alignItems: 'center', justifyContent: 'center', width: 48, height: 26, borderRadius: 13 },
  navIconSelected: { backgroundColor: c.highlight },
  navLabel: { color: c.muted, fontSize: 11, fontWeight: '600', textAlign: 'center' },
  navLabelSelected: { color: c.accent, fontWeight: '800' },
});
