import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  TextInput,
  Pressable,
  Alert,
  RefreshControl,
} from 'react-native';
import { Image } from 'expo-image';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { photoUrl, type Profile } from '../types';
import { colors } from '../theme';

export function MyProfileScreen() {
  const { user, refreshMe } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [{ data: meProfile }, meRes] = await Promise.all([
        api.get('/api/profiles/me'),
        refreshMe(),
      ]);
      setProfile(meProfile);
      setBio(meProfile?.bio || '');
      void meRes;
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [refreshMe]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api.put('/api/profiles/me', { bio });
      setProfile(data || { ...profile!, bio });
      Alert.alert('Saved', 'Profile updated');
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  const img = photoUrl(profile);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
    >
      {img ? (
        <Image source={{ uri: img }} style={styles.photo} contentFit="cover" />
      ) : (
        <View style={[styles.photo, styles.fallback]}>
          <Text style={styles.initial}>{(profile?.firstName || '?')[0]}</Text>
        </View>
      )}
      <Text style={styles.name}>
        {profile?.firstName || 'You'}
        {profile?.age ? `, ${profile.age}` : ''}
      </Text>
      <Text style={styles.meta}>{user?.email}</Text>
      <Text style={styles.meta}>Credits: {user?.credits ?? 0}</Text>

      <Text style={styles.label}>Bio</Text>
      <TextInput
        style={styles.input}
        multiline
        value={bio}
        onChangeText={setBio}
        placeholder="About you"
        placeholderTextColor={colors.muted}
      />
      <Pressable style={styles.button} onPress={save} disabled={saving}>
        <Text style={styles.buttonText}>{saving ? 'Saving…' : 'Save bio'}</Text>
      </Pressable>
      <Text style={styles.hint}>
        Photo upload, wishlist, and cover editing will use the same `/api/profiles/me*` routes as
        Capacitor in the next RN pass.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: 220, borderRadius: 14, backgroundColor: '#DDD' },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 40, fontWeight: '700', color: colors.muted },
  name: { marginTop: 14, fontSize: 24, fontWeight: '800', color: colors.text },
  meta: { color: colors.muted, marginTop: 4 },
  label: { marginTop: 18, marginBottom: 6, fontWeight: '700', color: colors.text },
  input: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#fff',
    color: colors.text,
    textAlignVertical: 'top',
  },
  button: {
    marginTop: 12,
    backgroundColor: colors.brand,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontWeight: '700' },
  hint: { marginTop: 16, color: colors.muted, fontSize: 12, lineHeight: 18 },
});
