import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import * as Linking from 'expo-linking';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../navigation/types';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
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
  const layout = useResponsiveLayout();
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
      <View
        style={[
          styles.card,
          {
            width: '100%',
            maxWidth: 560,
            alignSelf: 'center',
            paddingHorizontal: layout.pad,
          },
        ]}
      >
        <Text
          style={[
            styles.title,
            { fontSize: layout.font.title, lineHeight: layout.line.title },
          ]}
        >
          Check your email
        </Text>
        <Text style={[styles.body, { fontSize: layout.font.md, lineHeight: layout.line.md }]}>
          {email
            ? `We sent a login link to ${email}. Open it on this device to continue.`
            : 'We sent a login link. Open it on this device to continue.'}
        </Text>

        {loginUrl ? (
          <Pressable
            style={[styles.button, { paddingVertical: layout.isTablet ? 15 : 13 }]}
            onPress={openLoginLink}
            disabled={opening}
          >
            {opening ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={[styles.buttonText, { fontSize: layout.font.md }]}>Open login link</Text>
            )}
          </Pressable>
        ) : null}

        <Pressable
          style={[
            styles.button,
            styles.secondary,
            loginUrl ? styles.secondarySpaced : null,
            { paddingVertical: layout.isTablet ? 15 : 13 },
          ]}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={[styles.secondaryText, { fontSize: layout.font.md }]}>Back to login</Text>
        </Pressable>

        <Pressable style={styles.linkBtn} onPress={() => navigation.navigate('SignupEmail')}>
          <Text style={[styles.link, { fontSize: layout.font.md }]}>Use a different email</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center' },
  card: { width: '100%' },
  title: { fontWeight: '800', color: colors.text, marginBottom: 10 },
  body: { color: colors.muted, marginBottom: 20 },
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
