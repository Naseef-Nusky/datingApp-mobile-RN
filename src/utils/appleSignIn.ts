import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { api } from '../api/client';

export type AppleCredentialResult = {
  identityToken: string;
  givenName: string;
  familyName: string;
};

export type AppleAuthResponse = {
  token?: string;
  needsProfileCompletion?: boolean;
  registrationComplete?: boolean;
  user?: any;
  profile?: any;
};

/** True on iOS devices where Sign in with Apple is available. */
export async function isAppleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

/** Native Apple sheet → identity token + name (name only returned on first authorization). */
export async function signInWithApple(): Promise<AppleCredentialResult> {
  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
  });
  if (!credential.identityToken) throw new Error('No identity token from Apple');
  return {
    identityToken: credential.identityToken,
    givenName: credential.fullName?.givenName || '',
    familyName: credential.fullName?.familyName || '',
  };
}

/** Full flow: Apple sheet, then POST /api/auth/apple. Throws on failure; `code === 'ERR_REQUEST_CANCELED'` when user cancels. */
export async function authenticateWithApple(): Promise<AppleAuthResponse> {
  const { identityToken, givenName, familyName } = await signInWithApple();
  const { data } = await api.post('/api/auth/apple', { identityToken, givenName, familyName });
  return data as AppleAuthResponse;
}

export function isAppleCancel(e: any) {
  return e?.code === 'ERR_REQUEST_CANCELED';
}
