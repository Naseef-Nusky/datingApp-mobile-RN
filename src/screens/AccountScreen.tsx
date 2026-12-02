import { useCallback, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Image } from 'expo-image';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { api } from '../api/client';
import { AppIcon, type AppIconName } from '../components/AppIcon';
import { TodayIAmModal, TodayStatusIcon, todayStatusLabel, todayStatusOption } from '../components/TodayIAmModal';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { navigateApp } from '../navigation/navigateApp';
import { photoUrl } from '../types';
import { colors, radii } from '../theme';
import { hasActiveSubscription } from '../utils/subscription';

type MenuItem = {
  id: string;
  label: string;
  value?: string;
  icon: AppIconName;
  onPress: () => void;
  accent?: boolean;
};

type VipProgress = {
  premiumActive?: boolean;
  vipActive?: boolean;
  totalCreditsSpent?: number;
  creditsSpentLast30Days?: number;
  creditsRequired?: number;
  remainingToVip?: number;
  deadlineDate?: string;
};

function formatVipDeadline(isoDate?: string) {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function AccountScreen() {
  const { user, logout, refreshMe } = useAuth();
  const { t } = useLanguage();
  const navigation = useNavigation<any>();
  const layout = useResponsiveLayout();
  const [profile, setProfile] = useState<any>(null);
  const [vipProgress, setVipProgress] = useState<VipProgress | null>(null);
  const [termsOpen, setTermsOpen] = useState(false);
  const [todayOpen, setTodayOpen] = useState(false);
  const [todayStatus, setTodayStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const go = (route: string, params?: object) => navigateApp(navigation, route, params);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        const [meRes, vipRes, profRes] = await Promise.allSettled([
          api.get('/api/auth/me'),
          api.get('/api/vip/progress'),
          api.get('/api/profiles/me'),
          refreshMe(),
        ]);
        if (meRes.status === 'fulfilled') {
          const p = meRes.value.data?.profile || meRes.value.data?.user?.profile || null;
          setProfile(p);
          if (p && 'todayStatus' in p) setTodayStatus(p.todayStatus || null);
        }
        // /auth/me may omit todayStatus — /profiles/me is the source of truth.
        if (profRes.status === 'fulfilled' && profRes.value.data) {
          setTodayStatus(profRes.value.data.todayStatus || null);
        }
        if (vipRes.status === 'fulfilled') {
          setVipProgress(vipRes.value.data || null);
        }
      } catch {
        /* keep previous */
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [refreshMe]
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const displayName =
    profile?.firstName && profile?.lastName
      ? `${profile.firstName} ${profile.lastName}`
      : profile?.firstName || user?.email?.split('@')[0] || 'Member';

  const img = photoUrl(profile);
  const canViewVip =
    vipProgress && (vipProgress.premiumActive || (vipProgress.totalCreditsSpent ?? 0) > 0);
  const creditsRequired = vipProgress?.creditsRequired ?? 160;
  const vipPercent =
    vipProgress && creditsRequired > 0
      ? Math.min(100, ((vipProgress.creditsSpentLast30Days ?? 0) / creditsRequired) * 100)
      : 0;

  const mainMenu: MenuItem[] = [
    {
      id: 'profile',
      label: t('nav.myProfile', 'My profile'),
      icon: 'user',
      accent: true,
      onPress: () => go('MyProfile'),
    },
    {
      id: 'today',
      label: t('dashboard.todayIAm', 'Today I am'),
      value: todayStatusLabel(todayStatus) || t('common.notSet', 'Not set'),
      icon: 'smile-o',
      onPress: () => setTodayOpen(true),
    },
    {
      id: 'mingle',
      label: t('nav.letsMingle', "Let's mingle"),
      icon: 'heart',
      onPress: () => go('Discover', { openMingle: true }),
    },
    {
      id: 'presents',
      label: t('nav.presents', 'Presents'),
      icon: 'gift',
      onPress: () => go('Presents'),
    },
    {
      id: 'credits',
      label: hasActiveSubscription(user)
        ? t('common.refillAccount', 'Refill account')
        : t('common.upgradeAccount', 'Upgrade account'),
      icon: 'money',
      onPress: () => go('Credits'),
    },
    {
      id: 'settings',
      label: t('nav.settings', 'Settings'),
      icon: 'cog',
      onPress: () => go('Settings'),
    },
    {
      id: 'help',
      label: t('nav.helpCenter', 'Help center'),
      icon: 'question-circle',
      onPress: () => go('Help'),
    },
  ];

  const shortcuts: MenuItem[] = [
    { id: 'discover', label: 'Discover', icon: 'compass', onPress: () => go('Discover') },
    { id: 'chats', label: 'Chat', icon: 'comments', onPress: () => go('Chats') },
    { id: 'emails', label: 'Email', icon: 'envelope', onPress: () => go('Emails') },
    { id: 'vip', label: 'VIP', icon: 'diamond', onPress: () => go('Vip') },
    {
      id: 'compose',
      label: 'Compose email',
      icon: 'pencil',
      onPress: () => go('ComposeEmail'),
    },
    {
      id: 'complete',
      label: 'Complete profile',
      icon: 'id-card',
      onPress: () => go('CompleteProfile'),
    },
  ];

  const policyItems: MenuItem[] = [
    { id: 'about', label: t('dropdown.aboutVantage', 'About Vantage'), icon: 'info-circle', onPress: () => go('About') },
    { id: 'terms', label: t('dropdown.termsOfUse', 'Terms of use'), icon: 'file-text-o', onPress: () => go('Terms') },
    { id: 'privacy', label: t('nav.privacy', 'Privacy policy'), icon: 'lock', onPress: () => go('Privacy') },
    { id: 'refund', label: t('nav.refund', 'Refund policy'), icon: 'undo', onPress: () => go('Refund') },
    { id: 'safety', label: t('dropdown.safetyPolicy', 'Safety policy'), icon: 'shield', onPress: () => go('Safety') },
    { id: 'contact', label: 'Contact / Help', icon: 'life-ring', onPress: () => go('Help') },
  ];

  const renderRow = (item: MenuItem, isLast: boolean) => {
    const todayOpt = item.id === 'today' ? todayStatusOption(todayStatus) : null;
    return (
      <Pressable
        key={item.id}
        style={[styles.linkRow, isLast && styles.linkRowLast]}
        onPress={item.onPress}
      >
        <View style={styles.linkLeft}>
          <View
            style={[
              styles.iconWrap,
              item.accent && styles.iconWrapAccent,
              todayOpt ? { backgroundColor: todayOpt.soft } : null,
            ]}
          >
            {item.id === 'today' ? (
              <TodayStatusIcon
                status={todayStatus || 'flirty'}
                size={16}
                color={todayOpt?.color || colors.brand}
              />
            ) : (
              <AppIcon name={item.icon} size={16} color={colors.brand} />
            )}
          </View>
          <Text style={[styles.linkText, item.accent && styles.linkTextAccent]}>{item.label}</Text>
        </View>
        <View style={styles.linkRight}>
          {item.value ? <Text style={styles.linkValue}>{item.value}</Text> : null}
          <AppIcon name="chevron-right" size={14} color={colors.muted} />
        </View>
      </Pressable>
    );
  };

  if (loading && !profile) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        {
          paddingHorizontal: layout.pad,
          paddingBottom: layout.tabBarHeight + 24,
          maxWidth: layout.maxWidth,
          width: '100%',
          alignSelf: 'center',
        },
      ]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brand} />
      }
    >
      {/* Profile header — mirrors frontend ProfileDropdown */}
      <View style={styles.headerCard}>
        <View style={styles.avatarWrap}>
          {img ? (
            <Image source={{ uri: img }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarLetter}>
                {(profile?.firstName?.[0] || user?.email?.[0] || 'U').toUpperCase()}
              </Text>
            </View>
          )}
        </View>
        <Text style={styles.name}>{displayName}</Text>
        <Text style={styles.userId}>ID: {user?.id ? String(user.id).slice(0, 12) : '—'}</Text>
        <Pressable style={styles.creditPill} onPress={() => go('Credits')}>
          <AppIcon name="money" size={12} color={colors.brand} />
          <Text style={styles.creditText}>{user?.credits ?? 0} credits · Buy ›</Text>
        </Pressable>

        {canViewVip && !vipProgress?.vipActive ? (
          <View style={styles.vipBox}>
            <View style={styles.vipBarTrack}>
              <View style={[styles.vipBarFill, { width: `${vipPercent}%` }]} />
            </View>
            <View style={styles.vipRow}>
              <Text style={styles.vipTitle}>Become a VIP member</Text>
              <AppIcon name="diamond" size={14} color="#D97706" />
            </View>
            <Text style={styles.vipHint}>
              Spend {vipProgress?.remainingToVip ?? 0} credits by{' '}
              {formatVipDeadline(vipProgress?.deadlineDate)} to earn VIP status.
            </Text>
            <Pressable style={styles.vipBtn} onPress={() => go('Vip')}>
              <Text style={styles.vipBtnText}>More ›</Text>
            </Pressable>
          </View>
        ) : null}

        {canViewVip && vipProgress?.vipActive ? (
          <View style={styles.vipActiveRow}>
            <Text style={styles.vipActiveLabel}>VIP member</Text>
            <Pressable style={styles.vipBtn} onPress={() => go('Vip')}>
              <Text style={styles.vipBtnText}>More ›</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Main menu (frontend ProfileDropdown order) */}
      <View style={styles.list}>{mainMenu.map((item, i) => renderRow(item, i === mainMenu.length - 1))}</View>

      {/* Terms & Privacy submenu */}
      <View style={[styles.list, styles.listGap]}>
        <Pressable style={styles.linkRow} onPress={() => setTermsOpen((v) => !v)}>
          <View style={styles.linkLeft}>
            <View style={styles.iconWrap}>
              <AppIcon name="file-text-o" size={16} color={colors.brand} />
            </View>
            <Text style={styles.linkText}>{t('dropdown.termsPrivacy', 'Terms & privacy')}</Text>
          </View>
          <AppIcon name={termsOpen ? 'chevron-down' : 'chevron-right'} size={14} color={colors.muted} />
        </Pressable>
        {termsOpen
          ? policyItems.map((item, i) => (
              <Pressable
                key={item.id}
                style={[styles.subRow, i === policyItems.length - 1 && styles.linkRowLast]}
                onPress={item.onPress}
              >
                <Text style={styles.subText}>{item.label}</Text>
                <AppIcon name="chevron-right" size={12} color={colors.muted} />
              </Pressable>
            ))
          : null}
      </View>

      {/* Extra app shortcuts so all dating routes stay reachable */}
      <Text style={styles.groupTitle}>App</Text>
      <View style={styles.list}>
        {shortcuts.map((item, i) => renderRow(item, i === shortcuts.length - 1))}
      </View>

      <Pressable style={styles.signOut} onPress={logout}>
        <AppIcon name="sign-out" size={16} color={colors.danger} />
        <Text style={styles.signOutText}>{t('nav.logout', 'Sign out')}</Text>
      </Pressable>
      <TodayIAmModal
        visible={todayOpen}
        onClose={() => setTodayOpen(false)}
        currentStatus={todayStatus}
        onStatusUpdate={setTodayStatus}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingTop: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  headerCard: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarWrap: { marginBottom: 12 },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.brandSoft },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { fontSize: 32, fontWeight: '700', color: colors.brand },
  name: { fontSize: 18, fontWeight: '800', color: colors.text },
  userId: { color: colors.muted, fontSize: 12, marginTop: 4 },
  creditPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: colors.brandSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  creditText: { color: colors.brand, fontWeight: '700', fontSize: 12 },
  vipBox: {
    width: '100%',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  vipBarTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.bgMuted,
    overflow: 'hidden',
    marginBottom: 8,
  },
  vipBarFill: { height: '100%', backgroundColor: colors.brandMid },
  vipRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  vipTitle: { fontSize: 12, fontWeight: '800', color: colors.text, textTransform: 'uppercase' },
  vipHint: { color: colors.muted, fontSize: 12, marginTop: 4, lineHeight: 16 },
  vipBtn: {
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: colors.bgMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  vipBtnText: { color: colors.text, fontWeight: '600', fontSize: 12 },
  vipActiveRow: {
    width: '100%',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  vipActiveLabel: { color: '#D97706', fontWeight: '700', fontSize: 13 },
  groupTitle: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginLeft: 4,
    marginTop: 8,
  },
  list: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: 12,
  },
  listGap: { marginBottom: 12 },
  linkRow: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkRowLast: { borderBottomWidth: 0 },
  linkRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  linkValue: { color: colors.brand, fontWeight: '700', fontSize: 13 },
  linkLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapAccent: { backgroundColor: '#FCE7F3' },
  linkText: { color: colors.text, fontWeight: '600' },
  linkTextAccent: { color: colors.brand, fontWeight: '700' },
  subRow: {
    paddingLeft: 54,
    paddingRight: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.bgMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subText: { color: colors.muted, fontSize: 14, fontWeight: '500' },
  signOut: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  signOutText: { color: colors.danger, fontWeight: '700' },
});
