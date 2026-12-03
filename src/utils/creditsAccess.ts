import { Alert } from 'react-native';
import { api } from '../api/client';

/** Minimal navigation shape — every stack/tab navigator can navigate to Credits. */
type CreditsNav = { navigate: (...args: any[]) => void };

export function isCreditsError(e: any): boolean {
  const data = e?.response?.data;
  const code = String(data?.code || '').toUpperCase();
  if (code === 'INSUFFICIENT_CREDITS' || code === 'SUBSCRIPTION_REQUIRED') return true;
  const msg = String(data?.message || '').toLowerCase();
  return msg.includes('insufficient credits') || msg.includes('insufficient');
}

/**
 * If the error is a credits / subscription problem, offer to open Credits and return true.
 * Mirrors Cap useInsufficientCreditsHandler.handleInsufficientCreditsError.
 */
export function handleCreditsError(navigation: CreditsNav, e: any, title = 'Credits'): boolean {
  if (!isCreditsError(e)) return false;
  const msg = e?.response?.data?.message || 'Not enough credits to continue.';
  Alert.alert(title, msg, [
    { text: 'Get credits', onPress: () => navigation.navigate('Credits') },
    { text: 'Cancel', style: 'cancel' },
  ]);
  return true;
}

/**
 * Cap useServiceAccess.ensureServiceAccess — GET an access endpoint (e.g. /api/credits/mingle-access)
 * and resolve to `true` only when `allowed`. Sends the user to Credits otherwise.
 */
export async function ensureServiceAccess(
  navigation: CreditsNav,
  url: string,
  params?: Record<string, unknown>
): Promise<boolean> {
  try {
    const { data } = await api.get(url, { params });
    if (data?.allowed === true) return true;
    const msg = data?.message || 'This action is not available right now.';
    const code = String(data?.code || '').toUpperCase();
    if (code === 'INSUFFICIENT_CREDITS' || code === 'SUBSCRIPTION_REQUIRED' || /upgrade|insufficient/i.test(msg)) {
      Alert.alert('Credits', msg, [
        { text: 'Get credits', onPress: () => navigation.navigate('Credits') },
        { text: 'Cancel', style: 'cancel' },
      ]);
    } else {
      Alert.alert('Not available', msg);
    }
    return false;
  } catch (e: any) {
    if (handleCreditsError(navigation, e)) return false;
    Alert.alert('Not available', e?.response?.data?.message || 'This action is not available right now.');
    return false;
  }
}

/**
 * Cap useServiceAccess.ensureCanOpenChat
 * Pass receiverId so AI companion chats get the subscription waiver on the backend.
 */
export function ensureCanOpenChat(
  navigation: CreditsNav,
  options?: { receiverId?: string; skipForAi?: boolean }
) {
  if (options?.skipForAi) return Promise.resolve(true);
  const params = options?.receiverId ? { receiverId: options.receiverId } : undefined;
  return ensureServiceAccess(navigation, '/api/credits/chat-access', params);
}

/** Cap useServiceAccess.ensureCanSendEmailAccess */
export function ensureCanSendEmailAccess(navigation: CreditsNav) {
  return ensureServiceAccess(navigation, '/api/credits/email-access');
}

/** Cap useServiceAccess.ensureCanMakeCall */
export function ensureCanMakeCall(navigation: CreditsNav, callType: 'video' | 'voice') {
  return ensureServiceAccess(navigation, '/api/credits/call-access', { callType });
}
