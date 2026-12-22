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
import type { Palette } from './theme';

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
    body: ["Okulda Ben'e hoş geldin. Acelemiz yok, sana burayı adım adım gezdireyim."],
  },
  {
    tab: 'report',
    pose: 'point',
    title: 'Anlatmak istediğinde',
    body: [
      'Bildirim sekmesinde aklından geçenleri okul danışmanına yazabilirsin.',
      "Adımı gizle'yi açarsan mesajın hesabın belli olmadan gider.",
    ],
  },
  {
    tab: 'report',
    pose: 'point',
    title: 'Kendini nasıl hissediyorsun?',
    body: [
      'Yine Bildirim sekmesinde, Haftalık duygu günlüğüm kartında kaydırıcıyla duygunu seçebilirsin. Değişimini grafikte görürsün.',
      'Duygun ve notun seninle psikolojik danışmanının arasında kalır, yabancı hiç kimse göremez.',
    ],
  },
  {
    tab: 'appointments',
    pose: 'point',
    title: 'Yüz yüze konuşmak istersen',
    body: [
      "Randevularım sekmesinde Randevu istiyorum'a dokunman yeterli. Danışmanın isteğini görür ve seninle yüz yüze görüşür.",
    ],
  },
  {
    tab: 'catalog',
    pose: 'point',
    title: 'Sana iyi gelecek videolar',
    body: [
      "Katalog'da danışmanının senin için seçtiği videolar var. Hepsi'ne dokunursan bütün videolara bakabilirsin.",
    ],
  },
  {
    tab: 'settings',
    pose: 'point',
    title: 'Burası da Ayarlar',
    body: ['Temayı ve şifreni buradan değiştirebilirsin. Beni yeniden dinlemek istersen de burada bulursun.'],
  },
  {
    tab: 'report',
    pose: 'cheer',
    title: 'Düşüncelerin çok önemli',
    body: ['Büyük ya da küçük, hissettiğin her şey önemli. Burada yanlış cevap yok, istediğin yerden başlayabilirsin.'],
  },
  {
    tab: 'report',
    pose: 'calm',
    title: 'Aranızda kalır',
    body: [
      'Gönderdiğin bilgiler sadece seninle psikolojik danışmanının arasında kalır. Yabancı hiç kimse gönderdiklerini göremez.',
      'Tek bir istisna var: Senin ya da bir başkasının güvenliği tehlikedeyse danışmanın yardım için başkalarına haber verebilir.',
    ],
  },
];

/** Opens the tour once per student account. The account keeps the mark, the device copy covers offline use. */
export function useStudentTour(client: SupabaseClient, userId: string, student: boolean) {
  const [visible, setVisible] = useState(false);
  const storageKey = 'studentTour.' + userId;

  async function markAccount() {
    try {
      await client.auth.updateUser({ data: { student_tour_seen: true } });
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
      if (account?.data.session?.user.user_metadata.student_tour_seen === true) return;
      if (stored) void markAccount();
      else setVisible(true);
    }
    void check();
    return () => {
      active = false;
    };
  }, [client, storageKey, student]);

  function close() {
    setVisible(false);
    AsyncStorage.setItem(storageKey, '1').catch(() => undefined);
    void markAccount();
  }

  return { visible, open: () => setVisible(true), close };
}

export function StudentTour({
  colors,
  navHeight,
  onNavigate,
  onClose,
}: {
  colors: Palette;
  navHeight: number;
  onNavigate: (tab: TourTab) => void;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const entrance = useRef(new Animated.Value(1)).current;
  const step = steps[index];
  const last = index === steps.length - 1;
  const s = createStyles(colors);
  // Small screens give the room to the text, so the privacy step fits without scrolling.
  const mascotWidth = useWindowDimensions().height < 660 ? 84 : 150;

  useEffect(() => {
    let active = true;
    onNavigate(step.tab);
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
    onNavigate('report');
    onClose();
  }

  return (
    <Modal
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => (index ? setIndex(index - 1) : finish())}
    >
      <View style={s.screen}>
        <View style={s.scrim}>
          <Animated.Image
            accessible={false}
            source={poses[step.pose]}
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
          <View style={s.card}>
            <ScrollView style={s.scroll} contentContainerStyle={s.copy} key={index}>
              <Text style={s.count}>
                {index + 1} / {steps.length}
              </Text>
              <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.title}>
                {step.title}
              </Text>
              {step.body.map((text) => (
                <Text key={text} style={s.body}>
                  {text}
                </Text>
              ))}
            </ScrollView>
            <View style={s.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => (index ? setIndex(index - 1) : finish())}
                style={s.secondary}
              >
                <Text style={s.secondaryText}>{index ? 'Geri' : 'Geç'}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => (last ? finish() : setIndex(index + 1))}
                style={({ pressed }) => [s.primary, pressed && s.pressed]}
              >
                <Text style={s.primaryText}>{last ? 'Başlayalım' : 'Devam'}</Text>
                <Feather name={last ? 'check' : 'arrow-right'} size={18} color={colors.onAccent} />
              </Pressable>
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
    actions: { flexDirection: 'row', gap: 10 },
    secondary: { minHeight: 50, minWidth: 84, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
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
