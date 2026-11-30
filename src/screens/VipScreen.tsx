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
import { AppIcon } from '../components/AppIcon';
import { BrandButton } from '../components/BrandButton';
import { navigateApp } from '../navigation/navigateApp';
import { photoUrl, type Profile } from '../types';
import { colors, radii, spacing } from '../theme';

function formatDate(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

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

  const required = progress?.creditsRequired ?? 160;
  const spent = progress?.creditsSpentLast30Days ?? 0;
  const percent = required > 0 ? Math.min(100, (spent / required) * 100) : 0;
  const vipActive = Boolean(progress?.vipActive);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={colors.brand} />}
    >
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <AppIcon name="diamond" size={22} color="#D97706" />
          <Text style={styles.title}>{vipActive ? 'VIP member' : 'Become VIP'}</Text>
        </View>
        {!!error && <Text style={styles.error}>{error}</Text>}

        {!vipActive ? (
          <>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${percent}%` }]} />
            </View>
            <Text style={styles.meta}>
              {spent} / {required} credits in the last 30 days
            </Text>
            <Text style={styles.hint}>
              Spend {progress?.remainingToVip ?? Math.max(0, required - spent)} more credits
              {progress?.deadlineDate ? ` by ${formatDate(progress.deadlineDate)}` : ''} to unlock VIP.
            </Text>
          </>
        ) : (
          <Text style={styles.hint}>You have VIP status. Enjoy featured profiles and perks.</Text>
        )}

        <BrandButton
          title="Browse Discover"
          icon="heart"
          style={{ marginTop: 14 }}
          onPress={() => navigateApp(navigation, 'Discover')}
        />
        <BrandButton
          title="Buy credits"
          icon="money"
          variant="secondary"
          style={{ marginTop: 10 }}
          onPress={() => navigateApp(navigation, 'Credits')}
        />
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
  content: { padding: spacing.screen, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  heroCard: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 18,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  barTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.bgMuted,
    overflow: 'hidden',
    marginBottom: 8,
  },
  barFill: { height: '100%', backgroundColor: '#D97706' },
  meta: { color: colors.muted, fontSize: 13 },
  hint: { color: colors.text, fontSize: 13, marginTop: 8, lineHeight: 18 },
  section: { fontWeight: '800', color: colors.text, marginBottom: 10, fontSize: 16 },
  tile: { width: 110, marginRight: 10 },
  tileImg: {
    width: 110,
    height: 140,
    borderRadius: 12,
    backgroundColor: colors.brandSoft,
  },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  tileName: { marginTop: 6, fontWeight: '600', color: colors.text },
  error: { color: colors.danger, marginBottom: 8 },
});
