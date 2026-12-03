import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { AppleSignInButton } from '../components/AppleSignInButton';
import { api } from '../api/client';
import { API_BASE_URL, toMobileApiPath } from '../config';
import type { AuthStackParamList } from '../navigation/types';
import { Logo } from '../components/Logo';
import { BrandButton } from '../components/BrandButton';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { colors } from '../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { login } = useAuth();
  const { t } = useLanguage();
  const layout = useResponsiveLayout();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotBusy, setForgotBusy] = useState(false);

  const onSubmit = async () => {
    setError('');
    setBusy(true);
    const result = await login(email.trim(), password);
    setBusy(false);
    if (!result.ok) setError(result.message || t('auth.loginFailed', 'Login failed'));
  };

  const google = async () => {
    // Browser returns via deep link → GoogleCallback (token / email). Do not navigate with empty params.
    const url = `${API_BASE_URL}${toMobileApiPath('/api/auth/google')}?platform=mobile`;
    await WebBrowser.openBrowserAsync(url);
  };

  const forgotPassword = async () => {
    const emailTrimmed = email.trim();
    if (!emailTrimmed) {
      setError(t('auth.enterEmail', 'Enter your email to reset your password.'));
      return;
    }
    setError('');
    setForgotBusy(true);
    try {
      await api.post('/api/auth/password-reset', { email: emailTrimmed });
      Alert.alert(
        t('auth.resetSentTitle', 'Check your email'),
        t(
          'auth.resetSentBody',
          'If an account exists for that email, we sent a password reset link.'
        )
      );
      setForgotMode(false);
    } catch (e: any) {
      setError(e?.response?.data?.message || t('auth.resetFailed', 'Could not send reset email'));
    } finally {
      setForgotBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingHorizontal: layout.pad }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.card, { maxWidth: Math.min(layout.maxWidth, 440), width: '100%', alignSelf: 'center' }]}>
        <Logo height={layout.isCompact ? 40 : 44} style={styles.logo} />
        <Text style={[styles.brand, { fontSize: layout.font.title }]}>
          {forgotMode
            ? t('auth.forgotPassword', 'Forgot password')
            : t('pages.login.title', 'Sign in')}
        </Text>
        <Text style={styles.sub}>
          {forgotMode
            ? t('auth.forgotPasswordHint', 'Enter your email and we’ll send a reset link.')
            : t('pages.login.subtitle', 'Password login for Vantage Dating')}
        </Text>

        <TextInput
          style={styles.input}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder={t('pages.login.email', 'Email')}
          placeholderTextColor={colors.muted}
          value={email}
          onChangeText={setEmail}
        />
        {!forgotMode ? (
          <TextInput
            style={styles.input}
            secureTextEntry
            placeholder={t('pages.login.password', 'Password')}
            placeholderTextColor={colors.muted}
            value={password}
            onChangeText={setPassword}
          />
        ) : null}

        {!!error && <Text style={styles.error}>{error}</Text>}

        {forgotMode ? (
          <>
            <BrandButton
              title={t('auth.sendResetLink', 'Send reset link')}
              onPress={forgotPassword}
              busy={forgotBusy}
            />
            <Pressable onPress={() => { setForgotMode(false); setError(''); }}>
              <Text style={styles.link}>{t('common.back', 'Back')}</Text>
            </Pressable>
          </>
        ) : (
          <>
            <BrandButton title={t('pages.login.submit', 'Sign in')} onPress={onSubmit} busy={busy} />

            <Pressable onPress={() => { setForgotMode(true); setError(''); }}>
              <Text style={styles.link}>{t('auth.forgotPassword', 'Forgot password?')}</Text>
            </Pressable>

            <BrandButton
              title={t('pages.login.signInWithGoogle', 'Continue with Google')}
              variant="secondary"
              style={styles.secondary}
              onPress={google}
            />
            <AppleSignInButton onError={setError} />

            <Pressable onPress={() => navigation.navigate('SignupEmail')}>
              <Text style={styles.link}>{t('landing.signInWithoutPassword', 'Email login link')}</Text>
            </Pressable>
            <Pressable onPress={() => navigation.navigate('Register')}>
              <Text style={styles.link}>{t('auth.createAccount', 'Create account')}</Text>
            </Pressable>
            <Pressable onPress={() => navigation.navigate('Welcome')}>
              <Text style={styles.linkMuted}>{t('common.back', 'Back')}</Text>
            </Pressable>
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center' },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  logo: { marginBottom: 12 },
  brand: { fontWeight: '800', color: colors.text, textAlign: 'center' },
  sub: { marginTop: 6, marginBottom: 20, color: colors.muted, fontSize: 13, textAlign: 'center' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 10,
    fontSize: 15,
    color: colors.text,
    backgroundColor: '#fff',
  },
  error: { color: colors.danger, marginBottom: 10, fontSize: 13 },
  secondary: { marginTop: 10 },
  link: { marginTop: 14, textAlign: 'center', color: colors.brand, fontWeight: '600' },
  linkMuted: { marginTop: 10, textAlign: 'center', color: colors.muted },
});
