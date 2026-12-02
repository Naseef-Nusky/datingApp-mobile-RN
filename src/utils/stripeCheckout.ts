import * as WebBrowser from 'expo-web-browser';
import {
  clearPendingStripeCheckout,
  confirmStripePayment,
  getPendingStripeCheckout,
  isPaymentNotCompletedError,
  isStripePaymentAlreadyHandled,
  markStripePaymentHandled,
  setPendingStripeCheckout,
  stripeSuccessMessage,
  unmarkStripePaymentHandled,
  type StripeCheckoutKind,
} from './stripePayment';

WebBrowser.maybeCompleteAuthSession();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type ConfirmResult =
  | { ok: true; data: any; message: string }
  | { ok: false; cancelled?: boolean; message?: string };

/**
 * Try to confirm a Stripe session once. Returns null when payment is not completed yet
 * (caller should keep polling).
 */
export async function tryConfirmStripePayment(
  sessionId: string,
  kind: StripeCheckoutKind,
  { silentIfNotPaid = true }: { silentIfNotPaid?: boolean } = {}
): Promise<ConfirmResult | null> {
  if (await isStripePaymentAlreadyHandled(kind, sessionId)) {
    await clearPendingStripeCheckout();
    return { ok: true, data: { message: 'Already applied' }, message: stripeSuccessMessage(kind) };
  }

  await markStripePaymentHandled(kind, sessionId);
  try {
    const res = await confirmStripePayment(sessionId, kind);
    await clearPendingStripeCheckout();
    return {
      ok: true,
      data: res.data,
      message: stripeSuccessMessage(kind, res.data),
    };
  } catch (err: any) {
    await unmarkStripePaymentHandled(kind, sessionId);
    if (silentIfNotPaid && isPaymentNotCompletedError(err)) {
      return null;
    }
    return {
      ok: false,
      message:
        err?.response?.data?.message ||
        'Could not confirm payment. Credits may still be applied shortly.',
    };
  }
}

/** Poll confirm until paid or timed out. */
export async function pollConfirmStripePayment(
  sessionId: string,
  kind: StripeCheckoutKind,
  {
    intervalMs = 2000,
    timeoutMs = 90_000,
    shouldStop,
  }: {
    intervalMs?: number;
    timeoutMs?: number;
    shouldStop?: () => boolean;
  } = {}
): Promise<ConfirmResult | null> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (shouldStop?.()) return null;
    const result = await tryConfirmStripePayment(sessionId, kind, { silentIfNotPaid: true });
    if (result) return result;
    await sleep(intervalMs);
  }
  return tryConfirmStripePayment(sessionId, kind, { silentIfNotPaid: false });
}

/**
 * Open Stripe Checkout in the in-app browser and confirm like Capacitor:
 * save pending session, poll while browser is open, auto-dismiss on success.
 */
export async function openStripeCheckout(
  checkoutUrl: string,
  { sessionId, kind }: { sessionId?: string; kind: StripeCheckoutKind }
): Promise<ConfirmResult> {
  if (!checkoutUrl) {
    return { ok: false, message: 'Could not start checkout.' };
  }

  if (sessionId) {
    await setPendingStripeCheckout({ sessionId, kind });
  }

  let browserClosed = false;
  const browserPromise = WebBrowser.openBrowserAsync(checkoutUrl, {
    dismissButtonStyle: 'close',
    enableBarCollapsing: true,
    showInRecents: true,
  }).finally(() => {
    browserClosed = true;
  });

  if (!sessionId) {
    await browserPromise;
    return { ok: false, cancelled: true, message: 'Checkout closed.' };
  }

  const pollWhileOpen = (async () => {
    while (!browserClosed) {
      const result = await tryConfirmStripePayment(sessionId, kind, { silentIfNotPaid: true });
      if (result?.ok) {
        try {
          await WebBrowser.dismissBrowser();
        } catch {
          /* already closed */
        }
        return result;
      }
      if (result && !result.ok && !result.cancelled) {
        return result;
      }
      await sleep(2000);
    }
    return null;
  })();

  const whileOpen = await Promise.race([
    pollWhileOpen,
    browserPromise.then(() => null as ConfirmResult | null),
  ]);

  if (whileOpen?.ok) return whileOpen;
  if (whileOpen && !whileOpen.ok && !whileOpen.cancelled) return whileOpen;

  // Browser closed by user — confirm may still succeed if they paid.
  await sleep(400);
  const afterClose = await tryConfirmStripePayment(sessionId, kind, { silentIfNotPaid: true });
  if (afterClose) return afterClose;

  const late = await pollConfirmStripePayment(sessionId, kind, {
    timeoutMs: 12_000,
    intervalMs: 2000,
  });
  if (late) return late;

  const pending = await getPendingStripeCheckout();
  if (pending) {
    return { ok: false, cancelled: true, message: 'Checkout closed before payment was confirmed.' };
  }
  return {
    ok: false,
    message: 'Payment not completed yet. If you paid, pull to refresh shortly.',
  };
}
