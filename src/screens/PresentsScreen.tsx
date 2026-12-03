import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Pressable,
  Alert,
  ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { AppIcon } from '../components/AppIcon';
import { useAuth } from '../context/AuthContext';
import { colors, radii, spacing } from '../theme';
import type { AppStackParamList } from '../navigation/types';
import { handleCreditsError, isCreditsError } from '../utils/creditsAccess';

type GiftItem = {
  id?: string;
  name?: string;
  description?: string;
  category?: string;
  type?: string;
  imageUrl?: string | null;
  creditCost?: number;
};

type PresentCategory = {
  id?: string;
  name?: string;
  slug?: string;
  imageUrl?: string | null;
};

type CartItem = {
  id: string;
  name?: string;
  imageUrl?: string | null;
  creditCost: number;
};

type TabKey = 'shop' | 'received' | 'sent';
type ShopStep = 'shop' | 'checkout';
type Props = NativeStackScreenProps<AppStackParamList, 'Presents'>;

/**
 * Frontend Present Shop parity:
 * - Physical presents → categories + cart + checkout
 * - Received / Sent history tabs
 * Virtual gifts stay in Chat (like frontend AgoraChat strip).
 */
export function PresentsScreen({ route, navigation }: Props) {
  const { user, refreshMe } = useAuth();
  const receiverId = route.params?.receiverId;
  const receiverName = route.params?.name;
  const highlightGiftId = route.params?.giftId ? String(route.params.giftId) : null;

  const [tab, setTab] = useState<TabKey>('shop');
  const [step, setStep] = useState<ShopStep>('shop');
  const [items, setItems] = useState<GiftItem[]>([]);
  const [categories, setCategories] = useState<PresentCategory[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      setError('');
      try {
        if (tab === 'shop') {
          const [catalogRes, catsRes] = await Promise.all([
            api.get('/api/gifts/catalog', { params: { type: 'physical' } }),
            api.get('/api/gifts/present-categories').catch(() => ({ data: { categories: [] } })),
          ]);
          const catalog = Array.isArray(catalogRes.data)
            ? catalogRes.data
            : catalogRes.data?.gifts || [];
          setItems(Array.isArray(catalog) ? catalog : []);
          const cats = Array.isArray(catsRes.data)
            ? catsRes.data
            : catsRes.data?.categories || [];
          setCategories(Array.isArray(cats) ? cats : []);
        } else if (tab === 'received') {
          const { data } = await api.get('/api/gifts/received');
          setItems(Array.isArray(data) ? data : data?.gifts || []);
          setCategories([]);
        } else {
          const { data } = await api.get('/api/gifts/sent');
          setItems(Array.isArray(data) ? data : data?.gifts || []);
          setCategories([]);
        }
      } catch (e: any) {
        setError(e?.response?.data?.message || 'Could not load presents');
        setItems([]);
        setCategories([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [tab]
  );

  useEffect(() => {
    setLoading(true);
    if (tab !== 'shop') setStep('shop');
    load();
  }, [load, tab]);

  const categorySlugs = useMemo(() => {
    if (tab !== 'shop') return [] as string[];
    const set = new Set<string>();
    items.forEach((g) => {
      if (g.category) set.add(g.category);
    });
    return Array.from(set);
  }, [tab, items]);

  useEffect(() => {
    if (!categorySlugs.length) {
      setActiveCategory('');
      return;
    }
    if (!categorySlugs.includes(activeCategory)) {
      setActiveCategory(categorySlugs[0]);
    }
  }, [categorySlugs, activeCategory]);

  const categoryLabel = (slugOrName: string) => {
    const match = categories.find(
      (c) => c.slug === slugOrName || c.name === slugOrName || c.slug === slugOrName.toLowerCase()
    );
    return match?.name || slugOrName;
  };

  const categoryImage = (slugOrName: string) => {
    const match = categories.find(
      (c) => c.slug === slugOrName || c.name === slugOrName || c.slug === slugOrName.toLowerCase()
    );
    return match?.imageUrl || null;
  };

  const visibleItems = useMemo(() => {
    if (tab !== 'shop') return items;
    if (!activeCategory) return items;
    return items.filter((g) => String(g.category || '') === activeCategory);
  }, [tab, items, activeCategory]);

  const totalCredits = useMemo(
    () => cart.reduce((sum, g) => sum + (g.creditCost || 0), 0),
    [cart]
  );
  const userCredits = Number(user?.credits) || 0;
  const creditsShortfall = Math.max(0, totalCredits - userCredits);

  const addToCart = (gift: GiftItem) => {
    if (!gift.id) return;
    if (!receiverId) {
      Alert.alert(
        'Send a present',
        'Open a member profile first, then tap Gift — same as the website Present Shop.'
      );
      return;
    }
    setCart((prev) => {
      if (prev.some((g) => g.id === gift.id)) return prev;
      return [
        ...prev,
        {
          id: String(gift.id),
          name: gift.name,
          imageUrl: gift.imageUrl,
          creditCost: Number(gift.creditCost) || 0,
        },
      ];
    });
  };

  const removeFromCart = (giftId: string) => {
    setCart((prev) => prev.filter((g) => g.id !== giftId));
  };

  const checkout = async () => {
    if (!receiverId || cart.length === 0) return;
    setCheckingOut(true);
    try {
      for (const item of cart) {
        await api.post('/api/gifts/send', {
          receiverId,
          giftId: item.id,
          message: null,
        });
      }
      try {
        await refreshMe();
      } catch {
        /* ignore */
      }
      Alert.alert('Sent', `Your presents have been sent to ${receiverName || 'them'}!`);
      setCart([]);
      setStep('shop');
      navigation.goBack();
    } catch (e: any) {
      if (isCreditsError(e) || handleCreditsError(navigation, e, 'Credits')) {
        Alert.alert(
          'Credits',
          creditsShortfall > 0
            ? `You need ${creditsShortfall} more credits to send these presents.`
            : e?.response?.data?.message || 'Not enough credits.',
          [
            { text: 'Get credits', onPress: () => navigation.navigate('Credits') },
            { text: 'Cancel', style: 'cancel' },
          ]
        );
      } else {
        Alert.alert('Gift', e?.response?.data?.message || 'Failed to send presents');
      }
    } finally {
      setCheckingOut(false);
    }
  };

  useEffect(() => {
    if (!highlightGiftId || tab !== 'shop' || !items.length) return;
    const gift = items.find((g) => String(g.id) === highlightGiftId);
    if (gift) addToCart(gift);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightGiftId, items, tab]);

  const headerTitle =
    tab === 'shop' ? (step === 'checkout' ? 'Checkout' : 'Present Shop') : tab === 'received' ? 'Received' : 'Sent';

  return (
    <View style={styles.root}>
      {receiverId ? (
        <View style={styles.toBanner}>
          <AppIcon name="gift" size={14} color={colors.brand} />
          <Text style={styles.toText}>
            {step === 'checkout'
              ? `Checkout for ${receiverName || 'member'}`
              : `Presents for ${receiverName || 'member'}`}
          </Text>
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
            onPress={() => {
              setTab(t.key);
              setStep('shop');
            }}
          >
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'shop' && step === 'shop' && categorySlugs.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catRow}
        >
          {categorySlugs.map((cat) => {
            const img = categoryImage(cat);
            const active = activeCategory === cat;
            return (
              <Pressable
                key={cat}
                style={[styles.catChip, active && styles.catChipActive]}
                onPress={() => setActiveCategory(cat)}
              >
                {img ? <Image source={{ uri: img }} style={styles.catImg} contentFit="cover" /> : null}
                <Text style={[styles.catText, active && styles.catTextActive]}>
                  {categoryLabel(cat)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {!!error && <Text style={styles.error}>{error}</Text>}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : tab === 'shop' && step === 'checkout' ? (
        <ScrollView contentContainerStyle={styles.list}>
          <Text style={styles.sectionTitle}>{headerTitle}</Text>
          {cart.length === 0 ? (
            <Text style={styles.empty}>No presents selected. Go back to the shop to add some.</Text>
          ) : (
            cart.map((item) => (
              <View key={item.id} style={styles.card}>
                {item.imageUrl ? (
                  <Image source={{ uri: item.imageUrl }} style={styles.thumb} contentFit="contain" />
                ) : (
                  <View style={[styles.thumb, styles.thumbFallback]}>
                    <AppIcon name="gift" size={22} color={colors.brand} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.name || 'Gift'}</Text>
                  <Text style={styles.cost}>{item.creditCost} credits</Text>
                </View>
                <Pressable onPress={() => removeFromCart(item.id)}>
                  <Text style={styles.remove}>Remove</Text>
                </Pressable>
              </View>
            ))
          )}

          <View style={styles.summary}>
            <Text style={styles.summaryLine}>Total: {totalCredits} credits</Text>
            <Text style={styles.summaryMuted}>Your balance: {userCredits} credits</Text>
            {creditsShortfall > 0 ? (
              <Text style={styles.shortfall}>Need {creditsShortfall} more credits</Text>
            ) : null}
            <Text style={styles.deliveryNote}>
              Physical presents are arranged for delivery after checkout (same as the website).
            </Text>
          </View>

          <Pressable
            style={[styles.primaryBtn, (checkingOut || cart.length === 0) && styles.primaryBtnDisabled]}
            disabled={checkingOut || cart.length === 0}
            onPress={checkout}
          >
            {checkingOut ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>Confirm & send</Text>
            )}
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={() => setStep('shop')}>
            <Text style={styles.secondaryBtnText}>Back to shop</Text>
          </Pressable>
        </ScrollView>
      ) : (
        <FlatList
          data={visibleItems}
          keyExtractor={(item, index) => String(item.id || index)}
          contentContainerStyle={[styles.list, tab === 'shop' ? { paddingBottom: 100 } : undefined]}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brand} />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>
              {tab === 'shop' ? 'No physical presents in the shop yet.' : 'No presents here yet.'}
            </Text>
          }
          renderItem={({ item }) => {
            const name = item.name || (item as any).giftItem?.name || 'Gift';
            const cost = item.creditCost ?? (item as any).creditsUsed;
            const img = item.imageUrl || (item as any).giftItem?.imageUrl;
            const inCart = tab === 'shop' && item.id ? cart.some((c) => c.id === String(item.id)) : false;
            const highlighted = Boolean(highlightGiftId && String(item.id) === highlightGiftId);

            if (tab !== 'shop') {
              return (
                <View style={styles.card}>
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
                </View>
              );
            }

            return (
              <View style={[styles.card, highlighted && styles.cardHighlight]}>
                {img ? (
                  <Image source={{ uri: img }} style={styles.thumb} contentFit="contain" />
                ) : (
                  <View style={[styles.thumb, styles.thumbFallback]}>
                    <AppIcon name="gift" size={22} color={colors.brand} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{name}</Text>
                  {item.description ? (
                    <Text style={styles.meta} numberOfLines={2}>
                      {item.description}
                    </Text>
                  ) : null}
                  {cost != null ? <Text style={styles.cost}>{cost} credits</Text> : null}
                </View>
                <Pressable
                  style={[styles.addBtn, inCart && styles.addBtnDone]}
                  onPress={() => (inCart ? undefined : addToCart(item))}
                  disabled={inCart}
                >
                  <Text style={[styles.addBtnText, inCart && styles.addBtnTextDone]}>
                    {inCart ? 'Added' : 'Add'}
                  </Text>
                </Pressable>
              </View>
            );
          }}
        />
      )}

      {tab === 'shop' && step === 'shop' && cart.length > 0 ? (
        <View style={styles.cartBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cartCount}>
              {cart.length} present{cart.length === 1 ? '' : 's'} · {totalCredits} credits
            </Text>
            {!receiverId ? (
              <Text style={styles.cartHint}>Open a profile to checkout</Text>
            ) : null}
          </View>
          <Pressable
            style={[styles.checkoutBtn, !receiverId && styles.primaryBtnDisabled]}
            disabled={!receiverId}
            onPress={() => setStep('checkout')}
          >
            <Text style={styles.primaryBtnText}>Checkout</Text>
          </Pressable>
        </View>
      ) : null}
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
  catRow: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  catChip: {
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
  catChipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  catImg: { width: 18, height: 18, borderRadius: 9 },
  catText: { color: colors.muted, fontWeight: '600', fontSize: 12 },
  catTextActive: { color: '#fff' },
  list: { padding: spacing.screen, paddingBottom: 40 },
  sectionTitle: { fontWeight: '800', fontSize: 18, color: colors.text, marginBottom: 12 },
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
  thumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: colors.brandSoft },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontWeight: '700', fontSize: 15 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  cost: { color: colors.brand, fontWeight: '700', fontSize: 12, marginTop: 4 },
  remove: { color: colors.danger, fontWeight: '700', fontSize: 12 },
  addBtn: {
    backgroundColor: colors.brand,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  addBtnDone: { backgroundColor: colors.bgMuted },
  addBtnText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  addBtnTextDone: { color: colors.muted },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 40 },
  error: { color: colors.danger, padding: 12, fontSize: 13 },
  summary: {
    marginTop: 8,
    marginBottom: 16,
    padding: 14,
    borderRadius: radii.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryLine: { fontWeight: '800', color: colors.text, fontSize: 15 },
  summaryMuted: { color: colors.muted, marginTop: 4, fontSize: 13 },
  shortfall: { color: colors.danger, marginTop: 6, fontWeight: '700', fontSize: 13 },
  deliveryNote: { color: colors.muted, marginTop: 10, fontSize: 12, lineHeight: 18 },
  primaryBtn: {
    backgroundColor: colors.brand,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryBtnDisabled: { opacity: 0.5 },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  secondaryBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  secondaryBtnText: { color: colors.text, fontWeight: '700' },
  cartBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  cartCount: { fontWeight: '800', color: colors.text },
  cartHint: { color: colors.muted, fontSize: 12, marginTop: 2 },
  checkoutBtn: {
    backgroundColor: colors.brand,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
});
