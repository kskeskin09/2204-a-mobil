import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { infoChecks, infoTexts, infoVersion } from './infoTexts';
import type { Palette } from './theme';

/** first: the whole tour. info: only the information texts. replay: opened from settings. */
export type TourMode = 'first' | 'info' | 'replay';
type TourTab = 'report' | 'appointments' | 'catalog' | 'settings';

const poses = {
  wave: require('./assets/tosbi/wave.png'),
  point: require('./assets/tosbi/point.png'),
  calm: require('./assets/tosbi/calm.png'),
  cheer: require('./assets/tosbi/cheer.png'),
};

// The privacy step must keep matching who can read each record in supabase/migrations.
const steps: readonly { tab: TourTab; pose: keyof typeof poses; title: string; body: readonly string[] }[] = [
  {
    tab: 'report',
    pose: 'wave',
    title: 'Merhaba, ben Tosbi!',
    body: ["Okulda Ben'e hoş geldin. Sana burayı gezdireyim."],
  },
  {
    tab: 'report',
    pose: 'point',
    title: 'Anlatmak istediğinde',
    body: ['Aklından geçenleri buradan danışmanına yazabilirsin. İstersen adını gizleyebilirsin.'],
  },
  {
    tab: 'report',
    pose: 'point',
    title: 'Kendini nasıl hissediyorsun?',
    body: ['Duygunu da buradan paylaşabilir, zamanla nasıl değiştiğini görebilirsin.'],
  },
  {
    tab: 'appointments',
    pose: 'point',
    title: 'Yüz yüze konuşmak istersen',
    body: ["Randevu istiyorum'a dokunman yeterli. Danışmanın seninle görüşecek."],
  },
  {
    tab: 'catalog',
    pose: 'point',
    title: 'Sana iyi gelecek videolar',
    body: ['Danışmanının senin için seçtiği videoları burada bulursun.'],
  },
  {
    tab: 'settings',
    pose: 'point',
    title: 'Burası da Ayarlar',
    body: ['Görünümü ve şifreni buradan değiştirebilirsin. Beni yeniden dinlemek istersen de buradayım.'],
  },
  {
    tab: 'report',
    pose: 'cheer',
    title: 'Düşüncelerin çok önemli',
    body: ['Büyük ya da küçük, hissettiğin her şey önemli. İstediğin yerden başlayabilirsin.'],
  },
  {
    tab: 'report',
    pose: 'calm',
    title: 'Aranızda kalır',
    body: [
      'Gönderdiğin bilgiler seninle psikolojik danışmanının arasında kalır. Yabancı hiç kimse gönderdiklerini göremez.',
      'Danışmanın acil mesajları önce görsün diye mesajını, adın olmadan, bir yapay zekâ da okur.',
      'Tek bir istisna var: Senin ya da bir başkasının güvenliği tehlikedeyse danışmanın yardım için başkalarına haber verebilir.',
    ],
  },
];

/**
 * Opens the tour once per student account, and the information texts again whenever their version changes.
 * The account keeps the marks, the device copy covers offline use.
 */
export function useStudentTour(client: SupabaseClient, userId: string, student: boolean) {
  const [mode, setMode] = useState<TourMode | null>(null);
  const storageKey = 'studentTour.' + userId;

  async function markAccount(readAt: string) {
    try {
      await client.auth.updateUser({
        data: { student_tour_seen: true, student_info_read: { version: infoVersion, at: readAt } },
      });
    } catch {
      // The device copy remains and the next launch tries again.
    }
  }

  useEffect(() => {
    if (!student) return;
    let active = true;
    async function check() {
      const [stored, account] = await Promise.all([
        AsyncStorage.getItem(storageKey).catch(() => null),
        client.auth.getSession().catch(() => null),
      ]);
      if (!active) return;
      const marks = account?.data.session?.user.user_metadata;
      if (marks?.student_info_read?.version === infoVersion) return;
      // The device copy is "version|time". Older app versions stored "1" for the tour alone.
      const [version, readAt] = (stored ?? '').split('|');
      if (version === infoVersion) void markAccount(readAt);
      else setMode(stored || marks?.student_tour_seen === true ? 'info' : 'first');
    }
    void check();
    return () => {
      active = false;
    };
  }, [client, storageKey, student]);

  function close() {
    if (mode !== 'replay') {
      const readAt = new Date().toISOString();
      AsyncStorage.setItem(storageKey, infoVersion + '|' + readAt).catch(() => undefined);
      void markAccount(readAt);
    }
    setMode(null);
  }

  return { mode, replay: () => setMode('replay'), close };
}

export function StudentTour({
  colors,
  mode,
  navHeight,
  onNavigate,
  onClose,
}: {
  colors: Palette;
  mode: TourMode;
  navHeight: number;
  onNavigate: (tab: TourTab) => void;
  onClose: () => void;
}) {
  // The information texts follow the last step.
  const [index, setIndex] = useState(mode === 'info' ? steps.length : 0);
  const [openText, setOpenText] = useState<string | null>(null);
  const [checked, setChecked] = useState<readonly boolean[]>(infoChecks.map(() => mode === 'replay'));
  const entrance = useRef(new Animated.Value(1)).current;
  const info = index === steps.length;
  const step = info ? null : steps[index];
  const text = infoTexts.find((item) => item.id === openText);
  const blocked = info && checked.includes(false);
  const s = createStyles(colors);
  // Small screens give the room to the text, so the privacy step fits without scrolling.
  const small = useWindowDimensions().height < 660;
  const mascotWidth = small ? 84 : 150;
  const showMascot = !text && !(small && (info || steps[index].body.length > 2));

  useEffect(() => {
    let active = true;
    onNavigate(step?.tab ?? 'report');
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (!active || reduced) return;
        entrance.setValue(0);
        Animated.timing(entrance, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.back(1.6)),
          useNativeDriver: true,
        }).start();
      });
    return () => {
      active = false;
    };
  }, [index]);

  function finish() {
    if (blocked) return;
    onNavigate('report');
    onClose();
  }

  function back() {
    if (text) setOpenText(null);
    else if (index && mode !== 'info') setIndex(index - 1);
    else if (mode === 'replay') finish();
    else if (mode === 'first') setIndex(steps.length);
  }

  return (
    <Modal
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {
        // Leaving the first step with the system back button would skip the tour by accident.
        if (text || index || mode === 'replay') back();
      }}
    >
      <View style={s.screen}>
        <View style={s.scrim}>
          {showMascot && (
            <Animated.Image
              accessible={false}
              source={poses[step?.pose ?? 'wave']}
              resizeMode="contain"
              style={[
                s.mascot,
                {
                  width: mascotWidth,
                  height: (mascotWidth * 16) / 15,
                  transform: [
                    { translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
                    { rotate: entrance.interpolate({ inputRange: [0, 1], outputRange: ['-5deg', '0deg'] }) },
                  ],
                },
              ]}
            />
          )}
          <View style={s.card}>
            <ScrollView
              style={s.scroll}
              contentContainerStyle={s.copy}
              key={text?.id ?? index}
              persistentScrollbar={!!text}
            >
              {!text && mode !== 'info' && (
                <Text style={s.count}>
                  {index + 1} / {steps.length + 1}
                </Text>
              )}
              <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.title}>
                {text?.title ?? step?.title ?? 'Başlamadan önce'}
              </Text>
              {step?.body.map((line) => (
                <Text key={line} style={s.body}>
                  {line}
                </Text>
              ))}
              {text?.sections.map((section) => (
                <View key={section.heading}>
                  <Text style={s.heading}>{section.heading}</Text>
                  <Text style={s.detail}>{section.body}</Text>
                </View>
              ))}
              {info && !text && (
                <>
                  <Text style={s.body}>Bilgilerini nasıl kullandığımızı kutulara dokunup okuyabilirsin.</Text>
                  <View style={s.boxes}>
                    {infoTexts.map((item) => (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        onPress={() => setOpenText(item.id)}
                        style={({ pressed }) => [s.box, pressed && s.pressed]}
                      >
                        <Feather name={item.icon} size={18} color={colors.accent} />
                        <Text style={s.boxText}>{item.title}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
            </ScrollView>
            {/* Outside the scroll area, so the ticks that unlock the button are always in sight. */}
            {info && !text && mode !== 'replay' && (
              <View>
                {infoChecks.map((label, i) => (
                  <Pressable
                    key={label}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: checked[i] }}
                    onPress={() => setChecked(checked.map((value, at) => (at === i ? !value : value)))}
                    style={s.check}
                  >
                    <Feather
                      name={checked[i] ? 'check-square' : 'square'}
                      size={24}
                      color={checked[i] ? colors.accent : colors.muted}
                    />
                    <Text style={s.checkText}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            <View style={s.actions}>
              {text ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setOpenText(null)}
                  style={({ pressed }) => [s.primary, pressed && s.pressed]}
                >
                  <Text style={s.primaryText}>Kapat</Text>
                </Pressable>
              ) : (
                <>
                  {mode !== 'info' && (
                    <Pressable accessibilityRole="button" onPress={back} style={s.secondary}>
                      <Text style={s.secondaryText}>{index ? 'Geri' : 'Geç'}</Text>
                    </Pressable>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: blocked }}
                    disabled={blocked}
                    onPress={() => (info ? finish() : setIndex(index + 1))}
                    style={({ pressed }) => [s.primary, blocked && s.disabled, pressed && s.pressed]}
                  >
                    <Text style={[s.primaryText, blocked && s.disabledText]}>
                      {!info ? 'Devam' : mode === 'replay' ? 'Bitti' : 'Başlayalım'}
                    </Text>
                    <Feather
                      name={info ? 'check' : 'arrow-right'}
                      size={18}
                      color={blocked ? colors.muted : colors.onAccent}
                    />
                  </Pressable>
                </>
              )}
            </View>
          </View>
        </View>
        {/* The menu stays bright so the highlighted tab shows where Tosbi is pointing. */}
        <View style={{ height: navHeight }} />
      </View>
    </Modal>
  );
}

const createStyles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1 },
    scrim: {
      flex: 1,
      justifyContent: 'flex-end',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingTop: 40,
      paddingBottom: 12,
      backgroundColor: 'rgba(8, 24, 19, 0.62)',
    },
    mascot: { marginBottom: -14, zIndex: 1 },
    card: {
      flexShrink: 1,
      width: '100%',
      maxWidth: 480,
      padding: 18,
      paddingTop: 22,
      gap: 14,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    scroll: { flexGrow: 0, flexShrink: 1 },
    copy: { gap: 8 },
    count: { color: c.accent, fontSize: 12, fontWeight: '700' },
    title: { color: c.text, fontSize: 22, lineHeight: 28, fontWeight: '800', letterSpacing: -0.4 },
    body: { color: c.text, fontSize: 16, lineHeight: 23 },
    heading: { color: c.text, fontSize: 15, lineHeight: 21, fontWeight: '700' },
    detail: { color: c.text, fontSize: 15, lineHeight: 22 },
    boxes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    box: {
      flexGrow: 1,
      flexBasis: '45%',
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 14,
      backgroundColor: c.highlight,
    },
    boxText: { flex: 1, color: c.text, fontSize: 14, lineHeight: 18, fontWeight: '600' },
    check: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10 },
    checkText: { flex: 1, color: c.text, fontSize: 15, lineHeight: 20 },
    disabled: { backgroundColor: c.highlight },
    disabledText: { color: c.muted },
    actions: { flexDirection: 'row', gap: 10 },
    secondary: {
      minHeight: 50,
      minWidth: 84,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
    },
    secondaryText: { color: c.accent, fontSize: 16, fontWeight: '700' },
    primary: {
      flex: 1,
      minHeight: 50,
      flexDirection: 'row',
      gap: 8,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: c.accent,
    },
    primaryText: { color: c.onAccent, fontSize: 16, fontWeight: '700' },
    pressed: { opacity: 0.74 },
  });
