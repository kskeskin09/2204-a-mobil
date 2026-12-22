import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'expo-crypto';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  AppState,
  Keyboard,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { CounselorInbox } from './CounselorInbox';
import { AccountForm } from './AccountForm';
import { supabase } from './supabaseClient';
import { palettes, type Palette, type ThemePreference } from './theme';
import { useKeyboardScroll, type KeyboardScrollTarget } from './useKeyboardScroll';
import * as SecureStore from 'expo-secure-store';
import { Journal, Recommendations, VideoList, supportRpc } from './StudentSupport';
import { Students } from './Students';
import { Appointments, useAppointments } from './Appointments';
import { StudentTour, useStudentTour } from './StudentTour';
import { TosbiHelp, askTosbi, type Help } from './TosbiHelp';
import { grades, filterVideos, videoPool, type Video } from './videos';

type Icon = ComponentProps<typeof Feather>['name'];
type Tab = 'appointments' | 'students' | 'report' | 'catalog' | 'settings';
type AccountRole = 'student' | 'administrator' | 'counselor';
type RoleState = AccountRole | 'loading' | 'unassigned' | 'error';

const studentTabs: readonly { id: Tab; label: string; icon: Icon }[] = [
  { id: 'report', label: 'Bildirim', icon: 'edit-3' },
  { id: 'appointments', label: 'Randevularım', icon: 'calendar' },
  { id: 'catalog', label: 'Katalog', icon: 'grid' },
  { id: 'settings', label: 'Ayarlar', icon: 'settings' },
];

const counselorTabs: typeof studentTabs = [
  { id: 'report', label: 'Gelen kutusu', icon: 'inbox' },
  { id: 'appointments', label: 'Randevular', icon: 'calendar' },
  { id: 'students', label: 'Öğrenciler', icon: 'users' },
  ...studentTabs.slice(2),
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
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, value) => setSession(value));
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
    return (
      <AuthenticatedApp
        key={session.user.id}
        userId={session.user.id}
        client={supabase}
        appearance={appearance}
      />
    );
  }

  return (
    <EntryScreen appearance={appearance} welcome title="Okulda Ben" subtitle="Öğrenci destek alanı">
      {(setKeyboardTarget) => (
        <>
          {supabase && session === undefined ? (
            <ActivityIndicator accessibilityLabel="Oturum kontrol ediliyor" color={colors.accent} />
          ) : (
            <AccountForm
              client={supabase}
              colors={colors}
              mode="login"
              onKeyboardTarget={setKeyboardTarget}
            />
          )}
          {!supabase && (
            <Text accessibilityRole="alert" style={styles.body}>
              Giriş bağlantısı henüz yapılandırılmadı.
            </Text>
          )}
        </>
      )}
    </EntryScreen>
  );
}

function EntryScreen({
  appearance,
  welcome,
  title,
  subtitle,
  children,
}: {
  appearance: ReturnType<typeof useAppearance>;
  title: string;
  subtitle?: string;
  welcome?: boolean;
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
          contentContainerStyle={[styles.loginPage, welcome && styles.welcome]}
          {...scrollProps}
        >
          {welcome && (
            <View accessible={false} pointerEvents="none" style={styles.landscape}>
              <View style={styles.sun} />
              <View style={styles.hillBack} />
              <View style={styles.hillFront} />
              <View style={styles.chat}>
                <Feather name="more-horizontal" size={38} color="#FFFFFF" />
                <View style={styles.tail} />
              </View>
              <View style={styles.reply}>
                <Feather name="heart" size={25} color="#175747" />
              </View>
            </View>
          )}
          <View style={[styles.entryHeader, welcome && { justifyContent: 'center' }]}>
            {!welcome && (
              <View style={styles.brandIcon}>
                <Feather name="message-circle" size={20} color={colors.onAccent} />
              </View>
            )}
            <View style={[styles.flex, welcome && { alignItems: 'center' }]}>
              <Text accessibilityRole="header" style={styles.pageTitle}>
                {title}
              </Text>
              {subtitle && <Text style={styles.body}>{subtitle}</Text>}
            </View>
          </View>
          {children(setKeyboardTarget)}
          {welcome && supabase && (
            <Text style={[styles.caption, { textAlign: 'center' }]}>
              Şifreni unuttuysan okul idaresinden yardım iste.
            </Text>
          )}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function AuthenticatedApp({
  client,
  userId,
  appearance,
}: {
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
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    async function loadRole() {
      try {
        const { data, error } = await client
          .from('account_profiles')
          .select('role')
          .eq('user_id', userId)
          .abortSignal(controller.signal)
          .maybeSingle();
        if (!active) return;
        const accountRole = data?.role;
        if (error) setRole('error');
        else if (
          accountRole === 'student' ||
          accountRole === 'administrator' ||
          accountRole === 'counselor'
        ) {
          setRole(accountRole);
        } else setRole('unassigned');
      } catch {
        if (active) setRole('error');
      } finally {
        clearTimeout(timeout);
      }
    }
    void loadRole();
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timeout);
    };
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

  if (role === 'student' || role === 'counselor') {
    return (
      <SchoolApp client={client} appearance={appearance} counselor={role === 'counselor'} userId={userId} />
    );
  }
  if (role === 'administrator') {
    return (
      <EntryScreen appearance={appearance} title="Okulda Ben" subtitle="İdareci hesabı">
        {(target) => (
          <AccountForm client={client} colors={colors} mode="password" onKeyboardTarget={target} />
        )}
      </EntryScreen>
    );
  }

  return (
    <EntryScreen appearance={appearance} title="Okulda Ben">
      {() =>
        role === 'loading' ? (
          <ActivityIndicator accessibilityLabel="Hesap türü kontrol ediliyor" color={colors.accent} />
        ) : (
          <View style={styles.form}>
            <Text accessibilityRole="alert" style={styles.body}>
              {role === 'unassigned'
                ? 'Bu hesaba bir hesap türü atanmamış. Okul idaresiyle iletişime geç.'
                : 'Hesap türü alınamadı. Bağlantını kontrol edip tekrar dene.'}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={signingOut}
              style={styles.button}
              onPress={() => {
                setRole('loading');
                setAttempt((value) => value + 1);
              }}
            >
              <Text style={styles.buttonText}>Tekrar dene</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={signingOut}
              style={styles.button}
              onPress={() => void signOut()}
            >
              <Text style={styles.buttonText}>{signingOut ? 'Çıkış yapılıyor…' : 'Çıkış yap'}</Text>
            </Pressable>
          </View>
        )
      }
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
    return () => {
      active = false;
    };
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

function SchoolApp({
  client,
  appearance,
  counselor,
  userId,
}: {
  counselor: boolean;
  userId: string;
  client: SupabaseClient;
  appearance: ReturnType<typeof useAppearance>;
}) {
  const [tab, setTab] = useState<Tab>('report');
  const tabs = counselor ? counselorTabs : studentTabs;
  const appointments = useAppointments(client, tab === 'appointments', counselor);
  const [allVideos, setAllVideos] = useState(false);
  const [watched, setWatched] = useState<string[]>([]);
  const [watchReady, setWatchReady] = useState(false);
  const savingWatch = useRef(false);
  const watchKey = 'watched.' + userId;
  // Kept on the phone only: a stored suggestion could reveal who sent a report without a name.
  const suggestedKey = 'suggested.' + userId;
  const [suggested, setSuggested] = useState<string[]>([]);
  const [help, setHelp] = useState<Help | null>(null);
  const helpId = useRef<string | null>(null);
  useEffect(() => {
    let active = true;
    SecureStore.getItemAsync(suggestedKey)
      .then((stored) => {
        const ids: unknown = JSON.parse(stored ?? '[]');
        if (active && Array.isArray(ids)) setSuggested(ids.filter((id) => typeof id === 'string'));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [suggestedKey]);

  async function showHelp(reportId: string, hidden: boolean) {
    helpId.current = reportId;
    setHelp({ action: 'waiting', hidden });
    const [advice, assigned] = await Promise.all([
      askTosbi(client, reportId),
      supportRpc(client, 'assigned_videos')
        .then(({ data }): string[] => data?.[0]?.videos ?? [])
        .catch((): string[] => []),
    ]);
    const fitting = advice.videos.filter((id) => !watched.includes(id));
    const fresh = fitting.find((id) => !suggested.includes(id) && !assigned.includes(id));
    // Tosbi may offer a video that is already suggested, but only a new one is added to the suggestions.
    const video = videoPool.find((item) => item.id === (fresh ?? fitting[0]));
    if (fresh) {
      setSuggested((current) => {
        const next = [fresh, ...current.filter((id) => id !== fresh)];
        SecureStore.setItemAsync(suggestedKey, JSON.stringify(next)).catch(() => undefined);
        return next;
      });
    }
    // The student may have closed Tosbi or sent another report meanwhile. Emergency help is shown anyway.
    if (helpId.current === reportId || advice.action === 'urgent') {
      setHelp({ action: advice.action === 'video' && !video ? 'counselor' : advice.action, hidden, video });
    }
  }
  function closeHelp() {
    helpId.current = null;
    setHelp(null);
  }
  useEffect(() => {
    let active = true;
    async function loadWatched() {
      try {
        const stored = await SecureStore.getItemAsync(watchKey);
        if (!active) return;
        const ids: unknown = JSON.parse(stored ?? '[]');
        if (!Array.isArray(ids)) throw new Error();
        setWatched(ids.filter((id) => typeof id === 'string'));
        setWatchReady(true);
      } catch {
        if (active) Alert.alert('İzleme geçmişi yüklenemedi', 'Uygulamayı yeniden açmayı dene.');
      }
    }
    void loadWatched();
    return () => {
      active = false;
    };
  }, [watchKey]);

  async function toggleWatched(id: string) {
    if (!watchReady || savingWatch.current) return;
    savingWatch.current = true;
    const next = watched.includes(id) ? watched.filter((item) => item !== id) : [...watched, id];
    try {
      await SecureStore.setItemAsync(watchKey, JSON.stringify(next));
      setWatched(next);
    } catch {
      Alert.alert('İzleme durumu kaydedilemedi', 'Tekrar deneyebilirsin.');
    } finally {
      savingWatch.current = false;
    }
  }

  function switchCatalog(all: boolean) {
    Keyboard.dismiss();
    setQuery('');
    setGrade(null);
    setAllVideos(all);
  }
  const [journal, setJournal] = useState(false);
  const [navWidth, setNavWidth] = useState(0);
  const [navHeight, setNavHeight] = useState(0);
  const tour = useStudentTour(client, userId, !counselor);
  const position = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(0)).current;
  const slot = Math.max(0, navWidth - 8) / tabs.length;
  const indicatorX = useMemo(() => Animated.multiply(position, slot), [position, slot]);
  function navigate(next: Tab) {
    if (tab === next) return;
    const index = tabs.findIndex((t) => t.id === next);
    if (index < 0) return;
    resetKeyboardScroll();
    Keyboard.dismiss();
    slide.setValue(index > tabs.findIndex((t) => t.id === tab) ? 38 : -38);
    if (next === 'catalog') switchCatalog(false);
    setJournal(false);
    setTab(next);
    const config = { duration: 165, easing: Easing.out(Easing.cubic), useNativeDriver: true };
    Animated.parallel([
      Animated.timing(position, { ...config, toValue: index }),
      Animated.timing(slide, { ...config, toValue: 0 }),
    ]).start();
  }
  const [message, setMessage] = useState('');
  const [hideName, setHideName] = useState(false);
  const [sending, setSending] = useState(false);
  const [query, setQuery] = useState('');
  const [grade, setGrade] = useState<number | null>(null);
  const results = filterVideos(query, grade);
  const reportInput = useRef<TextInput>(null);
  const sendingRef = useRef(false);
  const pendingId = useRef<string | null>(null);
  const { scrollRef, setKeyboardTarget, resetKeyboardScroll, scrollProps } = useKeyboardScroll();
  const { dark, colors, styles, preference, themeReady, changeTheme } = appearance;
  const canSubmit = !sending && message.trim().length > 0;

  async function submitReport() {
    if (!canSubmit || sendingRef.current) return;
    Keyboard.dismiss();
    sendingRef.current = true;
    setSending(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const reportId = pendingId.current ?? randomUUID().toLowerCase();
      pendingId.current = reportId;
      const { data, error } = await client
        .rpc('submit_report', {
          p_message: message,
          p_hide_name: hideName,
          p_report_id: reportId,
        })
        .abortSignal(controller.signal);
      if (error?.code === '42501') {
        Alert.alert('Gönderim izni yok', 'Oturumunu ve öğrenci hesabı yetkini kontrol et.');
        return;
      }
      if (error?.code === '22023') {
        Alert.alert(
          'Metni kontrol et',
          'Boşluk dışında en az bir karakter yaz. En fazla 2000 karakter kullanabilirsin.',
        );
        return;
      }
      if (error?.code === 'P0002') {
        Alert.alert('Danışman atanmadı', 'Bu hesap için danışman ataması yapılması gerekiyor.');
        return;
      }
      if (error || data !== reportId) throw new Error('Report submission was not confirmed');
      pendingId.current = null;
      setMessage('');
      setHideName(false);
      void showHelp(reportId, hideName);
    } catch {
      Alert.alert('Gönderim doğrulanamadı', 'Bağlantını kontrol edip aynı bildirimle tekrar deneyebilirsin.');
    } finally {
      clearTimeout(timeout);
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
    const checked = watched.includes(video.id);
    return (
      <View key={video.id} style={styles.videoCard}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${video.title}, ${video.speaker}, İngilizce, YouTube`}
          onPress={() => void openVideo(video)}
          style={({ pressed }) => [styles.videoLink, pressed && styles.pressed]}
        >
          <View style={styles.videoIcon}>
            <Feather name="play" size={20} color={colors.accent} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.topic}>{video.topic}</Text>
            <Text style={styles.cardTitle}>{video.title}</Text>
            <Text style={styles.caption}>{video.speaker} · İngilizce</Text>
          </View>
          <Feather name="arrow-up-right" size={17} color={colors.muted} />
        </Pressable>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked, disabled: !watchReady }}
          accessibilityLabel={video.title + ', izledim'}
          disabled={!watchReady}
          onPress={() => toggleWatched(video.id)}
          style={({ pressed }) => [styles.watchButton, checked && styles.watched, pressed && styles.pressed]}
        >
          <Feather
            name={checked ? 'check-circle' : 'circle'}
            size={20}
            color={checked ? colors.accent : colors.muted}
          />
          <Text style={[styles.watchLabel, checked && { color: colors.accent }]}>
            {checked ? 'İzlendi' : 'İzledim'}
          </Text>
        </Pressable>
      </View>
    );
  }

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
              <Text accessibilityRole="header" style={styles.brand}>
                Okulda Ben
              </Text>
              <Text style={styles.caption}>{counselor ? 'Psikolojik danışman' : 'Öğrenci destek alanı'}</Text>
            </View>
          </View>
          {appointments.badge && tab !== 'appointments' && (
            <Pressable
              accessibilityRole="button"
              onPress={() => navigate('appointments')}
              style={[styles.demoNote, { marginHorizontal: 18, marginBottom: 8 }]}
            >
              <Feather name="bell" size={16} color={colors.clay} />
              <Text accessibilityLiveRegion="polite" style={styles.demoText}>
                Bekleyen görüşme talepleri var. Görüntüle
              </Text>
            </Pressable>
          )}
          <Animated.View style={[styles.flex, { transform: [{ translateX: slide }] }]}>
            <ScrollView key={tab} ref={scrollRef} contentContainerStyle={styles.page} {...scrollProps}>
              {tab === 'appointments' ? (
                <Appointments model={appointments} colors={colors} counselor={counselor} />
              ) : tab === 'students' ? (
                <Students
                  client={client}
                  colors={colors}
                  onNavigate={() => {
                    Keyboard.dismiss();
                    scrollRef.current?.scrollTo({ y: 0, animated: false });
                  }}
                />
              ) : tab === 'report' && counselor ? (
                <CounselorInbox client={client} colors={colors} userId={userId} />
              ) : tab === 'report' ? (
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
                      Seni dinliyoruz.
                    </Text>
                    <Text style={styles.heroBody}>Yaşadıklarını okul danışmanınla paylaşabilirsin.</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: journal }}
                    onPress={() => {
                      Keyboard.dismiss();
                      setJournal(!journal);
                    }}
                    style={styles.videoCard}
                  >
                    <Feather name={journal ? 'edit-3' : 'book-open'} color={colors.accent} size={21} />
                    <Text style={[styles.cardTitle, styles.flex]}>
                      {journal ? 'Bildirime dön' : 'Duygu günlüğüm'}
                    </Text>
                    <Feather name="chevron-right" color={colors.muted} size={18} />
                  </Pressable>
                  {journal ? (
                    <Journal client={client} colors={colors} />
                  ) : (
                    <>
                      <View style={styles.form}>
                        <Text accessibilityRole="header" style={styles.sectionTitle}>
                          Bizimle ne paylaşmak istersin?
                        </Text>
                        <TextInput
                          accessibilityLabel="Bildirim metni"
                          placeholder="İstediğin yerden başlayabilirsin…"
                          placeholderTextColor={colors.muted}
                          selectionColor={colors.accent}
                          keyboardAppearance={dark ? 'dark' : 'light'}
                          ref={reportInput}
                          onFocus={() => setKeyboardTarget(reportInput.current)}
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
                        <Text style={styles.counter}>
                          {message.length} / {messageLimit}
                        </Text>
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
                        <Text accessibilityLiveRegion="polite" style={styles.caption}>
                          {hideName
                            ? 'Hesap kodun bildirime eklenmez. Metne seni tanıtabilecek bilgiler yazma.'
                            : 'Danışmanın mesajınla birlikte öğrenci hesap kodunu da görür.'}
                        </Text>
                        <Pressable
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
                            {sending ? 'Gönderiliyor…' : 'Danışmanıma gönder'}
                          </Text>
                          <Feather name="send" size={17} color={canSubmit ? colors.onAccent : colors.muted} />
                        </Pressable>
                      </View>
                      <View style={styles.demoNote}>
                        <Feather name="clock" color={colors.clay} size={17} />
                        <Text style={styles.demoText}>
                          Mesajlar anında okunmayabilir. Acil bir durumda yanıt beklemeden güvendiğin bir
                          yetişkinden yardım iste.
                        </Text>
                      </View>
                    </>
                  )}
                </>
              ) : tab === 'catalog' ? (
                <>
                  <Text accessibilityRole="header" style={styles.pageTitle}>
                    Katalog
                  </Text>
                  <View accessibilityRole="tablist" style={styles.catalogSwitch}>
                    {['Öneriler', 'Hepsi'].map((label, index) => {
                      const selected = allVideos === (index === 1);
                      return (
                        <Pressable
                          key={label}
                          accessibilityRole="tab"
                          accessibilityState={{ selected }}
                          onPress={() => {
                            if (!selected) switchCatalog(index === 1);
                          }}
                          style={[styles.catalogChoice, selected && { backgroundColor: colors.accent }]}
                        >
                          <Feather
                            name={index ? 'grid' : 'bookmark'}
                            size={17}
                            color={selected ? colors.onAccent : colors.muted}
                          />
                          <Text
                            style={[styles.cardTitle, { color: selected ? colors.onAccent : colors.muted }]}
                          >
                            {label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {!allVideos && (
                    <Text style={styles.body}>
                      {counselor
                        ? 'Bir öğrenci seç ve katalogdan video ata.'
                        : 'Danışmanının ve Tosbi’nin senin için seçtiği videolar.'}
                    </Text>
                  )}
                </>
              ) : (
                <View style={styles.hero}>
                  <View style={styles.heroIcon}>
                    <Feather name="settings" size={21} color={colors.accent} />
                  </View>
                  <Text accessibilityRole="header" style={styles.pageTitle}>
                    Ayarlar
                  </Text>
                  <Text style={styles.body}>Görünümünü ve hesabını yönet.</Text>
                </View>
              )}
              {tab === 'catalog' && !allVideos && (
                <Recommendations
                  client={client}
                  colors={colors}
                  counselor={counselor}
                  card={videoCard}
                  suggested={suggested}
                  watched={watched}
                  catalog={() => switchCatalog(true)}
                />
              )}
              {tab === 'catalog' && allVideos && (
                <>
                  <View style={styles.search}>
                    <Feather name="search" size={19} color={colors.muted} />
                    <TextInput
                      accessibilityLabel="Video ara"
                      placeholder="Video ara"
                      autoCorrect={false}
                      value={query}
                      onChangeText={setQuery}
                      returnKeyType="search"
                      placeholderTextColor={colors.muted}
                      style={{ flex: 1, minHeight: 48, fontSize: 16, color: colors.text }}
                    />
                    {!!query && (
                      <Pressable
                        accessibilityLabel="Aramayı temizle"
                        accessibilityRole="button"
                        hitSlop={12}
                        onPress={() => setQuery('')}
                      >
                        <Feather name="x-circle" size={20} color={colors.muted} />
                      </Pressable>
                    )}
                  </View>
                  <View style={styles.chips}>
                    {[null, ...grades].map((value) => (
                      <Pressable
                        key={value ?? 'all'}
                        accessibilityLabel={value ? `${value}. sınıf` : 'Tüm sınıflar'}
                        accessibilityRole="button"
                        accessibilityState={{ selected: value === grade }}
                        onPress={() => setGrade(value)}
                        style={[styles.chip, value === grade && styles.selected]}
                      >
                        <Text style={styles.cardTitle}>{value ? `${value}.` : 'Tümü'}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={styles.section}>
                    <Text accessibilityLiveRegion="polite" style={styles.sectionTitle}>
                      {results.length ? results.length + ' video' : 'Video bulunamadı'}
                    </Text>
                    <VideoList videos={results} watched={watched} colors={colors} card={videoCard} />
                    {!results.length && (
                      <Pressable
                        accessibilityRole="button"
                        style={styles.button}
                        onPress={() => {
                          setQuery('');
                          setGrade(null);
                        }}
                      >
                        <Text style={styles.buttonText}>Filtreleri temizle</Text>
                      </Pressable>
                    )}
                  </View>
                </>
              )}
              {tab === 'settings' && (
                <View style={styles.section}>
                  <Text accessibilityRole="header" style={styles.sectionTitle}>
                    Tema
                  </Text>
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
                          <Feather
                            name={selected ? 'check-circle' : 'circle'}
                            size={20}
                            color={selected ? colors.accent : colors.muted}
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                  {!counselor && (
                    <Pressable accessibilityRole="button" onPress={tour.replay} style={styles.videoCard}>
                      <Feather name="help-circle" size={20} color={colors.accent} />
                      <Text style={[styles.cardTitle, styles.flex]}>Tanıtımı yeniden izle</Text>
                      <Feather name="chevron-right" color={colors.muted} size={18} />
                    </Pressable>
                  )}
                  <AccountForm
                    client={client}
                    colors={colors}
                    mode="password"
                    disabled={sending || appointments.busy}
                    hasDraft={!!message.trim()}
                    onKeyboardTarget={setKeyboardTarget}
                  />
                </View>
              )}
            </ScrollView>
          </Animated.View>
        </SafeAreaView>
        <SafeAreaView
          edges={['bottom', 'left', 'right']}
          style={styles.navSurface}
          onLayout={(e) => setNavHeight(e.nativeEvent.layout.height)}
        >
          <View
            accessibilityRole="tablist"
            style={styles.nav}
            onLayout={(e) => setNavWidth(e.nativeEvent.layout.width)}
          >
            {slot > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[styles.indicator, { width: slot - 2, transform: [{ translateX: indicatorX }] }]}
              />
            )}
            {tabs.map((item) => {
              const selected = tab === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => navigate(item.id)}
                  style={styles.navItem}
                >
                  <View style={styles.navIcon}>
                    <Feather name={item.icon} size={19} color={selected ? colors.accent : colors.muted} />
                  </View>
                  <Text
                    adjustsFontSizeToFit
                    numberOfLines={1}
                    minimumFontScale={0.65}
                    style={[styles.navLabel, selected && styles.navLabelSelected]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SafeAreaView>
        {help && (
          <TosbiHelp
            help={help}
            colors={colors}
            onClose={closeHelp}
            onMeeting={() => {
              closeHelp();
              navigate('appointments');
            }}
            onVideo={(video) => {
              closeHelp();
              void openVideo(video);
            }}
          />
        )}
        {tour.mode && (
          <StudentTour
            colors={colors}
            mode={tour.mode}
            navHeight={navHeight}
            onNavigate={navigate}
            onClose={tour.close}
          />
        )}
      </View>
    </SafeAreaProvider>
  );
}

const createStyles = (c: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    root: { flex: 1, backgroundColor: c.background },
    header: {
      paddingHorizontal: 22,
      paddingTop: 10,
      paddingBottom: 12,
      gap: 11,
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'center',
      width: '100%',
      maxWidth: 640,
    },
    brandIcon: {
      width: 39,
      height: 39,
      borderRadius: 14,
      backgroundColor: c.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brand: { fontSize: 21, fontWeight: '800', color: c.text, letterSpacing: -0.5 },
    caption: { fontSize: 13, color: c.muted, lineHeight: 18 },
    page: {
      paddingHorizontal: 18,
      paddingTop: 3,
      paddingBottom: 20,
      gap: 14,
      width: '100%',
      maxWidth: 640,
      alignSelf: 'center',
    },
    loginPage: {
      paddingHorizontal: 20,
      paddingTop: 28,
      paddingBottom: 32,
      gap: 20,
      width: '100%',
      maxWidth: 480,
      alignSelf: 'center',
    },
    welcome: { flexGrow: 1, justifyContent: 'center' },
    landscape: {
      height: 146,
      borderRadius: 28,
      overflow: 'hidden',
      backgroundColor: c.hero,
      alignItems: 'center',
    },
    sun: {
      position: 'absolute',
      width: 54,
      height: 54,
      borderRadius: 27,
      top: 21,
      right: '12%',
      backgroundColor: '#FFD58C',
    },
    hillBack: {
      position: 'absolute',
      backgroundColor: '#85C5AA',
      width: '105%',
      height: 190,
      top: 82,
      left: '16%',
      borderRadius: 100,
      transform: [{ rotate: '-12deg' }],
    },
    hillFront: {
      position: 'absolute',
      backgroundColor: '#38846E',
      width: '110%',
      height: 180,
      top: 94,
      right: '19%',
      borderRadius: 100,
      transform: [{ rotate: '12deg' }],
    },
    chat: {
      width: 84,
      height: 66,
      marginTop: 30,
      marginRight: 36,
      borderRadius: 30,
      backgroundColor: '#125342',
      justifyContent: 'center',
      alignItems: 'center',
      transform: [{ rotate: '-8deg' }],
    },
    tail: {
      position: 'absolute',
      backgroundColor: '#125342',
      width: 21,
      height: 18,
      bottom: -5,
      left: 11,
      transform: [{ skewX: '-28deg' }],
    },
    reply: {
      position: 'absolute',
      top: 66,
      marginLeft: 77,
      width: 58,
      height: 49,
      borderRadius: 21,
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
      transform: [{ rotate: '10deg' }],
    },
    entryHeader: { flexDirection: 'row', alignItems: 'center', gap: 11 },
    hero: { backgroundColor: c.hero, borderRadius: 24, padding: 18, gap: 8, overflow: 'hidden' },
    heroTitle: {
      color: c.text,
      fontSize: 31,
      lineHeight: 36,
      fontWeight: '800',
      letterSpacing: -0.9,
      maxWidth: '76%',
    },
    heroBody: { color: c.muted, fontSize: 14, lineHeight: 20, maxWidth: '76%' },
    pageTitle: { fontSize: 29, lineHeight: 34, fontWeight: '800', letterSpacing: -0.7, color: c.text },
    body: { color: c.muted, fontSize: 14, lineHeight: 20 },
    heroIcon: {
      height: 39,
      width: 39,
      borderRadius: 13,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: c.heroArt,
      marginBottom: 3,
    },
    heroDecoration: { width: 108, height: 120, position: 'absolute', top: 11, right: -8 },
    heroRing: {
      width: 90,
      height: 90,
      borderRadius: 45,
      borderWidth: 1,
      borderColor: c.accent,
      opacity: 0.26,
      position: 'absolute',
      right: -2,
      top: 15,
    },
    heroBubble: {
      width: 55,
      height: 55,
      borderRadius: 19,
      backgroundColor: c.heroArt,
      position: 'absolute',
      top: 30,
      right: 19,
      transform: [{ rotate: '12deg' }],
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: c.accent,
      position: 'absolute',
      right: 16,
      top: 10,
      opacity: 0.65,
    },
    form: {
      gap: 12,
      padding: 18,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    section: { gap: 8 },
    sectionTitle: { color: c.text, fontSize: 19, fontWeight: '700', lineHeight: 25 },
    input: {
      minHeight: 136,
      maxHeight: 210,
      padding: 12,
      fontSize: 16,
      lineHeight: 23,
      color: c.text,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 14,
      backgroundColor: c.input,
    },
    counter: { alignSelf: 'flex-end', color: c.muted, fontSize: 12 },
    privacyRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 10,
      paddingHorizontal: 10,
      minHeight: 52,
      borderRadius: 13,
      backgroundColor: c.input,
      borderWidth: 1,
      borderColor: c.border,
    },
    button: {
      minHeight: 52,
      paddingVertical: 10,
      backgroundColor: c.accent,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: 9,
    },
    buttonText: { color: c.onAccent, fontSize: 16, fontWeight: '700' },
    buttonDisabled: { backgroundColor: c.highlight },
    disabledText: { color: c.muted },
    pressed: { opacity: 0.74 },
    demoNote: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 14,
      backgroundColor: c.sand,
      borderRadius: 10,
    },
    demoText: { flex: 1, fontSize: 12, lineHeight: 17, color: c.clay },
    catalogSwitch: { flexDirection: 'row', padding: 4, borderRadius: 18, backgroundColor: c.highlight },
    catalogChoice: {
      flex: 1,
      minHeight: 46,
      borderRadius: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
    },
    videoLink: { flex: 1, flexDirection: 'row', gap: 9, alignItems: 'center', minHeight: 50 },
    watchButton: {
      minWidth: 53,
      minHeight: 54,
      padding: 5,
      gap: 4,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    watched: { backgroundColor: c.highlight },
    watchLabel: { fontSize: 11, fontWeight: '600', color: c.muted },
    videoCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      padding: 12,
      borderRadius: 15,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    videoIcon: {
      width: 43,
      height: 43,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.highlight,
    },
    cardTitle: { color: c.text, fontSize: 15, fontWeight: '600', lineHeight: 20 },
    topic: { fontSize: 12, lineHeight: 19, fontWeight: '700', color: c.accent },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 15,
      backgroundColor: c.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
    chip: {
      flexGrow: 1,
      alignItems: 'center',
      paddingHorizontal: 9,
      paddingVertical: 9,
      justifyContent: 'center',
      minHeight: 44,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    selected: { borderColor: c.accent, backgroundColor: c.highlight },
    navSurface: { borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surface },
    nav: {
      flexDirection: 'row',
      alignSelf: 'center',
      width: '100%',
      maxWidth: 640,
      paddingHorizontal: 4,
      paddingVertical: 6,
    },
    navItem: {
      flex: 1,
      paddingHorizontal: 2,
      minHeight: 58,
      gap: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navIcon: { alignItems: 'center', justifyContent: 'center', width: 54, height: 30, borderRadius: 13 },
    indicator: {
      position: 'absolute',
      top: 6,
      bottom: 6,
      left: 5,
      borderRadius: 17,
      backgroundColor: c.highlight,
    },
    navLabel: { color: c.muted, fontSize: 11, fontWeight: '600', textAlign: 'center' },
    navLabelSelected: { color: c.accent, fontWeight: '800' },
  });
