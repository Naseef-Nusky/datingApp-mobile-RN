import { useState } from 'react';
import {
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { AppleSignInButton } from '../components/AppleSignInButton';
import type { AuthStackParamList } from '../navigation/types';
import { Logo } from '../components/Logo';
import { BrandButton } from '../components/BrandButton';
import { colors } from '../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignupEmail'>;

export function SignupEmailScreen({ navigation }: Props) {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const sendLink = async () => {
    const trimmed = email.trim();
    if (!trimmed) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/api/auth/send-login-link', {
        email: trimmed,
        linkDelivery: 'ios-native',
      });
      navigation.navigate('CheckEmail', {
        email: trimmed,
        loginUrl: data?.loginUrl || data?._devLoginLink || undefined,
      });
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Could not send link');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Logo height={44} style={styles.logo} />
      <Text style={styles.title}>{t('auth.createAccountWithEmail', 'Continue with email')}</Text>
      <Text style={styles.sub}>We’ll email a login link. No password needed.</Text>
      <TextInput
        style={styles.input}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder={t('pages.signup.yourEmail', 'Email')}
        placeholderTextColor={colors.muted}
        value={email}
        onChangeText={setEmail}
      />
      {!!error && <Text style={styles.error}>{error}</Text>}
      <BrandButton title={t('auth.sendLink', 'Send link')} onPress={sendLink} busy={busy} />
      <AppleSignInButton onError={setError} />
      <Text style={styles.legal}>
        By continuing you agree to our{' '}
        <Text style={styles.legalLink} onPress={() => navigation.navigate('Terms')}>
          Terms
        </Text>
        {' '}and{' '}
        <Text style={styles.legalLink} onPress={() => navigation.navigate('Privacy')}>
          Privacy Policy
        </Text>
        .
      </Text>
      <Pressable onPress={() => navigation.navigate('Login')}>
        <Text style={styles.link}>Use password instead</Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: 20, justifyContent: 'center' },
  logo: { marginBottom: 16 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, textAlign: 'center' },
  sub: { color: colors.muted, marginTop: 6, marginBottom: 18, textAlign: 'center' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#fff',
    marginBottom: 10,
    color: colors.text,
  },
  error: { color: colors.danger, marginBottom: 8 },
  legal: {
    marginTop: 14,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  legalLink: { color: colors.brand, fontWeight: '600', textDecorationLine: 'underline' },
  link: { marginTop: 16, textAlign: 'center', color: colors.brand, fontWeight: '600' },
});
