import { Feather } from '@expo/vector-icons';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import {
  Alert, AppState, Keyboard, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { loginEmail } from './studentInfo';
import type { Palette } from './theme';
import type { KeyboardScrollTarget } from './useKeyboardScroll';

type Props = {
  client: SupabaseClient | null;
  colors: Palette;
  /** first: the student replaces the temporary password before using the app. */
  mode: 'login' | 'password' | 'first';
  disabled?: boolean;
  hasDraft?: boolean;
  onKeyboardTarget?: (target: KeyboardScrollTarget | null) => void;
};

export function AccountForm({
  client, colors, mode, disabled = false, hasDraft = false, onKeyboardTarget,
}: Props) {
  const login = mode === 'login';
  const oldLabel = mode === 'first' ? 'Sana verilen şifre' : 'Eski şifre';
  const styles = createStyles(colors);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [nextPassword, setNextPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<'submit' | 'logout' | null>(null);
  const running = useRef(false);
  const emailInput = useRef<TextInput>(null);
  const passwordInput = useRef<TextInput>(null);
  const nextPasswordInput = useRef<TextInput>(null);
  const confirmationInput = useRef<TextInput>(null);
  const locked = disabled || !client || busy !== null;
  const canSubmit = Boolean(
    !locked && password && (login ? email.trim() : nextPassword && confirmation),
  );
  const maskLoginPassword = login && !showPassword;

  useEffect(() => {
    if (!login) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        setShowPassword(false);
      }
    });
    return () => subscription.remove();
  }, [login]);

  async function submit() {
    if (!client || !canSubmit || running.current) return;
    setNotice('');
    const address = loginEmail(email);
    if (login && !/^[^\s@]+@[^\s@]+$/.test(address)) {
      setNotice('Okul numaranı yalnızca rakamlarla yaz.');
      emailInput.current?.focus();
      return;
    }
    if (!login && password === nextPassword) {
      setNotice('Yeni şifren öncekinden farklı olmalı.');
      return;
    }
    if (!login && nextPassword !== confirmation) {
      setNotice('Yeni şifreler birbiriyle eşleşmiyor.');
      return;
    }

    running.current = true;
    setBusy('submit');
    setShowPassword(false);
    Keyboard.dismiss();
    try {
      if (login) {
        const { error } = await client.auth.signInWithPassword({ email: address, password });
        if (error) {
          setNotice(error.code === 'invalid_credentials'
            ? 'Okul numarası veya şifre hatalı.'
            : error.code === 'over_request_rate_limit'
            ? 'Şu an çok fazla giriş deneniyor. Birkaç dakika sonra tekrar dene.'
            : 'Giriş yapılamadı. Bağlantını ve hesap bilgilerini kontrol edip tekrar dene.');
        }
      } else {
        const { error } = await client.auth.updateUser({
          password: nextPassword,
          current_password: password,
          ...(mode === 'first' && { data: { temporary_password: false } }),
        });
        if (error) {
          setNotice(error.code === 'weak_password'
            ? 'Yeni şifre hesabın güvenlik koşullarını karşılamıyor.'
            : `Şifre değiştirilemedi. ${mode === 'first' ? 'Sana verilen şifreyi' : 'Eski şifreni'} kontrol edip tekrar dene.`);
          return;
        }
        setPassword('');
        setNextPassword('');
        setConfirmation('');
        setNotice('Şifren güncellendi.');
      }
    } catch {
      setNotice('Bağlantı kurulamadı. Tekrar deneyebilirsin.');
    } finally {
      running.current = false;
      setBusy(null);
    }
  }

  function requestSignOut() {
    if (!hasDraft) return void signOut();
    Alert.alert('Çıkış yapılsın mı?', 'Göndermediğin bildirim bu cihazdan silinecek.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkış yap', style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  async function signOut() {
    if (!client || locked || running.current) return;
    running.current = true;
    setBusy('logout');
    setNotice('');
    Keyboard.dismiss();
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) setNotice('Oturum kapatılamadı. Tekrar deneyebilirsin.');
    } catch {
      setNotice('Oturum kapatılamadı. Tekrar deneyebilirsin.');
    } finally {
      running.current = false;
      setBusy(null);
    }
  }

  return (
    <View style={styles.form}>
      <Text accessibilityRole="header" style={styles.title}>{login ? 'Hoş geldin' : mode === 'first' ? 'Kendi şifreni belirle' : 'Şifreni değiştir'}</Text>
      {mode === 'first' && (
        <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>
          Devam etmek için yalnızca senin bildiğin yeni bir şifre seç.
        </Text>
      )}
      {login && (
        <>
          <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>Okulunun verdiği hesapla giriş yap.</Text>
          <Text style={styles.label}>Okul numarası</Text>
          <TextInput
            accessibilityLabel="Okul numarası. Danışmanlar e-posta yazar."
            placeholder="Danışmansan e-postanı yaz"
            placeholderTextColor={colors.muted}
            onFocus={() => onKeyboardTarget?.(emailInput.current)}
            onBlur={() => onKeyboardTarget?.(null)}
            ref={emailInput}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            keyboardType="email-address"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordInput.current?.focus()}
            editable={!locked}
            onChangeText={setEmail}
            value={email}
            style={styles.input}
          />
        </>
      )}
      <Text style={styles.label}>{login ? 'Şifre' : oldLabel}</Text>
      <View>
        <TextInput
          ref={passwordInput}
          accessibilityLabel={login ? 'Şifre' : oldLabel}
          placeholder={login ? 'Şifreni gir' : undefined}
          placeholderTextColor={colors.muted}
          autoComplete="current-password"
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={!login || maskLoginPassword}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          returnKeyType={login ? 'go' : undefined}
          onSubmitEditing={login ? () => void submit() : undefined}
          onFocus={() => onKeyboardTarget?.(passwordInput.current)}
          onBlur={() => onKeyboardTarget?.(null)}
          editable={!locked}
          onChangeText={setPassword}
          value={password}
          style={[styles.input, login && styles.loginPasswordInput]}
        />
        {login && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
            accessibilityState={{ disabled: locked }}
            disabled={locked}
            onPress={() => {
              setShowPassword((visible) => !visible);
            }}
            style={styles.passwordVisibility}
          >
            <Feather name={showPassword ? 'eye-off' : 'eye'} size={20} color={colors.accent} />
          </Pressable>
        )}
      </View>
      {!login && (
        <>
          <Text style={styles.label}>Yeni şifre</Text>
          <TextInput
            accessibilityLabel="Yeni şifre"
            ref={nextPasswordInput}
            autoComplete="new-password"
            secureTextEntry
            onFocus={() => onKeyboardTarget?.(nextPasswordInput.current)}
            onBlur={() => onKeyboardTarget?.(null)}
            editable={!locked}
            onChangeText={setNextPassword}
            value={nextPassword}
            style={styles.input}
          />
          <Text style={styles.label}>Yeni şifre tekrar</Text>
          <TextInput
            accessibilityLabel="Yeni şifre tekrar"
            ref={confirmationInput}
            autoComplete="new-password"
            secureTextEntry
            onFocus={() => onKeyboardTarget?.(confirmationInput.current)}
            onBlur={() => onKeyboardTarget?.(null)}
            editable={!locked}
            onChangeText={setConfirmation}
            value={confirmation}
            style={styles.input}
          />
        </>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSubmit, busy: busy === 'submit' }}
        disabled={!canSubmit}
        onPress={() => void submit()}
        style={[styles.button, !canSubmit && styles.disabled]}
      >
        <Text style={[styles.buttonText, !canSubmit && styles.label]}>
          {busy === 'submit' ? 'Bekleniyor…' : login ? 'Giriş yap' : 'Şifreyi güncelle'}
        </Text>
        {login && <Feather name="arrow-right" size={19} color={canSubmit ? colors.onAccent : colors.muted} />}
      </Pressable>
      {notice !== '' && <Text accessibilityRole="alert" style={styles.label}>{notice}</Text>}
      {!login && (
        <Pressable accessibilityRole="button" disabled={locked}
          onPress={requestSignOut} style={styles.signOut}>
          <Text style={styles.signOutText}>{busy === 'logout' ? 'Çıkış yapılıyor…' : 'Çıkış yap'}</Text>
        </Pressable>
      )}
    </View>
  );
}

const createStyles = (c: Palette) => StyleSheet.create({
  form: { borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, padding: 20, gap: 11 },
  title: { color: c.text, fontSize: 24, fontWeight: '700', letterSpacing: -0.5 },
  label: { color: c.text, fontWeight: '600', fontSize: 14 },
  input: { backgroundColor: c.input, borderColor: c.border, borderWidth: 1, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 10, minHeight: 52, color: c.text, fontSize: 16 },
  loginPasswordInput: { paddingRight: 49 },
  passwordVisibility: { position: 'absolute', top: 0, bottom: 0, right: 1, width: 46,
    alignItems: 'center', justifyContent: 'center' },
  button: { flexDirection: 'row', gap: 10, minHeight: 52, padding: 10, alignItems: 'center', justifyContent: 'center',
    borderRadius: 13, backgroundColor: c.accent, marginTop: 3 },
  disabled: { backgroundColor: c.highlight },
  buttonText: { color: c.onAccent, fontSize: 16, fontWeight: '700' },
  signOut: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  signOutText: { color: c.accent, fontSize: 15, fontWeight: '700' },
});
