import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { api } from '../api/client';
import { AiBadge } from '../components/AiBadge';
import { AppIcon } from '../components/AppIcon';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { isAiCompanion, photoUrl, type Profile } from '../types';
import { colors } from '../theme';
import type { MainTabParamList, RootStackParamList } from '../navigation/types';

export function DiscoverScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<MainTabParamList, 'Discover'>>();
  const layout = useResponsiveLayout();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mingleBanner, setMingleBanner] = useState(false);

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

  useEffect(() => {
    if (!route.params?.openMingle) return;
    setMingleBanner(true);
    Alert.alert(
      "Let's mingle",
      'Pick someone below and open their profile to say hi — same flow as the dating site.',
      [{ text: 'OK' }]
    );
    navigation.setParams({ openMingle: undefined } as never);
  }, [route.params?.openMingle, navigation]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  const cols = layout.columns;

  return (
    <View style={styles.root}>
      {mingleBanner ? (
        <Pressable style={[styles.mingleBanner, { paddingHorizontal: layout.pad }]} onPress={() => setMingleBanner(false)}>
          <AppIcon name="heart" size={14} color={colors.brand} />
          <Text style={[styles.mingleText, { fontSize: layout.font.sm }]}>
            Mingle mode — tap a profile to start chatting
          </Text>
        </Pressable>
      ) : null}
      {!!error && <Text style={[styles.error, { paddingHorizontal: layout.pad }]}>{error}</Text>}
      <FlatList
        key={`cols-${cols}`}
        data={profiles}
        keyExtractor={(item) => String(item.userId || item.id)}
        numColumns={cols}
        columnWrapperStyle={cols > 1 ? { gap: layout.gap } : undefined}
        contentContainerStyle={{
          paddingHorizontal: layout.pad,
          paddingTop: layout.space(10),
          paddingBottom: layout.tabBarHeight + 16,
          maxWidth: layout.isTablet ? layout.maxWidth + layout.pad * 2 : undefined,
          alignSelf: layout.isTablet ? 'center' : undefined,
          width: layout.isTablet ? '100%' : undefined,
        }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={colors.brand} />}
        ListEmptyComponent={<Text style={styles.empty}>No profiles found.</Text>}
        renderItem={({ item }) => {
          const img = photoUrl(item);
          const ai = isAiCompanion(item);
          return (
            <Pressable
              style={[styles.card, { flex: 1 / cols, marginBottom: layout.gap }]}
              onPress={() => {
                const id = item.userId || item.id;
                if (!id) return;
                navigation.navigate('Profile', { userId: String(id) });
              }}
            >
              {img ? (
                <Image
                  source={{ uri: img }}
                  style={[styles.photo, { height: layout.cardPhotoH }]}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.photo, styles.photoFallback, { height: layout.cardPhotoH }]}>
                  <Text style={[styles.initial, { fontSize: layout.font.xl }]}>
                    {(item.firstName || '?')[0]}
                  </Text>
                </View>
              )}
              <View style={styles.meta}>
                <Text style={[styles.name, { fontSize: layout.font.sm }]} numberOfLines={1}>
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
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    minWidth: 0,
  },
  photo: { width: '100%', backgroundColor: colors.brandSoft },
  photoFallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { fontWeight: '700', color: colors.brand },
  meta: {
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  name: { flex: 1, fontWeight: '700', color: colors.text, minWidth: 0 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 40 },
  error: { color: colors.danger, paddingVertical: 12, fontSize: 13 },
  mingleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.brandSoft,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  mingleText: { color: colors.brand, fontWeight: '600', flex: 1 },
});
