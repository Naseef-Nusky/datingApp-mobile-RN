import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useAuth } from '../context/AuthContext';
import {
  authenticateWithApple,
  isAppleCancel,
  isAppleSignInAvailable,
} from '../utils/appleSignIn';
import { normalizeAuthUser } from '../utils/authUser';

type Props = {
  onError?: (message: string) => void;
  onBusyChange?: (busy: boolean) => void;
  disabled?: boolean;
  style?: object;
};

/** Native "Sign in with Apple" button (iOS only, when available). Same flow as Cap: POST /api/auth/apple → loginWithToken. */
export function AppleSignInButton({ onError, onBusyChange, disabled, style }: Props) {
  const { loginWithToken } = useAuth();
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    isAppleSignInAvailable().then((ok) => {
      if (alive) setAvailable(ok);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!available) return null;

  const onPress = async () => {
    if (busy || disabled) return;
    onError?.('');
    setBusy(true);
    onBusyChange?.(true);
    try {
      const data = await authenticateWithApple();
      if (!data?.token) {
        onError?.('Apple sign-in failed');
        return;
      }
      // normalizeAuthUser carries needsProfileCompletion → registrationComplete=false
      await loginWithToken(data.token, normalizeAuthUser(data));
    } catch (e: any) {
      if (isAppleCancel(e)) return;
      onError?.(
        e?.response?.data?.message ||
          e?.message ||
          'Apple sign-in failed. Enable Sign In with Apple for the app and try again.'
      );
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  };

  return (
    <View style={[styles.wrap, style, (busy || disabled) && { opacity: 0.6 }]}>
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
        buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={12}
        style={styles.button}
        onPress={onPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 10 },
  button: { width: '100%', height: 48 },
});
