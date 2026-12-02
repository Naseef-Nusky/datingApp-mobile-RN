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
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { AppIcon } from '../components/AppIcon';
import { LetsMingleModal } from '../components/LetsMingleModal';
import { SearchFilterModal } from '../components/SearchFilterModal';
import { StoriesCarousel } from '../components/StoriesCarousel';
import { TodayIAmModal, TodayStatusIcon, todayStatusLabel } from '../components/TodayIAmModal';
import {
  EMPTY_BROWSE_FILTERS,
  buildBrowseParams,
  cloneBrowseFilters,
  countActiveFilters,
  type BrowseFilters,
} from '../utils/browseFilters';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { photoUrl, type Profile } from '../types';
import { colors } from '../theme';
import type { MainTabParamList, RootStackParamList } from '../navigation/types';

export function DiscoverScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<MainTabParamList, 'Discover'>>();
  const layout = useResponsiveLayout();
  const { t } = useLanguage();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState<BrowseFilters>(EMPTY_BROWSE_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [showMingle, setShowMingle] = useState(false);
  const [showToday, setShowToday] = useState(false);
  const [todayStatus, setTodayStatus] = useState<string | null>(null);
  const activeFilters = countActiveFilters(filters);

  const load = useCallback(async () => {
    setError('');
    try {
      // Same query contract as Cap Dashboard.fetchProfiles (gender, minAge, maxAge, city, …).
      // Cap uses limit=1000 (no load-more UI).
      const { data } = await api.get('/api/profiles', {
        params: buildBrowseParams(filters, { page: 1, limit: 1000 }),
      });
      const list = Array.isArray(data?.profiles) ? data.profiles : Array.isArray(data) ? data : [];
      setProfiles(list);
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Failed to load profiles');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  useEffect(() => {
    api
      .get('/api/profiles/me')
      .then(({ data }) => setTodayStatus(data?.todayStatus || null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!route.params?.openMingle) return;
    setShowMingle(true);
    navigation.setParams({ openMingle: undefined } as never);
  }, [route.params?.openMingle, navigation]);

  const cols = layout.columns;

  return (
    <View style={styles.root}>
      <View style={[styles.toolbar, { paddingHorizontal: layout.pad }]}>
        <Pressable
          style={[styles.iconBtn, activeFilters > 0 && styles.toolBtnActive]}
          onPress={() => setShowFilters(true)}
          accessibilityLabel={t('dashboard.filters', 'Filters')}
        >
          <AppIcon name="sliders" size={16} color={activeFilters > 0 ? colors.white : colors.brand} />
          {activeFilters > 0 ? (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{activeFilters}</Text>
            </View>
          ) : null}
        </Pressable>
        {activeFilters > 0 ? (
          <Pressable
            style={styles.iconBtn}
            onPress={() => setFilters(cloneBrowseFilters(EMPTY_BROWSE_FILTERS))}
            accessibilityLabel={t('dashboard.clearFilters', 'Clear')}
          >
            <AppIcon name="times" size={14} color={colors.muted} />
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }} />
        <Pressable
          style={[styles.toolBtn, !!todayStatus && styles.toolBtnActive]}
          onPress={() => setShowToday(true)}
        >
          <TodayStatusIcon
            status={todayStatus || 'flirty'}
            size={15}
            color={todayStatus ? colors.white : colors.brand}
          />
          <Text style={[styles.toolText, !!todayStatus && { color: colors.white }]} numberOfLines={1}>
            {todayStatusLabel(todayStatus) || t('dashboard.todayIAm', 'Today I am')}
          </Text>
        </Pressable>
        <Pressable style={styles.toolBtn} onPress={() => setShowMingle(true)}>
          <AppIcon name="heart" size={14} color={colors.brand} />
          <Text style={styles.toolText}>{t('nav.letsMingle', 'Let’s mingle')}</Text>
        </Pressable>
      </View>
      <StoriesCarousel />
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
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.brand} style={{ marginTop: 40 }} />
          ) : (
            <Text style={styles.empty}>No profiles found.</Text>
          )
        }
        renderItem={({ item }) => {
          const img = photoUrl(item);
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
      <SearchFilterModal
        visible={showFilters}
        filters={filters}
        onClose={() => setShowFilters(false)}
        onApply={setFilters}
      />
      <LetsMingleModal
        visible={showMingle}
        onClose={() => setShowMingle(false)}
        onSuccess={() => {
          // Refresh discover so newly-messaged members stay in sync with Cap Dashboard.
          load();
        }}
      />
      <TodayIAmModal
        visible={showToday}
        onClose={() => setShowToday(false)}
        currentStatus={todayStatus}
        onStatusUpdate={setTodayStatus}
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
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.bg,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolBtnActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  toolText: { color: colors.brand, fontWeight: '700', fontSize: 13 },
  filterBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.brandCoral,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  filterBadgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
});
