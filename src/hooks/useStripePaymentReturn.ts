import { useCallback, useEffect, useRef } from 'react';
import { Alert, AppState, type AppStateStatus } from 'react-native';
import { useAuth } from '../context/AuthContext';
import {
  clearPendingStripeCheckout,
  getPendingStripeCheckout,
  isPaymentNotCompletedError,
  isStripePaymentAlreadyHandled,
  markStripePaymentHandled,
  stripeSuccessMessage,
  unmarkStripePaymentHandled,
  confirmStripePayment,
  type StripeCheckoutKind,
} from '../utils/stripePayment';

/**
 * Cap/web parity: when the app resumes with a pending Stripe checkout, confirm it.
 */
export function useStripePaymentReturn() {
  const { refreshMe } = useAuth();
  const confirmingRef = useRef(false);

  const runConfirm = useCallback(
    async (
      sessionId: string,
      kind: StripeCheckoutKind,
      { silentIfNotPaid = true }: { silentIfNotPaid?: boolean } = {}
    ) => {
      if (confirmingRef.current) return false;
      if (await isStripePaymentAlreadyHandled(kind, sessionId)) return false;

      confirmingRef.current = true;
      await markStripePaymentHandled(kind, sessionId);

      try {
        const res = await confirmStripePayment(sessionId, kind);
        await clearPendingStripeCheckout();
        await refreshMe();
        Alert.alert('Payment', stripeSuccessMessage(kind, res.data));
        return true;
      } catch (err: any) {
        await unmarkStripePaymentHandled(kind, sessionId);
        if (silentIfNotPaid && isPaymentNotCompletedError(err)) {
          return false;
        }
        if (!silentIfNotPaid) {
          Alert.alert(
            'Payment',
            err?.response?.data?.message ||
              'Could not confirm payment. Credits may still be applied shortly.'
          );
        }
        return false;
      } finally {
        confirmingRef.current = false;
      }
    },
    [refreshMe]
  );

  const tryPendingConfirm = useCallback(
    async (opts?: { silentIfNotPaid?: boolean }) => {
      const pending = await getPendingStripeCheckout();
      if (!pending) return;
      await runConfirm(pending.sessionId, pending.kind, {
        silentIfNotPaid: opts?.silentIfNotPaid ?? true,
      });
    },
    [runConfirm]
  );

  useEffect(() => {
    let pollId: ReturnType<typeof setInterval> | null = null;

    const stopPolling = () => {
      if (pollId) {
        clearInterval(pollId);
        pollId = null;
      }
    };

    const startPolling = async () => {
      if (pollId) return;
      const pending = await getPendingStripeCheckout();
      if (!pending) return;
      pollId = setInterval(() => {
        void (async () => {
          const still = await getPendingStripeCheckout();
          if (!still) {
            stopPolling();
            return;
          }
          await tryPendingConfirm({ silentIfNotPaid: true });
        })();
      }, 2000);
    };

    void startPolling();

    let resumeTimer: ReturnType<typeof setTimeout> | null = null;
    const onAppState = (state: AppStateStatus) => {
      if (state !== 'active') return;
      if (resumeTimer) clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        void tryPendingConfirm({ silentIfNotPaid: true });
        void startPolling();
      }, 500);
    };

    const sub = AppState.addEventListener('change', onAppState);
    return () => {
      stopPolling();
      if (resumeTimer) clearTimeout(resumeTimer);
      sub.remove();
    };
  }, [tryPendingConfirm]);
}
