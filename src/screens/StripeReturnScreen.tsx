import { useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme';

export function StripeReturnScreen() {
  const navigation = useNavigation<any>();
  const { user, refreshMe } = useAuth();

  useEffect(() => {
    if (user) {
      refreshMe().catch(() => {});
    }
  }, [user, refreshMe]);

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
      <Text style={styles.body}>
        If you completed a Stripe purchase, credits or VIP should update shortly. Pull to refresh on
        Account / VIP.
      </Text>
      <Pressable style={styles.button} onPress={continueNext}>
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
