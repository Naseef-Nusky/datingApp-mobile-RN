import { useState } from 'react';
import {
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { AppleSignInButton } from '../components/AppleSignInButton';
import type { AuthStackParamList } from '../navigation/types';
import { Logo } from '../components/Logo';
import { BrandButton } from '../components/BrandButton';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { colors } from '../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignupEmail'>;

export function SignupEmailScreen({ navigation }: Props) {
  const { t } = useLanguage();
  const layout = useResponsiveLayout();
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
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            width: '100%',
            maxWidth: 560,
            alignSelf: 'center',
            paddingHorizontal: layout.pad,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Logo height={layout.isTablet ? 56 : 44} style={styles.logo} />
        <Text
          style={[
            styles.title,
            { fontSize: layout.font.title, lineHeight: layout.line.title },
          ]}
        >
          {t('auth.createAccountWithEmail', 'Continue with email')}
        </Text>
        <Text style={[styles.sub, { fontSize: layout.font.sm, lineHeight: layout.line.sm }]}>
          We’ll email a login link. No password needed.
        </Text>
        <TextInput
          style={[styles.input, { fontSize: layout.font.md, paddingVertical: layout.isTablet ? 14 : 12 }]}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder={t('pages.signup.yourEmail', 'Email')}
          placeholderTextColor={colors.muted}
          value={email}
          onChangeText={setEmail}
        />
        {!!error && <Text style={[styles.error, { fontSize: layout.font.sm }]}>{error}</Text>}
        <BrandButton title={t('auth.sendLink', 'Send link')} onPress={sendLink} busy={busy} />
        <AppleSignInButton onError={setError} />
        <Text style={[styles.legal, { fontSize: layout.font.sm, lineHeight: layout.line.sm }]}>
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
          <Text style={[styles.link, { fontSize: layout.font.md }]}>Use password instead</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24 },
  logo: { marginBottom: 16, alignSelf: 'center' },
  title: { fontWeight: '800', color: colors.text, textAlign: 'center' },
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
  legal: { color: colors.muted, textAlign: 'center', marginTop: 16 },
  legalLink: { color: colors.brand, fontWeight: '600' },
  link: { color: colors.brand, fontWeight: '600', textAlign: 'center', marginTop: 16 },
});
