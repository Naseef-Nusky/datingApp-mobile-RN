import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { AuthStackParamList } from '../navigation/types';
import { normalizeAuthUser } from '../utils/authUser';
import { BrandButton } from '../components/BrandButton';
import { colors } from '../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const { loginWithToken } = useAuth();
  const [form, setForm] = useState({
    email: '',
    password: '',
    firstName: '',
    age: '25',
    gender: 'female',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (key: string, value: string) => setForm((p) => ({ ...p, [key]: value }));

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/api/auth/register', {
        email: form.email.trim(),
        password: form.password,
        firstName: form.firstName.trim(),
        age: Number(form.age),
        gender: form.gender,
      });
      if (data?.token) {
        await loginWithToken(data.token, normalizeAuthUser(data));
      } else {
        navigation.navigate('Login');
      }
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.root} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Create account</Text>
        {['firstName', 'email', 'password', 'age'].map((key) => (
          <TextInput
            key={key}
            style={styles.input}
            placeholder={key}
            placeholderTextColor={colors.muted}
            secureTextEntry={key === 'password'}
            autoCapitalize={key === 'email' ? 'none' : 'sentences'}
            keyboardType={key === 'age' ? 'number-pad' : key === 'email' ? 'email-address' : 'default'}
            value={(form as any)[key]}
            onChangeText={(v) => set(key, v)}
          />
        ))}
        <View style={styles.genderRow}>
          {['female', 'male'].map((g) => (
            <Pressable
              key={g}
              style={[styles.genderBtn, form.gender === g && styles.genderActive]}
              onPress={() => set('gender', g)}
            >
              <Text style={[styles.genderText, form.gender === g && styles.genderTextActive]}>
                {g}
              </Text>
            </Pressable>
          ))}
        </View>
        {!!error && <Text style={styles.error}>{error}</Text>}
        <BrandButton title="Register" onPress={submit} busy={busy} />
        <Pressable onPress={() => navigation.navigate('Login')}>
          <Text style={styles.link}>Already have an account? Sign in</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 20, backgroundColor: colors.bg, flexGrow: 1, justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '800', marginBottom: 16, color: colors.text },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    backgroundColor: '#fff',
    color: colors.text,
  },
  genderRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  genderBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  genderActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  genderText: { color: colors.text, fontWeight: '600', textTransform: 'capitalize' },
  genderTextActive: { color: '#fff' },
  error: { color: colors.danger, marginBottom: 8 },
  link: { marginTop: 16, textAlign: 'center', color: colors.brand, fontWeight: '600' },
});
