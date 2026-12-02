import { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme';
import {
  clearPendingStripeCheckout,
  getPendingStripeCheckout,
  type StripeCheckoutKind,
} from '../utils/stripePayment';
import { tryConfirmStripePayment } from '../utils/stripeCheckout';

type Params = {
  upgrade?: string;
  refill?: string;
  session_id?: string;
  sessionId?: string;
};

export function StripeReturnScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const params = (route.params || {}) as Params;
  const { user, refreshMe } = useAuth();
  const [status, setStatus] = useState<'working' | 'done' | 'error'>('working');
  const [message, setMessage] = useState('Confirming your payment…');
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    (async () => {
      try {
        const sessionId = params.session_id || params.sessionId;
        let kind: StripeCheckoutKind | null = null;
        if (params.upgrade === 'success') kind = 'upgrade';
        if (params.refill === 'success') kind = 'refill';

        if (!sessionId || !kind) {
          const pending = await getPendingStripeCheckout();
          if (pending) {
            const result = await tryConfirmStripePayment(pending.sessionId, pending.kind, {
              silentIfNotPaid: false,
            });
            await refreshMe();
            if (result?.ok) {
              setStatus('done');
              setMessage(result.message);
              Alert.alert('Payment', result.message);
              return;
            }
            setStatus('error');
            setMessage(result?.message || 'Could not confirm payment yet. Pull to refresh on Account.');
            return;
          }
          await refreshMe();
          setStatus('done');
          setMessage('If you completed a purchase, credits should update shortly.');
          return;
        }

        const result = await tryConfirmStripePayment(sessionId, kind, { silentIfNotPaid: false });
        await refreshMe();
        if (result?.ok) {
          await clearPendingStripeCheckout();
          setStatus('done');
          setMessage(result.message);
          Alert.alert('Payment', result.message);
          return;
        }
        setStatus('error');
        setMessage(result?.message || 'Could not confirm payment yet. Pull to refresh on Account.');
      } catch {
        setStatus('error');
        setMessage('Could not confirm payment. Try Account pull-to-refresh.');
      }
    })();
  }, [params.upgrade, params.refill, params.session_id, params.sessionId, refreshMe]);

  const continueNext = () => {
    if (user) {
      navigation.reset({
        index: 0,
        routes: [{ name: 'MainTabs' }],
      });
      return;
    }
    navigation.reset({
      index: 0,
      routes: [{ name: 'Welcome' }],
    });
  };

  return (
    <View style={styles.root}>
      <Text style={styles.title}>Payment return</Text>
      {status === 'working' ? (
        <ActivityIndicator color={colors.brand} style={{ marginBottom: 16 }} />
      ) : null}
      <Text style={styles.body}>{message}</Text>
      <Pressable style={styles.button} onPress={continueNext} disabled={status === 'working'}>
        <Text style={styles.buttonText}>Continue</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: 20, justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 10 },
  body: { color: colors.muted, lineHeight: 22, marginBottom: 18 },
  button: {
    backgroundColor: colors.brand,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontWeight: '700' },
});
