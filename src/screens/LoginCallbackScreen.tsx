import { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Linking from 'expo-linking';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { AuthStackParamList } from '../navigation/types';
import { normalizeAuthUser } from '../utils/authUser';
import { colors } from '../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'LoginCallback'>;

async function resolveToken(paramToken?: string) {
  if (paramToken?.trim()) return paramToken.trim();
  const url = await Linking.getInitialURL();
  if (!url) return '';
  const parsed = Linking.parse(url);
  const q = parsed.queryParams || {};
  const t = q.token;
  return typeof t === 'string' ? t.trim() : Array.isArray(t) ? String(t[0] || '').trim() : '';
}

export function LoginCallbackScreen({ route, navigation }: Props) {
  const { loginWithToken } = useAuth();
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await resolveToken(route.params?.token);
        if (!token) {
          if (!cancelled) setError('Invalid login link');
          return;
        }
        const { data } = await api.post('/api/auth/verify-login-link', { token });
        if (!data?.token) throw new Error('No session token');
        const user = normalizeAuthUser(data);
        await loginWithToken(data.token, user);
      } catch (e: any) {
        if (!cancelled) setError(e?.response?.data?.message || e?.message || 'Link expired');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [route.params?.token, loginWithToken]);

  if (error) {
    return (
      <View style={styles.root}>
        <Text style={styles.title}>Invalid link</Text>
        <Text style={styles.body}>{error}</Text>
        <Pressable style={styles.button} onPress={() => navigation.navigate('SignupEmail')}>
          <Text style={styles.buttonText}>Get a new link</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ActivityIndicator color={colors.brand} />
      <Text style={styles.body}>Logging you in…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 20 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 8 },
  body: { color: colors.muted, textAlign: 'center', marginTop: 12 },
  button: {
    marginTop: 16,
    backgroundColor: colors.brand,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  buttonText: { color: '#fff', fontWeight: '700' },
});
