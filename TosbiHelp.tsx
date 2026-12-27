import { Feather } from '@expo/vector-icons';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ComponentProps } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Route } from './reportTypes';
import type { Palette } from './theme';
import type { Video } from './videos';

export type Help = { action: Route | 'waiting' | 'unrated'; hidden: boolean; video?: Video };

/** Asks for a rating of a report that was already delivered. After a failure Tosbi points to the counselor and 112. */
export async function askTosbi(
  client: SupabaseClient,
  id: string,
): Promise<{ action: Route | 'unrated'; videos: string[] }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const { data, error } = await Promise.race([
      client.functions.invoke('rate-report', { body: { id } }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), 28000);
      }),
    ]);
    if (error) throw error;
    const action = data?.action;
    if (action !== 'urgent' && action !== 'video' && action !== 'counselor' && action !== 'unrated')
      throw new Error();
    return { action, videos: Array.isArray(data.videos) ? data.videos : [] };
  } catch {
    return { action: 'unrated', videos: [] };
  } finally {
    clearTimeout(timer);
  }
}

const images = {
  waiting: require('./assets/tosbi/calm.png'),
  urgent: require('./assets/tosbi/calm.png'),
  counselor: require('./assets/tosbi/point.png'),
  unrated: require('./assets/tosbi/point.png'),
  video: require('./assets/tosbi/wave.png'),
};

const titles: Record<Help['action'], string> = {
  waiting: 'Mesajın danışmanına ulaştı',
  counselor: 'Mesajın danışmanına ulaştı',
  unrated: 'Mesajın danışmanına ulaştı',
  video: 'Mesajın danışmanına ulaştı',
  urgent: 'Yalnız değilsin',
};

export function TosbiHelp({
  help,
  colors,
  onClose,
  onMeeting,
  onVideo,
}: {
  help: Help;
  colors: Palette;
  onClose: () => void;
  onMeeting: () => void;
  onVideo: (video: Video) => void;
}) {
  const s = createStyles(colors);
  const { action, hidden, video } = help;
  const toCounselor = action === 'counselor' || action === 'unrated';

  async function call(number: string) {
    try {
      await Linking.openURL('tel:' + number);
    } catch {
      Alert.alert('Arama açılamadı', number + ' numarasını telefonundan arayabilirsin.');
    }
  }
  function button(
    label: string,
    icon: ComponentProps<typeof Feather>['name'],
    onPress: () => void,
    primary = false,
  ) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [s.button, primary && s.primary, pressed && s.pressed]}
      >
        <Feather name={icon} size={18} color={primary ? colors.onAccent : colors.accent} />
        <Text style={[s.buttonText, primary && { color: colors.onAccent }]}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <Modal
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <SafeAreaView style={s.scrim}>
        <Image accessible={false} source={images[action]} resizeMode="contain" style={s.mascot} />
        <View style={s.card}>
          <ScrollView style={s.scroll} contentContainerStyle={s.copy}>
            <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.title}>
              {titles[action]}
            </Text>
            {action === 'waiting' && (
              <ActivityIndicator accessibilityLabel="Bekleniyor" color={colors.accent} />
            )}
            {action === 'video' && (
              <>
                <Text style={s.body}>
                  Bu olay seni etkilemişe benziyor, sana yardımı dokunabilecek bir video izlemek ister misin?
                </Text>
                {video && (
                  <View style={s.video}>
                    <Text style={s.videoTitle}>{video.title}</Text>
                    <Text style={s.caption}>{video.speaker} · İngilizce</Text>
                  </View>
                )}
              </>
            )}
            {toCounselor && (
              <Text style={s.body}>
                Bunu paylaşman çok değerli. İstersen danışmanınla yüz yüze de konuşabilirsin.
              </Text>
            )}
            {action === 'unrated' && (
              <Text style={s.body}>Sen ya da bir başkası tehlikedeyse 112’yi ara.</Text>
            )}
            {action === 'urgent' && (
              <>
                <Text style={s.body}>
                  Bunu anlattığın iyi oldu. Danışmanın mesajını hemen görmeyebilir. Şimdi güvendiğin bir
                  yetişkinin yanına git ve ona anlat.
                </Text>
                <Text style={s.body}>
                  Sen ya da bir başkası tehlikedeyse 112’yi ara. Şiddet, ihmal veya istismar için Alo 183’ü
                  günün her saati ücretsiz arayabilirsin.
                </Text>
              </>
            )}
            {hidden && (action === 'urgent' || toCounselor) && (
              <Text style={s.body}>
                Adını gizlediğin için danışmanın sana kendisi ulaşamaz. Konuşmak istersen randevu iste.
              </Text>
            )}
          </ScrollView>
          <View style={s.actions}>
            {action === 'urgent' && (
              <>
                {button('112’yi ara', 'phone', () => void call('112'), true)}
                {button('Alo 183’ü ara', 'phone', () => void call('183'))}
              </>
            )}
            {action === 'video' && video && button('Evet, izleyeyim', 'play', () => onVideo(video), true)}
            {action !== 'waiting' &&
              button('Danışmanımla konuşmak istiyorum', 'calendar', onMeeting, toCounselor)}
            <Pressable accessibilityRole="button" onPress={onClose} style={s.close}>
              <Text style={s.closeText}>{action === 'video' ? 'Şimdi değil' : 'Kapat'}</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const createStyles = (c: Palette) =>
  StyleSheet.create({
    scrim: {
      flex: 1,
      justifyContent: 'flex-end',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingTop: 30,
      paddingBottom: 14,
      backgroundColor: 'rgba(8, 24, 19, 0.62)',
    },
    mascot: { width: 120, height: 128, marginBottom: -14, zIndex: 1 },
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
    copy: { gap: 10 },
    title: { color: c.text, fontSize: 22, lineHeight: 28, fontWeight: '800', letterSpacing: -0.4 },
    body: { color: c.text, fontSize: 16, lineHeight: 23 },
    video: { padding: 12, gap: 3, borderRadius: 14, backgroundColor: c.input },
    videoTitle: { color: c.text, fontSize: 16, lineHeight: 22, fontWeight: '700' },
    caption: { color: c.muted, fontSize: 13, lineHeight: 18 },
    actions: { gap: 8 },
    button: {
      minHeight: 50,
      flexDirection: 'row',
      gap: 9,
      paddingHorizontal: 12,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: c.highlight,
    },
    primary: { backgroundColor: c.accent },
    buttonText: { color: c.accent, fontSize: 16, fontWeight: '700', flexShrink: 1 },
    close: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    closeText: { color: c.muted, fontSize: 15, fontWeight: '700' },
    pressed: { opacity: 0.74 },
  });
