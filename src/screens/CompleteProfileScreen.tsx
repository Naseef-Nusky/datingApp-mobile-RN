import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { BrandButton } from '../components/BrandButton';
import { colors } from '../theme';

export function CompleteProfileScreen() {
  const { refreshMe, logout } = useAuth();
  const navigation = useNavigation<any>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    firstName: '',
    age: '25',
    gender: 'female',
    bio: '',
  });

  useEffect(() => {
    api
      .get('/api/profiles/me')
      .then((res) => {
        const p = res.data;
        if (p) {
          setForm({
            firstName: p.firstName || '',
            age: String(p.age || 25),
            gender: p.gender || 'female',
            bio: p.bio || '',
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setBusy(true);
    try {
      await api.put('/api/profiles/me', {
        firstName: form.firstName.trim(),
        age: Number(form.age),
        gender: form.gender,
        bio: form.bio.trim(),
      });
      await api.put('/api/auth/me/registration-complete');
      await refreshMe();
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Could not save profile');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.root} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Complete your profile</Text>
      <Text style={styles.sub}>Tell people a bit about you to continue.</Text>
      <TextInput
        style={styles.input}
        placeholder="First name"
        placeholderTextColor={colors.muted}
        value={form.firstName}
        onChangeText={(v) => setForm((p) => ({ ...p, firstName: v }))}
      />
      <TextInput
        style={styles.input}
        placeholder="Age"
        keyboardType="number-pad"
        placeholderTextColor={colors.muted}
        value={form.age}
        onChangeText={(v) => setForm((p) => ({ ...p, age: v }))}
      />
      <View style={styles.genderRow}>
        {['female', 'male'].map((g) => (
          <Pressable
            key={g}
            style={[styles.genderBtn, form.gender === g && styles.genderActive]}
            onPress={() => setForm((p) => ({ ...p, gender: g }))}
          >
            <Text style={[styles.genderText, form.gender === g && { color: '#fff' }]}>{g}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
        placeholder="Bio"
        multiline
        placeholderTextColor={colors.muted}
        value={form.bio}
        onChangeText={(v) => setForm((p) => ({ ...p, bio: v }))}
      />
      <BrandButton title="Continue" onPress={save} busy={busy} style={{ marginTop: 8 }} />
      <Pressable style={styles.linkBtn} onPress={() => navigation.navigate('Help')}>
        <Text style={styles.link}>Help & policies</Text>
      </Pressable>
      <Pressable style={styles.linkBtn} onPress={logout}>
        <Text style={styles.linkMuted}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 20, backgroundColor: colors.bg, flexGrow: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  sub: { color: colors.muted, marginBottom: 16, marginTop: 6 },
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
  genderText: { fontWeight: '600', color: colors.text, textTransform: 'capitalize' },
  linkBtn: { marginTop: 16, alignItems: 'center' },
  link: { color: colors.brand, fontWeight: '600' },
  linkMuted: { color: colors.muted, fontWeight: '600' },
});
