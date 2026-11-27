import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { AiBadge } from '../components/AiBadge';
import { isAiCompanion, photoUrl, type Profile } from '../types';
import { colors } from '../theme';
import type { RootStackParamList } from '../navigation/types';

export function DiscoverScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/api/profiles', { params: { page: 1, limit: 40 } });
      setProfiles(data?.profiles || []);
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Failed to load profiles');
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
    <View style={styles.root}>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <FlatList
        data={profiles}
        keyExtractor={(item) => String(item.userId || item.id)}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
        ListEmptyComponent={<Text style={styles.empty}>No profiles found.</Text>}
        renderItem={({ item }) => {
          const img = photoUrl(item);
          const ai = isAiCompanion(item);
          return (
            <Pressable
              style={styles.card}
              onPress={() => {
                const id = item.userId || item.id;
                if (!id) return;
                navigation.navigate('Profile', { userId: String(id) });
              }}
            >
              {img ? (
                <Image source={{ uri: img }} style={styles.photo} contentFit="cover" />
              ) : (
                <View style={[styles.photo, styles.photoFallback]}>
                  <Text style={styles.initial}>{(item.firstName || '?')[0]}</Text>
                </View>
              )}
              <View style={styles.meta}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.firstName}
                  {item.age ? `, ${item.age}` : ''}
                </Text>
                <View style={styles.metaRow}>
                  {ai && <AiBadge compact />}
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: item.isOnline ? colors.online : colors.offline },
                    ]}
                  />
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  list: { padding: 12, paddingBottom: 24 },
  row: { gap: 10 },
  card: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  photo: { width: '100%', height: 160, backgroundColor: colors.brandSoft },
  photoFallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 28, fontWeight: '700', color: colors.brand },
  meta: {
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  name: { flex: 1, fontWeight: '700', color: colors.text, fontSize: 14 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 40 },
  error: { color: colors.danger, padding: 12, fontSize: 13 },
});
