import { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Linking from 'expo-linking';
import { useAuth } from '../context/AuthContext';
import type { AuthStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'GoogleCallback'>;

function firstString(value: unknown) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return '';
}

export function GoogleCallbackScreen({ route, navigation }: Props) {
  const { loginWithToken, user, loading } = useAuth();
  const applied = useRef(false);
  const [status, setStatus] = useState<'working' | 'email' | 'error' | 'done'>('working');
  const [message, setMessage] = useState('Finishing Google sign-in…');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const fromRoute = route.params || {};
      let token = fromRoute.token || '';
      let email = fromRoute.email || '';
      let error = fromRoute.error || '';
      let loginLinkSent = fromRoute.login_link_sent === '1';

      if (!token && !email && !error) {
        const url = await Linking.getInitialURL();
        if (url) {
          const q = Linking.parse(url).queryParams || {};
          token = firstString(q.token);
          email = firstString(q.email);
          error = firstString(q.error);
          loginLinkSent = firstString(q.login_link_sent) === '1';
        }
      }

      if (cancelled) return;

      if (error) {
        setStatus('error');
        setMessage(decodeURIComponent(error));
        return;
      }

      if (!token && email && loginLinkSent) {
        setStatus('email');
        setMessage(`We emailed a login link to ${email}. Open it on this device to continue.`);
        return;
      }

      if (!token) {
        setStatus('email');
        setMessage(
          'Complete Google sign-in in the browser. If a login link was emailed, open it here; otherwise return to login.'
        );
        return;
      }

      if (applied.current) return;
      applied.current = true;
      try {
        await loginWithToken(token);
        if (!cancelled) setStatus('done');
      } catch (e: any) {
        if (!cancelled) {
          setStatus('error');
          setMessage(e?.message || 'Google sign-in failed');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [route.params, loginWithToken]);

  useEffect(() => {
    if (status === 'done' && !loading && user) {
      // RootNavigator swaps to App stack once user is set
    }
  }, [status, loading, user]);

  if (status === 'working' || (status === 'done' && loading)) {
    return (
      <View style={styles.root}>
        <ActivityIndicator color={colors.brand} />
        <Text style={styles.body}>{message}</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Text style={styles.title}>
        {status === 'error' ? 'Google sign-in' : status === 'done' ? 'Signed in' : 'Check your email'}
      </Text>
      <Text style={styles.body}>{message}</Text>
      {status !== 'done' && (
        <Pressable style={styles.button} onPress={() => navigation.navigate('Login')}>
          <Text style={styles.buttonText}>Back to login</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: 20, justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 10 },
  body: { color: colors.muted, lineHeight: 22, marginBottom: 18, marginTop: 12 },
  button: {
    backgroundColor: colors.brand,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontWeight: '700' },
});
