import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  RefreshControl,
  FlatList,
  Pressable,
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { api } from '../api/client';
import { photoUrl, type Profile } from '../types';
import { colors } from '../theme';

export function VipScreen() {
  const navigation = useNavigation<any>();
  const [progress, setProgress] = useState<any>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [p, f] = await Promise.allSettled([
        api.get('/api/vip/progress'),
        api.get('/api/vip/free-profiles', { params: { limit: 12 } }),
      ]);
      if (p.status === 'fulfilled') setProgress(p.value.data);
      if (f.status === 'fulfilled') {
        setProfiles(f.value.data?.profiles || f.value.data || []);
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to load VIP');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
    >
      <Text style={styles.title}>VIP</Text>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Your progress</Text>
        <Text style={styles.meta}>
          {progress
            ? JSON.stringify(progress, null, 0).slice(0, 280)
            : 'VIP progress unavailable'}
        </Text>
      </View>

      <Text style={styles.section}>Featured profiles</Text>
      <FlatList
        horizontal
        data={profiles}
        keyExtractor={(item, i) => String(item.userId || i)}
        showsHorizontalScrollIndicator={false}
        ListEmptyComponent={<Text style={styles.meta}>No featured profiles</Text>}
        renderItem={({ item }) => {
          const img = photoUrl(item);
          return (
            <Pressable
              style={styles.tile}
              onPress={() => {
                const id = item.userId || item.id;
                if (!id) return;
                navigation.navigate('Profile', { userId: String(id) });
              }}
            >
              {img ? (
                <Image source={{ uri: img }} style={styles.tileImg} contentFit="cover" />
              ) : (
                <View style={[styles.tileImg, styles.fallback]}>
                  <Text>{(item.firstName || '?')[0]}</Text>
                </View>
              )}
              <Text style={styles.tileName} numberOfLines={1}>
                {item.firstName}
              </Text>
            </Pressable>
          );
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: '800', color: colors.text, marginBottom: 12 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 18,
  },
  cardTitle: { fontWeight: '700', marginBottom: 8, color: colors.text },
  meta: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  section: { fontWeight: '700', fontSize: 16, marginBottom: 10, color: colors.text },
  tile: { width: 110, marginRight: 10 },
  tileImg: { width: 110, height: 140, borderRadius: 12, backgroundColor: colors.brandSoft },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  tileName: { marginTop: 6, fontWeight: '600', color: colors.text },
  error: { color: colors.danger, marginBottom: 8 },
});
