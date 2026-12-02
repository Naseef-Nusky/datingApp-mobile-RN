import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { AppIcon } from './AppIcon';
import { BrandButton } from './BrandButton';
import { SelectField } from './SelectField';
import { colors, radii } from '../theme';
import { photoUrl, type Profile } from '../types';
import type { AppStackParamList } from '../navigation/types';
import { AGE_OPTIONS } from '../utils/browseFilters';
import { CONTACT_INFO_WARNING, hasBlockedContactInfo, isContactInfoBlockedError } from '../utils/contactInfoBlock';
import { ensureServiceAccess, handleCreditsError } from '../utils/creditsAccess';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Called after a successful mingle with the profiles that received the message. */
  onSuccess?: (profiles: Profile[]) => void;
};

type MingleGender = 'female' | 'male' | 'both';

const GENDER_OPTIONS: { label: string; value: MingleGender }[] = [
  { label: 'Women', value: 'female' },
  { label: 'Men', value: 'male' },
  { label: 'Men or Women', value: 'both' },
];

const ageOptions = AGE_OPTIONS.map((a) => ({ label: String(a), value: String(a) }));

/** Port of Cap LetsMingleModal — POST /api/messages/mingle { gender, ageMin, ageMax, message }. */
export function LetsMingleModal({ visible, onClose, onSuccess }: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const insets = useSafeAreaInsets();
  const { refreshMe } = useAuth();
  const [gender, setGender] = useState<MingleGender>('female');
  const [ageMin, setAgeMin] = useState('20');
  const [ageMax, setAgeMax] = useState('35');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<Profile[] | null>(null);

  useEffect(() => {
    if (!visible) return;
    setSending(false);
    setError('');
    setSent(null);
    let cancelled = false;
    // Pre-fill from the member's saved preferences (same as Cap).
    (async () => {
      try {
        const { data } = await api.get('/api/profiles/me');
        const prefs = data?.preferences;
        if (cancelled || !prefs) return;
        const lf = String(prefs.lookingFor || prefs.seeking || '').toLowerCase();
        if (lf === 'male' || lf === 'female' || lf === 'both') setGender(lf);
        const min = prefs.ageRange?.min;
        const max = prefs.ageRange?.max;
        if (min) setAgeMin(String(Math.max(18, Math.min(67, Number(min)))));
        if (max) setAgeMax(String(Math.max(18, Math.min(67, Number(max)))));
      } catch {
        /* keep defaults */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible]);

  /** Close the sheet before leaving for Credits so it is not left open behind the screen. */
  const creditsNav = {
    navigate: (...args: any[]) => {
      onClose();
      (navigation.navigate as (...a: any[]) => void)(...args);
    },
  };

  const close = () => {
    if (sending) return;
    onClose();
  };

  const submit = async () => {
    const text = message.trim();
    if (!text) {
      setError('Please enter a message');
      return;
    }
    if (hasBlockedContactInfo(text)) {
      setError(CONTACT_INFO_WARNING);
      return;
    }
    const min = Number(ageMin);
    const max = Number(ageMax);
    if (min > max) {
      setError('Minimum age cannot be higher than maximum age.');
      return;
    }

    setSending(true);
    setError('');
    try {
      if (!(await ensureServiceAccess(creditsNav, '/api/credits/mingle-access'))) {
        return;
      }
      const { data } = await api.post('/api/messages/mingle', {
        gender,
        ageMin: min,
        ageMax: max,
        message: text,
      });
      if (data?.success) {
        const matched: Profile[] = Array.isArray(data.matchedProfiles) ? data.matchedProfiles : [];
        setSent(matched);
        setMessage('');
        // Cap syncCreditsAfterAction — refresh balance after mingle charge.
        await refreshMe().catch(() => {});
        onSuccess?.(matched);
      } else {
        setError(data?.message || 'Failed to send mingle requests');
      }
    } catch (e: any) {
      if (isContactInfoBlockedError(e)) {
        setError(CONTACT_INFO_WARNING);
      } else if (handleCreditsError(creditsNav, e, "Let's mingle")) {
        setError('');
      } else {
        setError(e?.response?.data?.message || e?.message || 'Failed to send mingle requests');
      }
    } finally {
      setSending(false);
    }
  };

  const genderLabel = GENDER_OPTIONS.find((g) => g.value === gender)?.label || 'Women';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.backdrop} onPress={close}>
          <Pressable
            style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 14) }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.header}>
              <Text style={styles.title}>Let’s mingle</Text>
              <Pressable onPress={close} hitSlop={8}>
                <AppIcon name="times" size={18} color={colors.muted} />
              </Pressable>
            </View>

            {sent ? (
              <View>
                <Text style={styles.successTitle}>Success!</Text>
                <Text style={styles.hint}>
                  {sent.length > 0
                    ? 'These people received your message. As soon as they answer you’ll see it in Chat Requests.'
                    : 'No matching members were found for those preferences. Try widening the age range.'}
                </Text>
                <View style={styles.avatars}>
                  {sent.slice(0, 6).map((p, i) => {
                    const img = photoUrl(p);
                    return img ? (
                      <Image
                        key={String(p.userId || p.id || i)}
                        source={{ uri: img }}
                        style={styles.avatar}
                        contentFit="cover"
                      />
                    ) : (
                      <View key={String(p.userId || p.id || i)} style={[styles.avatar, styles.avatarFallback]}>
                        <Text style={styles.avatarInitial}>{(p.firstName || '?')[0]}</Text>
                      </View>
                    );
                  })}
                </View>
                <BrandButton
                  title="Let’s mingle again"
                  onPress={() => {
                    setSent(null);
                    setError('');
                  }}
                  style={{ marginBottom: 10 }}
                />
                <BrandButton title="Done" variant="secondary" onPress={onClose} />
              </View>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <Text style={styles.hint}>
                  Send one message to several members at once. Replies show up in Chat Requests.
                </Text>
                <Text style={styles.summary}>
                  I’m looking for a mingle with{' '}
                  <Text style={styles.summaryStrong}>
                    {genderLabel}, {ageMin} – {ageMax}
                  </Text>
                </Text>

                <SelectField
                  fill={false}
                  label="Gender"
                  value={gender}
                  options={GENDER_OPTIONS}
                  onChange={(v) => setGender(v as MingleGender)}
                />
                <Text style={styles.label}>Age range</Text>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <SelectField fill={false} value={ageMin} options={ageOptions} onChange={setAgeMin} />
                  </View>
                  <Text style={styles.dash}>–</Text>
                  <View style={styles.flex}>
                    <SelectField fill={false} value={ageMax} options={ageOptions} onChange={setAgeMax} />
                  </View>
                </View>

                <Text style={styles.label}>Your message</Text>
                <TextInput
                  style={styles.textarea}
                  value={message}
                  onChangeText={(v) => {
                    setMessage(v);
                    if (error) setError('');
                  }}
                  placeholder="Hey there! Ready to find someone who's as serious about love as they are about having fun together!"
                  placeholderTextColor={colors.muted}
                  multiline
                  maxLength={1000}
                  textAlignVertical="top"
                />

                {!!error && <Text style={styles.error}>{error}</Text>}

                {sending ? (
                  <ActivityIndicator color={colors.brand} style={{ marginBottom: 8 }} />
                ) : null}
                <BrandButton
                  title="Let’s mingle"
                  onPress={submit}
                  busy={sending}
                  disabled={sending || !message.trim()}
                />
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: 16,
    paddingTop: 14,
    maxHeight: '92%',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 18, marginBottom: 12 },
  summary: { color: colors.text, marginBottom: 12 },
  summaryStrong: { fontWeight: '700', color: colors.brand },
  label: { color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dash: { color: colors.muted, fontSize: 16, paddingTop: 12 },
  textarea: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: 12,
    color: colors.text,
    marginBottom: 12,
  },
  error: {
    color: colors.danger,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: radii.sm,
    padding: 10,
    marginBottom: 12,
    fontSize: 13,
  },
  successTitle: { fontSize: 22, fontWeight: '800', color: colors.text, textAlign: 'center', marginBottom: 8 },
  avatars: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginBottom: 18 },
  avatar: { width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: colors.white },
  avatarFallback: { backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { color: colors.brand, fontWeight: '800', fontSize: 20 },
});
