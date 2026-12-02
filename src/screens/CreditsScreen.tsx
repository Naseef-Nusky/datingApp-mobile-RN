import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { AppIcon } from '../components/AppIcon';
import { colors, radii, spacing } from '../theme';
import { hasActiveSubscription } from '../utils/subscription';
import { openStripeCheckout } from '../utils/stripeCheckout';

type SubPack = {
  plan: string;
  creditsLabel?: string;
  wasPrice?: string;
  price?: string;
  save?: string;
};

type RefillPack = {
  id?: string;
  credits?: number | string;
  price?: number | string;
  label?: string;
};

const DEFAULT_PACKS: SubPack[] = [
  { plan: 'basic', creditsLabel: '150 Credits/Mo', wasPrice: '69', price: '19.99', save: 'SAVE 66%' },
  { plan: 'premium', creditsLabel: '600 Credits/Mo', wasPrice: '179', price: '149', save: 'SAVE 16%' },
  { plan: 'vip', creditsLabel: '1500 Credits/Mo', wasPrice: '369', price: '299', save: 'SAVE 16%' },
];

export function CreditsScreen() {
  const { user, refreshMe } = useAuth();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [subPacks, setSubPacks] = useState<SubPack[]>(DEFAULT_PACKS);
  const [refillPacks, setRefillPacks] = useState<RefillPack[]>([]);
  const [title, setTitle] = useState('Subscribe to a Monthly Credit Pack');
  const [error, setError] = useState('');

  const subscribed = hasActiveSubscription(user);

  const load = useCallback(async () => {
    setError('');
    try {
      const [subRes, refillRes] = await Promise.allSettled([
        api.get('/api/credits/subscription-modal'),
        api.get('/api/credits/refill-packs'),
      ]);
      if (subRes.status === 'fulfilled') {
        const data = subRes.value.data || {};
        if (data.subscriptionModalTitle) setTitle(data.subscriptionModalTitle);
        if (Array.isArray(data.subscriptionPacks) && data.subscriptionPacks.length) {
          setSubPacks(data.subscriptionPacks);
        }
      }
      if (refillRes.status === 'fulfilled') {
        const packs = refillRes.value.data?.packs || refillRes.value.data || [];
        setRefillPacks(Array.isArray(packs) ? packs : []);
      }
      await refreshMe();
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Could not load credit packs');
    } finally {
      setLoading(false);
    }
  }, [refreshMe]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCheckoutResult = async (result: Awaited<ReturnType<typeof openStripeCheckout>>) => {
    await refreshMe();
    if (result.ok) {
      Alert.alert('Payment', result.message);
      return;
    }
    if (result.cancelled) return;
    if (result.message) {
      Alert.alert('Payment', result.message);
    }
  };

  const buySubscription = async (plan: string) => {
    setBusy(`sub-${plan}`);
    try {
      const { data } = await api.post('/api/credits/create-checkout-session', {
        plan,
        platform: 'mobile',
        returnPath: '/stripe-return',
      });
      const result = await openStripeCheckout(data?.url, {
        sessionId: data?.sessionId,
        kind: 'upgrade',
      });
      await handleCheckoutResult(result);
    } catch (e: any) {
      Alert.alert('Subscribe', e?.response?.data?.message || 'Checkout failed');
    } finally {
      setBusy(null);
    }
  };

  const buyRefill = async (pack: RefillPack) => {
    if (!pack.id) return;
    setBusy(`refill-${pack.id}`);
    try {
      const { data } = await api.post('/api/credits/refill-checkout-session', {
        packId: pack.id,
        platform: 'mobile',
        returnPath: '/stripe-return',
      });
      const result = await openStripeCheckout(data?.url, {
        sessionId: data?.sessionId,
        kind: 'refill',
      });
      await handleCheckoutResult(result);
    } catch (e: any) {
      Alert.alert('Refill', e?.response?.data?.message || 'Checkout failed');
    } finally {
      setBusy(null);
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
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={colors.brand} />}
    >
      <View style={styles.balanceCard}>
        <AppIcon name="money" size={20} color={colors.brand} />
        <View style={{ flex: 1 }}>
          <Text style={styles.balanceLabel}>Your balance</Text>
          <Text style={styles.balanceValue}>{user?.credits ?? 0} credits</Text>
          {subscribed && user?.subscriptionPlan ? (
            <Text style={styles.planMeta}>Plan: {user.subscriptionPlan}</Text>
          ) : null}
        </View>
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {!subscribed ? (
        <>
          <Text style={styles.section}>{title}</Text>
          {subPacks.map((pack) => (
            <Pressable
              key={pack.plan}
              style={styles.pack}
              disabled={Boolean(busy)}
              onPress={() => buySubscription(pack.plan)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.packTitle}>{pack.creditsLabel || pack.plan}</Text>
                <Text style={styles.packPrice}>
                  ${pack.price}
                  {pack.wasPrice ? (
                    <Text style={styles.was}>  was ${pack.wasPrice}</Text>
                  ) : null}
                </Text>
                {pack.save ? <Text style={styles.save}>{pack.save}</Text> : null}
              </View>
              {busy === `sub-${pack.plan}` ? (
                <ActivityIndicator color={colors.brand} />
              ) : (
                <Text style={styles.cta}>Subscribe</Text>
              )}
            </Pressable>
          ))}
        </>
      ) : (
        <>
          <Text style={styles.section}>One-time refill packs</Text>
          {refillPacks.length === 0 ? (
            <Text style={styles.meta}>No refill packs available right now.</Text>
          ) : (
            refillPacks.map((pack, i) => (
              <Pressable
                key={String(pack.id || i)}
                style={styles.pack}
                disabled={Boolean(busy)}
                onPress={() => buyRefill(pack)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.packTitle}>
                    {pack.label || `${pack.credits} Credits`}
                  </Text>
                  <Text style={styles.packPrice}>${pack.price}</Text>
                </View>
                {busy === `refill-${pack.id}` ? (
                  <ActivityIndicator color={colors.brand} />
                ) : (
                  <Text style={styles.cta}>Buy</Text>
                )}
              </Pressable>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.screen, paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  balanceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.brandSoft,
    borderRadius: radii.lg,
    padding: 14,
    marginBottom: 16,
  },
  balanceLabel: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  balanceValue: { color: colors.brand, fontSize: 20, fontWeight: '800' },
  planMeta: { color: colors.muted, fontSize: 12, marginTop: 2, textTransform: 'capitalize' },
  section: {
    color: colors.text,
    fontWeight: '800',
    fontSize: 16,
    marginBottom: 10,
    marginTop: 8,
  },
  pack: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  packTitle: { color: colors.text, fontWeight: '700', fontSize: 15 },
  packPrice: { color: colors.brand, fontWeight: '800', marginTop: 4, fontSize: 16 },
  was: { color: colors.muted, fontWeight: '500', fontSize: 12, textDecorationLine: 'line-through' },
  save: { color: '#059669', fontWeight: '700', fontSize: 11, marginTop: 4 },
  cta: { color: colors.brand, fontWeight: '800' },
  meta: { color: colors.muted, marginBottom: 12 },
  error: { color: colors.danger, marginBottom: 10 },
});
