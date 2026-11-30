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
import { BrandButton } from '../components/BrandButton';
import { colors, radii, spacing } from '../theme';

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
  const { refreshMe, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState('');
  const [language, setLanguage] = useState('en');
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
      contentContainerStyle={styles.content}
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
      <TextInput
        style={styles.input}
        value={language}
        onChangeText={setLanguage}
        placeholder="Language (en)"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
      />

      <Text style={styles.section}>Sound</Text>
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
      <TextInput
        style={styles.input}
        value={newPassword}
        onChangeText={setNewPassword}
        secureTextEntry
        placeholder="New password (min 6)"
        placeholderTextColor={colors.muted}
      />
      <BrandButton title="Update password" onPress={changePassword} busy={saving} />

      <BrandButton
        title="Save settings"
        onPress={() => save()}
        busy={saving}
        style={{ marginTop: 12 }}
      />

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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.screen, paddingBottom: 48 },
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
  danger: { marginTop: 24, alignItems: 'center', padding: 12 },
  dangerText: { color: colors.danger, fontWeight: '700' },
});
