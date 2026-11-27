import { View, Text, Pressable, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'CheckEmail'>;

export function CheckEmailScreen({ route, navigation }: Props) {
  const email = route.params?.email;
  return (
    <View style={styles.root}>
      <Text style={styles.title}>Check your email</Text>
      <Text style={styles.body}>
        {email
          ? `We sent a login link to ${email}. Open it on this device to continue.`
          : 'We sent a login link. Open it on this device to continue.'}
      </Text>
      <Pressable style={styles.button} onPress={() => navigation.navigate('Login')}>
        <Text style={styles.buttonText}>Back to login</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: 20, justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 10 },
  body: { color: colors.muted, lineHeight: 22, marginBottom: 20 },
  button: {
    backgroundColor: colors.brand,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontWeight: '700' },
});
