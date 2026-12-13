import { Feather } from '@expo/vector-icons';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import {
  AppState, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import type { Palette } from './theme';
import type { KeyboardScrollTarget } from './useKeyboardScroll';

type Props = {
  client: SupabaseClient | null;
  colors: Palette;
  mode: 'login' | 'password';
  disabled?: boolean;
  onKeyboardTarget?: (target: KeyboardScrollTarget | null) => void;
};

const revealDurationMs = 1000;

export function AccountForm({
  client, colors, mode, disabled = false, onKeyboardTarget,
}: Props) {
  const login = mode === 'login';
  const styles = createStyles(colors);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [visibleCharacter, setVisibleCharacter] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<'submit' | 'logout' | null>(null);
  const running = useRef(false);
  const passwordInput = useRef<TextInput>(null);
  const nextPasswordInput = useRef<TextInput>(null);
  const confirmationInput = useRef<TextInput>(null);
  const submitButton = useRef<View>(null);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locked = disabled || !client || busy !== null;
  const canSubmit = Boolean(
    !locked && password && (login ? email.trim() : nextPassword && confirmation),
  );
  const maskLoginPassword = login && !showPassword;
  const showPreview = maskLoginPassword && !locked && visibleCharacter !== '';
  const passwordLength = Array.from(password).length;

  useEffect(() => {
    if (!login) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        setShowPassword(false);
        setVisibleCharacter('');
      }
    });
    return () => {
      subscription.remove();
      if (revealTimer.current !== null) clearTimeout(revealTimer.current);
    };
  }, [login]);

  function hideCharacter() {
    if (revealTimer.current !== null) clearTimeout(revealTimer.current);
    revealTimer.current = null;
    setVisibleCharacter('');
  }

  function changePassword(value: string) {
    setPassword(value);
    hideCharacter();
    if (!maskLoginPassword || !value.startsWith(password)) return;

    const appended = Array.from(value.slice(password.length));
    if (appended.length !== 1) return;

    setVisibleCharacter(appended[0]);
    revealTimer.current = setTimeout(() => {
      revealTimer.current = null;
      setVisibleCharacter('');
    }, revealDurationMs);
  }

  async function submit() {
    if (!client || !canSubmit || running.current) return;
    setNotice('');
    if (!login && nextPassword !== confirmation) {
      setNotice('Yeni şifreler birbiriyle eşleşmiyor.');
      return;
    }

    running.current = true;
    setBusy('submit');
    setShowPassword(false);
    hideCharacter();
    Keyboard.dismiss();
    try {
      if (login) {
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          setNotice(error.code === 'invalid_credentials'
            ? 'E-posta veya şifre hatalı.'
            : 'Giriş yapılamadı. Bağlantını ve hesap bilgilerini kontrol edip tekrar dene.');
        }
      } else {
        const { error } = await client.auth.updateUser({ password: nextPassword, current_password: password });
        if (error) {
          setNotice(error.code === 'weak_password'
            ? 'Yeni şifre hesabın güvenlik koşullarını karşılamıyor.'
            : 'Şifre değiştirilemedi. Eski şifreni kontrol edip tekrar dene.');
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
      <Text accessibilityRole="header" style={styles.title}>{login ? 'Giriş yap' : 'Şifreni değiştir'}</Text>
      {login && (
        <>
          <Text style={styles.label}>E-posta</Text>
          <TextInput
            accessibilityLabel="E-posta"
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
      <Text style={styles.label}>{login ? 'Şifre' : 'Eski şifre'}</Text>
      <View>
        <TextInput
          ref={passwordInput}
          accessibilityLabel={login ? 'Şifre' : 'Eski şifre'}
          autoComplete="current-password"
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={!login || maskLoginPassword}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          returnKeyType={login ? 'go' : undefined}
          onSubmitEditing={login ? () => void submit() : undefined}
          onFocus={() => onKeyboardTarget?.(login ? submitButton.current : passwordInput.current)}
          onBlur={() => {
            if (login) hideCharacter();
            onKeyboardTarget?.(null);
          }}
          editable={!locked}
          onChangeText={changePassword}
          value={password}
          style={[styles.input, login && styles.loginPasswordInput, maskLoginPassword && styles.hiddenPasswordInput]}
        />
        {maskLoginPassword && passwordLength > 0 && (
          // Keep the native field secure and draw the mask ourselves to control the reveal time.
          <View pointerEvents="none" accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants" style={styles.passwordMask}>
            <Text numberOfLines={1} ellipsizeMode="head" style={styles.passwordMaskText}>
              {showPreview
                ? '•'.repeat(passwordLength - 1) + visibleCharacter
                : '•'.repeat(passwordLength)}
            </Text>
          </View>
        )}
        {login && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
            accessibilityState={{ disabled: locked }}
            disabled={locked}
            onPress={() => {
              hideCharacter();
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
        ref={submitButton}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSubmit, busy: busy === 'submit' }}
        disabled={!canSubmit}
        onPress={() => void submit()}
        style={[styles.button, !canSubmit && styles.disabled]}
      >
        <Text style={[styles.buttonText, !canSubmit && styles.label]}>
          {busy === 'submit' ? 'Bekleniyor…' : login ? 'Giriş yap' : 'Şifreyi güncelle'}
        </Text>
      </Pressable>
      {notice !== '' && <Text accessibilityRole="alert" style={styles.label}>{notice}</Text>}
      {!login && (
        <Pressable accessibilityRole="button" disabled={locked}
          onPress={() => void signOut()} style={styles.signOut}>
          <Text style={styles.signOutText}>{busy === 'logout' ? 'Çıkış yapılıyor…' : 'Çıkış yap'}</Text>
        </Pressable>
      )}
    </View>
  );
}

const createStyles = (c: Palette) => StyleSheet.create({
  form: { borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, padding: 15, gap: 9 },
  title: { color: c.text, fontSize: 21, fontWeight: '700', marginBottom: 3 },
  label: { color: c.muted, fontSize: 14 },
  input: { backgroundColor: c.input, borderColor: c.border, borderWidth: 1, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 10, minHeight: 46, color: c.text, fontSize: 16 },
  loginPasswordInput: { paddingRight: 49 },
  hiddenPasswordInput: { color: 'transparent', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  passwordMask: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', paddingLeft: 13, paddingRight: 50 },
  passwordMaskText: { color: c.text, fontSize: 16, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  passwordVisibility: { position: 'absolute', top: 0, bottom: 0, right: 1, width: 46,
    alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 47, padding: 10, alignItems: 'center', justifyContent: 'center',
    borderRadius: 13, backgroundColor: c.accent, marginTop: 3 },
  disabled: { backgroundColor: c.highlight },
  buttonText: { color: c.onAccent, fontSize: 16, fontWeight: '700' },
  signOut: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  signOutText: { color: c.accent, fontSize: 15, fontWeight: '700' },
});
