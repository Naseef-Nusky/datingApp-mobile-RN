import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TextInput,
  Pressable,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { SUPPORTED_LANGUAGES, useLanguage } from '../context/LanguageContext';
import { SelectField } from '../components/SelectField';
import { BrandButton } from '../components/BrandButton';
import { PasswordInput } from '../components/PasswordInput';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { colors, radii, spacing } from '../theme';
import { hasActiveSubscription } from '../utils/subscription';

type SettingsPayload = {
  email?: string;
  language?: string;
  sound?: {
    myContacts?: boolean;
    chatRequests?: boolean;
    repeatUntilRead?: boolean;
  };
  phone?: { countryCode?: string; number?: string } | null;
  concierge?: { mode?: string };
  emailNotifications?: {
    newMessageInChat?: boolean;
    newMessageFromContactInChat?: boolean;
    newEmailFromUser?: boolean;
    newEmailFromContact?: boolean;
    bonusCredits?: boolean;
    activityDigest?: boolean;
  };
};

export function SettingsScreen() {
  const layout = useResponsiveLayout();
  const { user, refreshMe, logout } = useAuth();
  const { t, language: appLanguage, changeLanguage } = useLanguage();
  const [accountBusy, setAccountBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState('');
  const [language, setLanguage] = useState(appLanguage || 'en');
  const [newPassword, setNewPassword] = useState('');
  const [soundMyContacts, setSoundMyContacts] = useState(true);
  const [soundChatRequests, setSoundChatRequests] = useState(true);
  const [repeatUntilRead, setRepeatUntilRead] = useState(false);
  const [phoneCountryCode, setPhoneCountryCode] = useState('+44');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [emailNotifChat, setEmailNotifChat] = useState(true);
  const [emailNotifFromContactsChat, setEmailNotifFromContactsChat] = useState(true);
  const [emailNotifEmail, setEmailNotifEmail] = useState(true);
  const [emailNotifFromContactsEmail, setEmailNotifFromContactsEmail] = useState(true);
  const [emailNotifBonus, setEmailNotifBonus] = useState(true);
  const [emailNotifDigest, setEmailNotifDigest] = useState(true);

  const apply = (data: SettingsPayload) => {
    if (data.email) setEmail(data.email);
    if (data.language) setLanguage(data.language);
    if (data.sound) {
      setSoundMyContacts(data.sound.myContacts !== false);
      setSoundChatRequests(data.sound.chatRequests !== false);
      setRepeatUntilRead(!!data.sound.repeatUntilRead);
    }
    if (data.phone) {
      setPhoneCountryCode(data.phone.countryCode || '+44');
      setPhoneNumber(data.phone.number || '');
    }
    if (data.emailNotifications) {
      const n = data.emailNotifications;
      setEmailNotifChat(n.newMessageInChat !== false);
      setEmailNotifFromContactsChat(n.newMessageFromContactInChat !== false);
      setEmailNotifEmail(n.newEmailFromUser !== false);
      setEmailNotifFromContactsEmail(n.newEmailFromContact !== false);
      setEmailNotifBonus(n.bonusCredits !== false);
      setEmailNotifDigest(n.activityDigest !== false);
    }
  };

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/api/settings');
      apply(data || {});
    } catch (e: any) {
      Alert.alert('Settings', e?.response?.data?.message || 'Could not load settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (extra: Record<string, unknown> = {}) => {
    setSaving(true);
    try {
      await api.put('/api/settings', {
        email,
        language,
        sound: {
          myContacts: soundMyContacts,
          chatRequests: soundChatRequests,
          repeatUntilRead,
        },
        phone: {
          countryCode: phoneCountryCode,
          number: phoneNumber,
        },
        emailNotifications: {
          newMessageInChat: emailNotifChat,
          newMessageFromContactInChat: emailNotifFromContactsChat,
          newEmailFromUser: emailNotifEmail,
          newEmailFromContact: emailNotifFromContactsEmail,
          bonusCredits: emailNotifBonus,
          activityDigest: emailNotifDigest,
        },
        ...extra,
      });
      if (language && language !== appLanguage) await changeLanguage(language);
      await refreshMe();
      Alert.alert('Saved', 'Settings updated');
      setNewPassword('');
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      Alert.alert('Password', 'Password must be at least 6 characters.');
      return;
    }
    await save({ newPassword });
  };

  const languageOptions = [
    ...SUPPORTED_LANGUAGES.map((l) => ({ label: l.label, value: l.value as string })),
    ...(language === 'en-uk' ? [{ label: 'English (UK)', value: 'en-uk' }] : []),
  ];

  const subscribed = hasActiveSubscription(user);

  /** Same as Cap SettingsModal "Manage account" — PUT /api/settings { manageAccountOption }. */
  const runManageAccount = async (
    option: 'hide-profile' | 'turn-off-email' | 'delete-profile',
    successMsg: string,
    signOut = false
  ) => {
    setAccountBusy(true);
    try {
      await api.put('/api/settings', { manageAccountOption: option });
      if (signOut) {
        await logout();
        return;
      }
      await refreshMe();
      Alert.alert('Done', successMsg);
      if (option === 'turn-off-email') {
        setEmailNotifChat(false);
        setEmailNotifFromContactsChat(false);
        setEmailNotifEmail(false);
        setEmailNotifFromContactsEmail(false);
        setEmailNotifBonus(false);
        setEmailNotifDigest(false);
      }
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Request failed. Please try again.');
    } finally {
      setAccountBusy(false);
    }
  };

  const confirmCancelSubscription = () => {
    Alert.alert(
      'Cancel subscription',
      'Your subscription will be cancelled and you will keep your remaining credits. Continue?',
      [
        { text: 'Keep subscription', style: 'cancel' },
        {
          text: 'Cancel subscription',
          style: 'destructive',
          onPress: async () => {
            setAccountBusy(true);
            try {
              await api.post('/api/credits/cancel-subscription');
              await refreshMe();
              Alert.alert('Subscription cancelled', 'Your subscription has been cancelled.');
            } catch (e: any) {
              Alert.alert(
                'Error',
                e?.response?.data?.message || 'Failed to cancel subscription. Please try again.'
              );
            } finally {
              setAccountBusy(false);
            }
          },
        },
      ]
    );
  };

  const confirmHideProfile = () =>
    Alert.alert(
      'Hide profile',
      'Other members will no longer see you in the Search list.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Hide profile',
          onPress: () => runManageAccount('hide-profile', 'Your profile is now hidden from search.'),
        },
      ]
    );

  const confirmTurnOffEmail = () =>
    Alert.alert('Turn off email notifications', 'Stop all notification emails from Vantage?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Turn off',
        onPress: () => runManageAccount('turn-off-email', 'Email notifications are turned off.'),
      },
    ]);

  const confirmDeleteProfile = () =>
    Alert.alert(
      'Delete profile',
      'This deactivates your account, cancels any subscription and signs you out. This cannot be undone from the app.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete profile',
          style: 'destructive',
          onPress: () => runManageAccount('delete-profile', '', true),
        },
      ]
    );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  const Toggle = ({
    label,
    value,
    onChange,
  }: {
    label: string;
    value: boolean;
    onChange: (v: boolean) => void;
  }) => (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.brand, false: colors.border }}
      />
    </View>
  );

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, layout.contentStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={colors.brand} />}
    >
      <Text style={styles.section}>Account</Text>
      <TextInput
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="Email"
        placeholderTextColor={colors.muted}
      />
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { flex: 0.35 }]}
          value={phoneCountryCode}
          onChangeText={setPhoneCountryCode}
          placeholder="+44"
          placeholderTextColor={colors.muted}
        />
        <TextInput
          style={[styles.input, { flex: 1 }]}
          value={phoneNumber}
          onChangeText={setPhoneNumber}
          keyboardType="phone-pad"
          placeholder="Phone number"
          placeholderTextColor={colors.muted}
        />
      </View>
      <SelectField
        fill={false}
        label={t('settings.language', 'Language')}
        value={language}
        options={languageOptions}
        onChange={setLanguage}
      />
      <Text style={styles.langNote}>
        {t('settings.languageOptionNote', 'Your option will be used on all platforms.')}
      </Text>

      <Text style={styles.section}>{t('settings.sound', 'Sound')}</Text>
      <View style={styles.card}>
        <Toggle label="My contacts" value={soundMyContacts} onChange={setSoundMyContacts} />
        <Toggle label="Chat requests" value={soundChatRequests} onChange={setSoundChatRequests} />
        <Toggle label="Repeat until read" value={repeatUntilRead} onChange={setRepeatUntilRead} />
      </View>

      <Text style={styles.section}>Email notifications</Text>
      <View style={styles.card}>
        <Toggle label="New chat messages" value={emailNotifChat} onChange={setEmailNotifChat} />
        <Toggle
          label="Chat from contacts"
          value={emailNotifFromContactsChat}
          onChange={setEmailNotifFromContactsChat}
        />
        <Toggle label="New emails" value={emailNotifEmail} onChange={setEmailNotifEmail} />
        <Toggle
          label="Email from contacts"
          value={emailNotifFromContactsEmail}
          onChange={setEmailNotifFromContactsEmail}
        />
        <Toggle label="Bonus credits" value={emailNotifBonus} onChange={setEmailNotifBonus} />
        <Toggle label="Activity digest" value={emailNotifDigest} onChange={setEmailNotifDigest} />
      </View>

      <Text style={styles.section}>Change password</Text>
      <PasswordInput
        containerStyle={{ borderRadius: radii.md, backgroundColor: colors.card }}
        value={newPassword}
        onChangeText={setNewPassword}
        placeholder="New password (min 6)"
      />
      <BrandButton title="Update password" onPress={changePassword} busy={saving} />

      <BrandButton
        title="Save settings"
        onPress={() => save()}
        busy={saving}
        style={{ marginTop: 12 }}
      />

      <Text style={[styles.section, { marginTop: 24 }]}>Manage account</Text>
      <View style={styles.card}>
        <ManageRow
          label="Hide profile"
          hint="Other members will no longer see you in the Search list."
          onPress={confirmHideProfile}
          disabled={accountBusy}
        />
        <ManageRow
          label="Turn off email notifications"
          onPress={confirmTurnOffEmail}
          disabled={accountBusy}
        />
        {subscribed ? (
          <ManageRow
            label="Cancel subscription"
            hint="You keep your remaining credits."
            onPress={confirmCancelSubscription}
            disabled={accountBusy}
            destructive
          />
        ) : null}
        <ManageRow
          label="Delete profile"
          hint="Deactivates your account and signs you out."
          onPress={confirmDeleteProfile}
          disabled={accountBusy}
          destructive
        />
      </View>

      <Pressable
        style={styles.danger}
        onPress={() =>
          Alert.alert('Sign out', 'Sign out of this device?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Sign out', style: 'destructive', onPress: logout },
          ])
        }
      >
        <Text style={styles.dangerText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

function ManageRow({
  label,
  hint,
  onPress,
  disabled,
  destructive,
}: {
  label: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
}) {
  return (
    <Pressable
      style={[styles.manageRow, disabled && { opacity: 0.5 }]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text style={[styles.manageLabel, destructive && { color: colors.danger }]}>{label}</Text>
      {hint ? <Text style={styles.manageHint}>{hint}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  manageRow: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  manageLabel: { color: colors.text, fontWeight: '600' },
  manageHint: { color: colors.muted, fontSize: 12, marginTop: 2 },
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingTop: spacing.screen, paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  section: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 8,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
    overflow: 'hidden',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  toggleLabel: { color: colors.text, flex: 1, paddingRight: 12, fontWeight: '500' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: colors.text,
    marginBottom: 10,
  },
  row: { flexDirection: 'row', gap: 8 },
  langNote: { color: colors.muted, fontSize: 12, marginTop: -4, marginBottom: 10 },
  danger: { marginTop: 24, alignItems: 'center', padding: 12 },
  dangerText: { color: colors.danger, fontWeight: '700' },
});
