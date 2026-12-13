import type { SupabaseClient } from '@supabase/supabase-js';
import { useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Palette } from './theme';

type Props = {
  client: SupabaseClient | null;
  colors: Palette;
  mode: 'login' | 'password';
  disabled?: boolean;
};

export function AccountForm({ client, colors, mode, disabled = false }: Props) {
  const login = mode === 'login';
  const styles = createStyles(colors);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<'submit' | 'logout' | null>(null);
  const running = useRef(false);
  const locked = disabled || !client || busy !== null;
  const canSubmit = Boolean(
    !locked && password && (login ? email.trim() : nextPassword && confirmation),
  );

  async function submit() {
    if (!client || !canSubmit || running.current) return;
    setNotice('');
    if (!login && nextPassword !== confirmation) {
      setNotice('Yeni şifreler birbiriyle eşleşmiyor.');
      return;
    }

    running.current = true;
    setBusy('submit');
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
            editable={!locked}
            onChangeText={setEmail}
            value={email}
            style={styles.input}
          />
        </>
      )}
      <Text style={styles.label}>{login ? 'Şifre' : 'Eski şifre'}</Text>
      <TextInput
        accessibilityLabel={login ? 'Şifre' : 'Eski şifre'}
        autoComplete="current-password"
        secureTextEntry
        editable={!locked}
        onChangeText={setPassword}
        value={password}
        style={styles.input}
      />
      {!login && (
        <>
          <Text style={styles.label}>Yeni şifre</Text>
          <TextInput
            accessibilityLabel="Yeni şifre"
            autoComplete="new-password"
            secureTextEntry
            editable={!locked}
            onChangeText={setNextPassword}
            value={nextPassword}
            style={styles.input}
          />
          <Text style={styles.label}>Yeni şifre tekrar</Text>
          <TextInput
            accessibilityLabel="Yeni şifre tekrar"
            autoComplete="new-password"
            secureTextEntry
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
  button: { minHeight: 47, padding: 10, alignItems: 'center', justifyContent: 'center',
    borderRadius: 13, backgroundColor: c.accent, marginTop: 3 },
  disabled: { backgroundColor: c.highlight },
  buttonText: { color: c.onAccent, fontSize: 16, fontWeight: '700' },
  signOut: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  signOutText: { color: c.accent, fontSize: 15, fontWeight: '700' },
});
