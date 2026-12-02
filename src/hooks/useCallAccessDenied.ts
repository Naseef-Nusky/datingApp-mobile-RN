import { useEffect } from 'react';
import { Alert } from 'react-native';
import type { NavigationProp } from '@react-navigation/native';
import { getAppSocket, joinUserRoom } from '../api/socket';
import { useAuth } from '../context/AuthContext';
import type { AppStackParamList } from '../navigation/types';
import { hasActiveSubscription } from '../utils/subscription';

type Opts = {
  navigation: NavigationProp<AppStackParamList>;
  /** When set, AI_COMPANION_NO_CALL opens chat with this peer */
  peerUserId?: string;
  peerName?: string;
};

/**
 * Mirrors web/Cap useInsufficientCreditsHandler for AI companions:
 * ignore credit alerts on AI_COMPANION_NO_CALL and open chat instead.
 * No sub → subscribe packs; active sub → refill packs (Credits screen routes both).
 */
export function useCallAccessDenied({ navigation, peerUserId, peerName }: Opts) {
  const { user } = useAuth();

  useEffect(() => {
    let cancelled = false;
    let sock: Awaited<ReturnType<typeof getAppSocket>> | null = null;

    const openCredits = () => navigation.navigate('Credits');

    const onError = (payload: any) => {
      const code = payload?.code || payload?.errorCode;
      if (code === 'AI_COMPANION_NO_CALL') {
        const receiverId = String(payload?.receiverId || peerUserId || '');
        if (receiverId) {
          navigation.navigate('Chat', {
            userId: receiverId,
            name: peerName || 'Chat',
            isAiCompanion: true,
          });
        }
        return;
      }
      if (code === 'INSUFFICIENT_CREDITS' || code === 'SUBSCRIPTION_REQUIRED') {
        const subscribed = hasActiveSubscription(user);
        const title = subscribed ? 'Refill credits' : 'Subscribe';
        const body =
          payload?.message ||
          (subscribed
            ? 'Not enough credits. Buy a refill pack to continue.'
            : 'Subscribe to a credit pack to continue.');
        const cta = subscribed ? 'Refill' : 'Subscribe';
        Alert.alert(title, body, [
          { text: cta, onPress: openCredits },
          { text: 'OK', style: 'cancel' },
        ]);
        return;
      }
      if (payload?.message) {
        Alert.alert('Call', payload.message);
      }
    };

    (async () => {
      try {
        sock = await getAppSocket();
        if (cancelled) return;
        if (user?.id) joinUserRoom(String(user.id));
        sock.on('call-request-error', onError);
      } catch {
        /* ignore */
      }
    })();

    return () => {
      cancelled = true;
      sock?.off('call-request-error', onError);
    };
  }, [navigation, peerUserId, peerName, user]);
}
