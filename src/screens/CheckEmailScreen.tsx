import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import * as Linking from 'expo-linking';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'CheckEmail'>;

function tokenFromLoginUrl(url?: string) {
  if (!url) return '';
  try {
    const parsed = Linking.parse(url);
    const q = parsed.queryParams || {};
    const t = q.token;
    if (typeof t === 'string') return t.trim();
    if (Array.isArray(t)) return String(t[0] || '').trim();
  } catch {
    /* ignore */
  }
  const m = String(url).match(/[?&]token=([^&]+)/i);
  return m ? decodeURIComponent(m[1]) : '';
}

export function CheckEmailScreen({ route, navigation }: Props) {
  const email = route.params?.email;
  const loginUrl = route.params?.loginUrl;
  const [opening, setOpening] = useState(false);

  const openLoginLink = async () => {
    if (!loginUrl) return;
    setOpening(true);
    try {
      const token = tokenFromLoginUrl(loginUrl);
      if (token) {
        navigation.replace('LoginCallback', { token });
        return;
      }
      const can = await Linking.canOpenURL(loginUrl);
      if (can) await Linking.openURL(loginUrl);
      else navigation.replace('LoginCallback', {});
    } finally {
      setOpening(false);
    }
  };

  return (
    <View style={styles.root}>
      <Text style={styles.title}>Check your email</Text>
      <Text style={styles.body}>
        {email
          ? `We sent a login link to ${email}. Open it on this device to continue.`
          : 'We sent a login link. Open it on this device to continue.'}
      </Text>

      {loginUrl ? (
        <Pressable style={styles.button} onPress={openLoginLink} disabled={opening}>
          {opening ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Open login link</Text>
          )}
        </Pressable>
      ) : null}

      <Pressable
        style={[styles.button, styles.secondary, loginUrl ? styles.secondarySpaced : null]}
        onPress={() => navigation.navigate('Login')}
      >
        <Text style={styles.secondaryText}>Back to login</Text>
      </Pressable>

      <Pressable style={styles.linkBtn} onPress={() => navigation.navigate('SignupEmail')}>
        <Text style={styles.link}>Use a different email</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: 20, justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 10 },
  body: { color: colors.muted, lineHeight: 22, marginBottom: 20 },
  button: {
    backgroundColor: colors.brand,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondary: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondarySpaced: { marginTop: 10 },
  buttonText: { color: '#fff', fontWeight: '700' },
  secondaryText: { color: colors.text, fontWeight: '700' },
  linkBtn: { marginTop: 16, alignItems: 'center' },
  link: { color: colors.brand, fontWeight: '600' },
});
