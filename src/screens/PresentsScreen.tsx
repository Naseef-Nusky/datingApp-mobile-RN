import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Pressable,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { AppIcon } from '../components/AppIcon';
import { colors, radii, spacing } from '../theme';
import type { AppStackParamList } from '../navigation/types';

type GiftItem = {
  id?: string;
  name?: string;
  description?: string;
  category?: string;
  type?: string;
  imageUrl?: string | null;
  creditCost?: number;
};

type TabKey = 'shop' | 'received' | 'sent';
type Props = NativeStackScreenProps<AppStackParamList, 'Presents'>;

export function PresentsScreen({ route, navigation }: Props) {
  const receiverId = route.params?.receiverId;
  const receiverName = route.params?.name;
  const highlightGiftId = route.params?.giftId ? String(route.params.giftId) : null;
  const [tab, setTab] = useState<TabKey>(receiverId ? 'shop' : 'shop');
  const [items, setItems] = useState<GiftItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      setError('');
      try {
        if (tab === 'shop') {
          const { data } = await api.get('/api/gifts/catalog');
          setItems(Array.isArray(data) ? data : data?.gifts || []);
        } else if (tab === 'received') {
          const { data } = await api.get('/api/gifts/received');
          setItems(Array.isArray(data) ? data : data?.gifts || []);
        } else {
          const { data } = await api.get('/api/gifts/sent');
          setItems(Array.isArray(data) ? data : data?.gifts || []);
        }
      } catch (e: any) {
        setError(e?.response?.data?.message || 'Could not load presents');
        setItems([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [tab]
  );

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const sendGift = async (gift: GiftItem) => {
    if (!receiverId || !gift.id) {
      Alert.alert(
        'Send a present',
        'Open a member profile first, then tap Gift — same as the website present flow.'
      );
      return;
    }
    setSendingId(String(gift.id));
    try {
      await api.post('/api/gifts/send', {
        receiverId,
        giftId: gift.id,
        message: `A gift for ${receiverName || 'you'}`,
      });
      Alert.alert('Sent', `${gift.name || 'Gift'} sent to ${receiverName || 'member'}`);
      navigation.goBack();
    } catch (e: any) {
      const msg = e?.response?.data?.message || 'Send failed';
      if (e?.response?.data?.code === 'INSUFFICIENT_CREDITS') {
        Alert.alert('Credits', msg);
      } else {
        Alert.alert('Gift', msg);
      }
    } finally {
      setSendingId(null);
    }
  };

  return (
    <View style={styles.root}>
      {receiverId ? (
        <View style={styles.toBanner}>
          <AppIcon name="gift" size={14} color={colors.brand} />
          <Text style={styles.toText}>Sending to {receiverName || 'member'}</Text>
        </View>
      ) : null}

      <View style={styles.tabs}>
        {(
          [
            { key: 'shop', label: 'Shop' },
            { key: 'received', label: 'Received' },
            { key: 'sent', label: 'Sent' },
          ] as const
        ).map((t) => (
          <Pressable
            key={t.key}
            style={[styles.tab, tab === t.key && styles.tabActive]}
            onPress={() => setTab(t.key)}
          >
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item, index) => String(item.id || index)}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brand} />
          }
          ListEmptyComponent={<Text style={styles.empty}>No presents here yet.</Text>}
          renderItem={({ item }) => {
            const name = item.name || (item as any).giftItem?.name || 'Gift';
            const cost = item.creditCost ?? (item as any).creditsUsed;
            const img = item.imageUrl || (item as any).giftItem?.imageUrl;
            const canSend = tab === 'shop' && Boolean(receiverId && item.id);
            const highlighted = Boolean(highlightGiftId && String(item.id) === highlightGiftId);
            return (
              <Pressable
                style={[styles.card, highlighted && styles.cardHighlight]}
                onPress={() => (canSend ? sendGift(item) : undefined)}
                disabled={Boolean(sendingId)}
              >
                {img ? (
                  <Image source={{ uri: img }} style={styles.thumb} contentFit="cover" />
                ) : (
                  <View style={[styles.thumb, styles.thumbFallback]}>
                    <AppIcon name="gift" size={22} color={colors.brand} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{name}</Text>
                  {item.category || item.type ? (
                    <Text style={styles.meta}>
                      {[item.type, item.category].filter(Boolean).join(' · ')}
                    </Text>
                  ) : null}
                  {cost != null ? <Text style={styles.cost}>{cost} credits</Text> : null}
                </View>
                {canSend ? (
                  sendingId === String(item.id) ? (
                    <ActivityIndicator color={colors.brand} />
                  ) : (
                    <Text style={styles.sendLabel}>Send</Text>
                  )
                ) : null}
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  toBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.brandSoft,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  toText: { color: colors.brand, fontWeight: '700', fontSize: 13 },
  tabs: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.card,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: colors.bgMuted,
    alignItems: 'center',
  },
  tabActive: { backgroundColor: colors.brandSoft },
  tabText: { color: colors.muted, fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: colors.brand },
  list: { padding: spacing.screen, paddingBottom: 40 },
  card: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 10,
    alignItems: 'center',
  },
  cardHighlight: {
    borderColor: colors.brand,
    backgroundColor: colors.brandSoft,
  },
  thumb: { width: 56, height: 56, borderRadius: 12, backgroundColor: colors.brandSoft },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontWeight: '700', fontSize: 15 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  cost: { color: colors.brand, fontWeight: '700', fontSize: 12, marginTop: 4 },
  sendLabel: { color: colors.brand, fontWeight: '800', fontSize: 13 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 40 },
  error: { color: colors.danger, padding: 12, fontSize: 13 },
});
