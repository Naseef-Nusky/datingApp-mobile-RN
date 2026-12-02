import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../api/client';

const PENDING_KEY = 'pendingStripeCheckout';
const HANDLED_PREFIX = 'stripe-payment-handled';

export type StripeCheckoutKind = 'upgrade' | 'refill';

export type PendingStripeCheckout = {
  sessionId: string;
  kind: StripeCheckoutKind;
  at: number;
};

export async function setPendingStripeCheckout({
  sessionId,
  kind,
}: {
  sessionId: string;
  kind: StripeCheckoutKind;
}) {
  if (!sessionId || !kind) return;
  await AsyncStorage.setItem(
    PENDING_KEY,
    JSON.stringify({ sessionId, kind, at: Date.now() } satisfies PendingStripeCheckout)
  );
}

export async function clearPendingStripeCheckout() {
  await AsyncStorage.removeItem(PENDING_KEY);
}

export async function getPendingStripeCheckout(): Promise<PendingStripeCheckout | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingStripeCheckout;
    if (!parsed?.sessionId || !parsed?.kind) return null;
    if (Date.now() - (parsed.at || 0) > 30 * 60 * 1000) {
      await clearPendingStripeCheckout();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function isStripePaymentAlreadyHandled(kind: StripeCheckoutKind, sessionId: string) {
  return Boolean(await AsyncStorage.getItem(`${HANDLED_PREFIX}-${kind}-${sessionId}`));
}

export async function markStripePaymentHandled(kind: StripeCheckoutKind, sessionId: string) {
  await AsyncStorage.setItem(`${HANDLED_PREFIX}-${kind}-${sessionId}`, '1');
}

export async function unmarkStripePaymentHandled(kind: StripeCheckoutKind, sessionId: string) {
  await AsyncStorage.removeItem(`${HANDLED_PREFIX}-${kind}-${sessionId}`);
}

export function isPaymentNotCompletedError(err: any) {
  const msg = String(err?.response?.data?.message || err?.message || '').toLowerCase();
  return err?.response?.status === 400 && (msg.includes('not completed') || msg.includes('payment not'));
}

/** Confirm a Stripe checkout session with the backend (idempotent if already paid). */
export async function confirmStripePayment(sessionId: string, kind: StripeCheckoutKind) {
  const confirmPath =
    kind === 'upgrade' ? '/api/credits/confirm-payment' : '/api/credits/confirm-refill-payment';
  const res = await api.post(confirmPath, { session_id: sessionId });
  return res;
}

export function stripeSuccessMessage(kind: StripeCheckoutKind, data?: any) {
  if (kind === 'upgrade') {
    return 'Payment successful! Your subscription is active.';
  }
  const added = data?.creditsAdded;
  return added ? `Credits added: ${added}` : 'Credits added successfully.';
}
