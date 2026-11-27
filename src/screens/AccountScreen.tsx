import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../context/AuthContext';
import { AppIcon, type AppIconName } from '../components/AppIcon';
import { BrandButton } from '../components/BrandButton';
import { brandGradient, colors, radii, spacing } from '../theme';

type LinkItem = {
  label: string;
  icon: AppIconName;
  onPress: () => void;
};

export function AccountScreen() {
  const { user, logout } = useAuth();
  const navigation = useNavigation<any>();

  const goTab = (tab: 'Discover' | 'Inbox' | 'Account') => navigation.navigate(tab);
  const goStack = (route: string, params?: object) => navigation.navigate(route, params);

  const dating: LinkItem[] = [
    { label: 'Discover people', icon: 'heart', onPress: () => goTab('Discover') },
    { label: 'Inbox', icon: 'envelope', onPress: () => goTab('Inbox') },
    { label: 'My profile', icon: 'user', onPress: () => goStack('MyProfile') },
    { label: 'VIP', icon: 'diamond', onPress: () => goStack('Vip') },
    { label: 'Compose email', icon: 'pencil', onPress: () => goStack('ComposeEmail') },
  ];

  const policies: LinkItem[] = [
    { label: 'Help', icon: 'question-circle', onPress: () => goStack('Help') },
    { label: 'Terms', icon: 'file-text-o', onPress: () => goStack('Terms') },
    { label: 'Privacy', icon: 'lock', onPress: () => goStack('Privacy') },
    { label: 'Refund', icon: 'undo', onPress: () => goStack('Refund') },
    { label: 'Safety', icon: 'shield', onPress: () => goStack('Safety') },
    { label: 'About', icon: 'info-circle', onPress: () => goStack('About') },
  ];

  const renderGroup = (title: string, items: LinkItem[]) => (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title}</Text>
      <View style={styles.list}>
        {items.map((item, index) => (
          <Pressable
            key={item.label}
            style={[styles.linkRow, index === items.length - 1 && styles.linkRowLast]}
            onPress={item.onPress}
          >
            <View style={styles.linkLeft}>
              <View style={styles.iconWrap}>
                <AppIcon name={item.icon} size={16} color={colors.brand} />
              </View>
              <Text style={styles.linkText}>{item.label}</Text>
            </View>
            <AppIcon name="chevron-right" size={14} color={colors.muted} />
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <LinearGradient
        colors={[...brandGradient.colors]}
        start={brandGradient.start}
        end={brandGradient.end}
        style={styles.hero}
      >
        <View style={styles.avatar}>
          <AppIcon name="user" size={28} color={colors.brand} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.email}>{user?.email || '—'}</Text>
          <View style={styles.creditRow}>
            <AppIcon name="money" size={14} color="#fff" />
            <Text style={styles.credits}>{user?.credits ?? 0} credits</Text>
          </View>
        </View>
      </LinearGradient>

      {renderGroup('Dating', dating)}
      {renderGroup('Help & policies', policies)}

      <BrandButton title="Sign out" icon="sign-out" variant="danger" onPress={logout} style={styles.signOut} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.screen, paddingBottom: 48 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: radii.lg,
    padding: 16,
    marginBottom: 18,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  email: { color: colors.white, fontWeight: '700', fontSize: 15 },
  creditRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  credits: { color: colors.white, fontSize: 13, fontWeight: '600', opacity: 0.95 },
  group: { marginBottom: 16 },
  groupTitle: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginLeft: 4,
  },
  list: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  linkRow: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkRowLast: { borderBottomWidth: 0 },
  linkLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkText: { color: colors.text, fontWeight: '600' },
  signOut: { marginTop: 8 },
});
