import { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Profile } from '../types';
import { BrandButton } from './BrandButton';
import { GenderPicker } from './GenderPicker';
import { PasswordInput } from './PasswordInput';
import { SelectField } from './SelectField';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { colors, radii } from '../theme';

const REQUIRED_GALLERY_PHOTOS = 2;
const PHOTO_SLOT_COUNT = 1 + REQUIRED_GALLERY_PHOTOS;

const INTERESTS = [
  'Lying on the beach',
  'Camping',
  'Dancing',
  'Fishing & Hunting',
  'Hockey',
  'Music & Concerts',
  'Sailing',
  'Travelling',
  'Biking',
  'Cars',
  'Diving',
  'Games',
  'Movies',
  'Nature',
  'Shopping',
  'Watching TV',
  'Reading books',
  'Cooking',
  'Fashion',
  'Hobbies & Crafts',
  'Museums & Art',
  'Party & Night Clubs',
  'Sports',
  'Meditation & Yoga',
];

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

type LocalPhoto = { uri: string; name: string; type: string } | null;

type FormState = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  gender: string;
  seeking: string;
  birthday: { month: string; day: string; year: string };
  hometown: string;
  bio: string;
  idealPartner: string;
  interests: string[];
  photos: LocalPhoto[];
};

type Props = {
  completeProfileOnly?: boolean;
  initialProfile?: Profile | null;
  prefilledEmail?: string;
  prefilledFirstName?: string;
  onComplete?: () => void;
  onGoLogin?: () => void;
  /** Called when Back is pressed on the first wizard step. */
  onBackFromStart?: () => void;
};

function emptyForm(prefill?: { email?: string; firstName?: string }): FormState {
  return {
    email: prefill?.email || '',
    password: '',
    firstName: prefill?.firstName || '',
    lastName: '',
    gender: '',
    seeking: '',
    birthday: { month: '', day: '', year: '' },
    hometown: '',
    bio: '',
    idealPartner: '',
    interests: [],
    photos: Array(PHOTO_SLOT_COUNT).fill(null),
  };
}

function photoUrlFromProfile(p: any): string | null {
  if (!p) return null;
  return typeof p === 'string' ? p : p.url || null;
}

export function RegistrationWizard({
  completeProfileOnly = false,
  initialProfile = null,
  prefilledEmail = '',
  prefilledFirstName = '',
  onComplete,
  onGoLogin,
  onBackFromStart,
}: Props) {
  const layout = useResponsiveLayout();
  const { loginWithToken, refreshMe, logout } = useAuth();
  const [step, setStep] = useState(completeProfileOnly ? 1 : 0);
  const [form, setForm] = useState(() =>
    emptyForm({ email: prefilledEmail, firstName: prefilledFirstName })
  );
  const [existingPhotos, setExistingPhotos] = useState<{
    profile: string | null;
    gallery: string[];
  }>({ profile: null, gallery: [] });
  const [loading, setLoading] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [error, setError] = useState('');
  const [emailError, setEmailError] = useState('');

  const days = useMemo(() => Array.from({ length: 31 }, (_, i) => i + 1), []);
  const years = useMemo(
    () => Array.from({ length: 100 }, (_, i) => new Date().getFullYear() - 18 - i),
    []
  );

  useEffect(() => {
    if (completeProfileOnly) return;
    if (!prefilledEmail && !prefilledFirstName) return;
    setForm((prev) => ({
      ...prev,
      email: prefilledEmail || prev.email,
      firstName: prefilledFirstName || prev.firstName,
    }));
  }, [completeProfileOnly, prefilledEmail, prefilledFirstName]);

  useEffect(() => {
    if (!completeProfileOnly || !initialProfile) return;
    const loc = initialProfile.location || {};
    const city = loc.city || '';
    const country = loc.country || '';
    const hometown = city && country ? `${city}, ${country}` : city || country || '';
    const prefs = initialProfile.preferences || {};
    setForm((prev) => ({
      ...prev,
      lastName: (initialProfile as any).lastName || prev.lastName,
      gender: initialProfile.gender || prev.gender,
      seeking: (prefs as any).lookingFor || prev.seeking,
      hometown: hometown || prev.hometown,
      bio: initialProfile.bio || prev.bio,
      idealPartner: (prefs as any).description || prev.idealPartner,
      interests: Array.isArray(initialProfile.interests)
        ? initialProfile.interests.map(String)
        : prev.interests,
    }));
    const serverPhotos = Array.isArray(initialProfile.photos) ? initialProfile.photos : [];
    const profileUrl = serverPhotos.length ? photoUrlFromProfile(serverPhotos[0]) : null;
    const galleryUrls = serverPhotos.slice(1).map(photoUrlFromProfile).filter(Boolean) as string[];
    setExistingPhotos({ profile: profileUrl, gallery: galleryUrls });
  }, [completeProfileOnly, initialProfile]);

  useEffect(() => {
    if (step !== 1) return;
    api
      .get('/api/auth/location')
      .then((res) => {
        const city = String(res.data?.city || '').trim();
        const country = String(res.data?.country || '').trim();
        if (city && country && city !== 'Unknown' && country !== 'Unknown') {
          setForm((prev) => ({
            ...prev,
            hometown: prev.hometown || `${city}, ${country}`,
          }));
        }
      })
      .catch(() => {});
  }, [step]);

  const setField = (key: keyof FormState, value: any) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const setBirthday = (part: 'month' | 'day' | 'year', value: string) => {
    setForm((prev) => ({
      ...prev,
      birthday: { ...prev.birthday, [part]: value },
    }));
  };

  const toggleInterest = (interest: string) => {
    setForm((prev) => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter((i) => i !== interest)
        : [...prev.interests, interest],
    }));
  };

  const calculateAge = () => {
    const { year, month, day } = form.birthday;
    if (!year || !month || !day) return null;
    const birthDate = new Date(Number(year), Number(month) - 1, Number(day));
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const md = today.getMonth() - birthDate.getMonth();
    if (md < 0 || (md === 0 && today.getDate() < birthDate.getDate())) age -= 1;
    return age;
  };

  const buildBirthDateIso = () => {
    const { year, month, day } = form.birthday;
    if (!year || !month || !day) return null;
    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };

  const registrationPhotosComplete = () => {
    const newProfile = form.photos?.[0];
    const newGallery = (form.photos || []).slice(1).filter(Boolean);
    const hasProfile = Boolean(existingPhotos.profile) || Boolean(newProfile);
    const galleryCount = existingPhotos.gallery.length + newGallery.length;
    return hasProfile && galleryCount >= REQUIRED_GALLERY_PHOTOS;
  };

  const pickPhoto = async (slotIndex: number) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Photos', 'Please allow photo library access to upload profile pictures.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    const asset = result.assets[0];
    const name = asset.fileName || `photo-${slotIndex + 1}.jpg`;
    const type = asset.mimeType || 'image/jpeg';
    setForm((prev) => {
      const photos = [...prev.photos];
      photos[slotIndex] = { uri: asset.uri, name, type };
      return { ...prev, photos };
    });
    if (slotIndex === 0) {
      setExistingPhotos((prev) => ({ ...prev, profile: null }));
    }
  };

  const removePhoto = (slotIndex: number) => {
    setForm((prev) => {
      const photos = [...prev.photos];
      photos[slotIndex] = null;
      return { ...prev, photos };
    });
  };

  const uploadRegistrationPhotos = async (photos: LocalPhoto[]) => {
    const profileFile = photos?.[0];
    const galleryFiles = (photos || []).slice(1).filter(Boolean) as NonNullable<LocalPhoto>[];

    if (profileFile) {
      const fd = new FormData();
      fd.append('photo', {
        uri: profileFile.uri,
        name: profileFile.name,
        type: profileFile.type,
      } as any);
      await api.post('/api/profiles/me/photos', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    }

    for (let i = 0; i < galleryFiles.length; i += 1) {
      const file = galleryFiles[i];
      const fd = new FormData();
      fd.append('photo', {
        uri: file.uri,
        name: file.name || `gallery-${i + 1}.jpg`,
        type: file.type || 'image/jpeg',
      } as any);
      await api.post('/api/profiles/me/photos/add', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    }
  };

  const checkEmailExists = async (email: string) => {
    if (!email || !email.includes('@')) {
      return { exists: false, registrationComplete: false };
    }
    try {
      setCheckingEmail(true);
      setEmailError('');
      const { data } = await api.post('/api/auth/check-email', { email });
      return {
        exists: !!data?.exists,
        registrationComplete: data?.registrationComplete !== false,
      };
    } catch {
      return { exists: false, registrationComplete: false };
    } finally {
      setCheckingEmail(false);
    }
  };

  const validateStep = async (s: number) => {
    switch (s) {
      case 0: {
        if (!form.email.trim() || !form.password) {
          setError('Please enter email and password');
          return false;
        }
        if (form.password.length < 6) {
          setError('Password must be at least 6 characters');
          return false;
        }
        const emailCheck = await checkEmailExists(form.email.trim());
        if (emailCheck.exists && emailCheck.registrationComplete) {
          setEmailError(
            'This email is already registered. Please log in instead, or use a different email.'
          );
          return false;
        }
        if (emailCheck.exists && !emailCheck.registrationComplete) {
          setEmailError(
            'You already started with this email — continue below to finish your profile.'
          );
        }
        return true;
      }
      case 1: {
        if (!form.firstName.trim() || !form.gender || !form.seeking) {
          setError('Please fill in name, gender, and who you are seeking');
          return false;
        }
        if (!form.birthday.month || !form.birthday.day || !form.birthday.year) {
          setError('Please select your birthday');
          return false;
        }
        const age = calculateAge();
        if (age == null || age < 18) {
          setError('You must be 18 or older to register');
          return false;
        }
        return true;
      }
      case 5:
        if (!registrationPhotosComplete()) {
          setError('Please add your profile photo and 2 gallery photos to continue');
          return false;
        }
        return true;
      default:
        return true;
    }
  };

  const buildProfilePayload = (age: number, birthDateIso: string | null) => ({
    firstName: form.firstName.trim(),
    lastName: form.lastName || '',
    age,
    gender: form.gender,
    bio: form.bio || null,
    preferences: {
      lookingFor: form.seeking,
      description: form.idealPartner || '',
    },
    interests: form.interests,
    lifestyle: birthDateIso ? { birthDate: birthDateIso } : {},
    location: {
      city: form.hometown.split(',')[0]?.trim() || '',
      country: form.hometown.split(',')[1]?.trim() || '',
    },
  });

  const finalizeProfileAndComplete = async (age: number, birthDateIso: string | null) => {
    if (!registrationPhotosComplete()) {
      throw new Error('Please add your profile photo and 2 gallery photos to continue');
    }
    await api.put('/api/profiles/me', buildProfilePayload(age, birthDateIso));
    if ((form.photos || []).some(Boolean)) {
      await uploadRegistrationPhotos(form.photos);
    }
    await api.put('/api/auth/me/registration-complete');
    await refreshMe();
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      const age = calculateAge();
      const birthDateIso = buildBirthDateIso();
      if (age == null) {
        setError('Please select a valid birthday');
        return;
      }

      if (completeProfileOnly) {
        await finalizeProfileAndComplete(age, birthDateIso);
        onComplete?.();
        return;
      }

      const { data } = await api.post('/api/auth/register', {
        email: form.email.trim(),
        password: form.password,
        firstName: form.firstName.trim(),
        lastName: form.lastName || '',
        age,
        gender: form.gender,
        bio: form.bio,
        preferences: {
          lookingFor: form.seeking,
          description: form.idealPartner,
        },
        interests: form.interests,
        lifestyle: birthDateIso ? { birthDate: birthDateIso } : {},
        location: {
          city: form.hometown.split(',')[0]?.trim() || form.hometown.trim(),
          country: form.hometown.split(',')[1]?.trim() || '',
        },
      });

      if (!data?.token) {
        setError(data?.message || 'Registration failed');
        return;
      }
      // Temporarily sign in so profile/photos/complete APIs work, then sign out
      // so the user lands on Login — same “register then sign in” flow as web.
      await loginWithToken(data.token, data);
      await finalizeProfileAndComplete(age, birthDateIso);
      await logout();
      Alert.alert(
        'Thanks for registering!',
        'Your account is ready. Please log in with your email and password.',
        [
          {
            text: 'Log in',
            onPress: () => {
              onGoLogin?.();
              onComplete?.();
            },
          },
        ]
      );
    } catch (err: any) {
      const data = err?.response?.data;
      const firstValidation =
        Array.isArray(data?.errors) && data.errors.length > 0
          ? data.errors[0].msg || data.errors[0].message
          : null;
      setError(
        data?.message ||
          firstValidation ||
          err?.message ||
          (completeProfileOnly ? 'Failed to save profile' : 'Registration failed')
      );
    } finally {
      setLoading(false);
    }
  };

  const handleNext = async () => {
    setError('');
    setEmailError('');
    const ok = await validateStep(step);
    if (!ok) return;
    if (step < 5) setStep(step + 1);
    else await handleSubmit();
  };

  const handleBack = () => {
    const firstStep = completeProfileOnly ? 1 : 0;
    if (step <= firstStep) {
      onBackFromStart?.();
      return;
    }
    setStep(step - 1);
    setError('');
  };

  const canShowBack =
    step > (completeProfileOnly ? 1 : 0) || Boolean(onBackFromStart);

  const handleSkip = () => {
    if (step >= 2 && step < 5) setStep(step + 1);
  };

  const stepTitle =
    [
      'Create account',
      'About you',
      'About you details',
      'Ideal partner',
      'Your interests',
      'Add photos',
    ][step] || 'Register';

  const nextLabel = loading
    ? completeProfileOnly
      ? 'Saving…'
      : 'Registering…'
    : checkingEmail
      ? 'Checking…'
      : step === 5
        ? completeProfileOnly
          ? 'Complete profile'
          : 'Complete registration'
        : 'Next';

  const renderPhotoSlot = (slotIndex: number, label: string, existingUrl?: string | null) => {
    const local = form.photos[slotIndex];
    const preview = local?.uri || existingUrl || null;
    return (
      <View style={styles.photoSlot} key={slotIndex}>
        <Text style={styles.photoLabel}>{label}</Text>
        <Pressable style={styles.photoBox} onPress={() => pickPhoto(slotIndex)}>
          {preview ? (
            <Image source={{ uri: preview }} style={styles.photoImg} contentFit="cover" />
          ) : (
            <Text style={styles.photoHint}>Tap to add</Text>
          )}
        </Pressable>
        {local ? (
          <Pressable onPress={() => removePhoto(slotIndex)}>
            <Text style={styles.photoRemove}>Remove</Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <View style={styles.stepBody}>
            <Text style={styles.fieldLabel}>Email</Text>
            <TextInput
              style={[styles.input, !!emailError && styles.inputError]}
              placeholder="Enter your email"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={form.email}
              onChangeText={(v) => {
                setField('email', v);
                setEmailError('');
              }}
            />
            {!!emailError && <Text style={styles.errorText}>{emailError}</Text>}
            {checkingEmail && <Text style={styles.hint}>Checking email availability…</Text>}

            <Text style={styles.fieldLabel}>Password (min 6 characters)</Text>
            <PasswordInput
              containerStyle={{ borderRadius: radii.md, marginBottom: 8 }}
              placeholder="Create a password"
              value={form.password}
              onChangeText={(v) => setField('password', v)}
            />
          </View>
        );
      case 1:
        return (
          <View style={styles.stepBody}>
            <Text style={styles.fieldLabel}>Name or nickname</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your name"
              placeholderTextColor={colors.muted}
              value={form.firstName}
              onChangeText={(v) => setField('firstName', v)}
            />

            <View style={styles.genderPair}>
              <GenderPicker
                compact
                label="I am a:"
                value={form.gender}
                onChange={(g) => setField('gender', g)}
              />
              <GenderPicker
                compact
                label="Seeking a:"
                value={form.seeking}
                onChange={(g) => setField('seeking', g)}
              />
            </View>

            <Text style={styles.fieldLabel}>Birthday</Text>
            <View style={styles.birthdayRow}>
              <SelectField
                placeholder="Month"
                value={form.birthday.month}
                onChange={(v) => setBirthday('month', v)}
                options={MONTHS.map((m, idx) => ({ label: m, value: String(idx + 1) }))}
              />
              <SelectField
                placeholder="Day"
                value={form.birthday.day}
                onChange={(v) => setBirthday('day', v)}
                options={days.map((d) => ({ label: String(d), value: String(d) }))}
              />
              <SelectField
                placeholder="Year"
                value={form.birthday.year}
                onChange={(v) => setBirthday('year', v)}
                options={years.map((y) => ({ label: String(y), value: String(y) }))}
              />
            </View>

            <Text style={styles.fieldLabel}>Hometown</Text>
            <TextInput
              style={styles.input}
              placeholder="City, Country"
              placeholderTextColor={colors.muted}
              value={form.hometown}
              onChangeText={(v) => setField('hometown', v)}
            />
          </View>
        );
      case 2:
        return (
          <View style={styles.stepBody}>
            <Text style={styles.example}>
              E.g. Hello, I&apos;m looking for a companion. Someone with a big personality but able
              to give me plenty of attention too.
            </Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Some interesting details about me…"
              placeholderTextColor={colors.muted}
              multiline
              value={form.bio}
              onChangeText={(v) => setField('bio', v)}
            />
          </View>
        );
      case 3:
        return (
          <View style={styles.stepBody}>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="A few words about your ideal partner"
              placeholderTextColor={colors.muted}
              multiline
              value={form.idealPartner}
              onChangeText={(v) => setField('idealPartner', v)}
            />
          </View>
        );
      case 4:
        return (
          <View style={styles.interestsWrap}>
            {INTERESTS.map((interest) => {
              const active = form.interests.includes(interest);
              return (
                <Pressable
                  key={interest}
                  style={[styles.interestChip, active && styles.interestChipActive]}
                  onPress={() => toggleInterest(interest)}
                >
                  <Text style={[styles.interestText, active && styles.interestTextActive]}>
                    {interest}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        );
      case 5:
        return (
          <View style={styles.stepBody}>
            <Text style={styles.hint}>
              Add 1 profile photo and 2 gallery photos (required).
            </Text>
            {renderPhotoSlot(0, 'Profile photo', existingPhotos.profile)}
            {renderPhotoSlot(1, 'Gallery photo 1', existingPhotos.gallery[0])}
            {renderPhotoSlot(2, 'Gallery photo 2', existingPhotos.gallery[1])}
          </View>
        );
      default:
        return null;
    }
  };

  const dots = completeProfileOnly ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5];

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingHorizontal: layout.pad,
            paddingBottom: 40 + Math.max(layout.insets.bottom, 0),
            width: '100%',
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.title, { fontSize: layout.font.title }]}>{stepTitle}</Text>

        <View style={styles.dots}>
          {dots.map((d) => (
            <View key={d} style={[styles.dot, d === step && styles.dotActive]} />
          ))}
        </View>

        {renderStep()}

        {!!error && <Text style={styles.errorText}>{error}</Text>}

        <View style={styles.actions}>
          {canShowBack ? (
            <Pressable style={styles.secondaryBtn} onPress={handleBack} disabled={loading}>
              <Text style={styles.secondaryText}>Back</Text>
            </Pressable>
          ) : null}
          {step >= 2 && step < 5 ? (
            <Pressable style={styles.secondaryBtn} onPress={handleSkip} disabled={loading}>
              <Text style={styles.secondaryText}>Skip</Text>
            </Pressable>
          ) : null}
        </View>

        <BrandButton
          title={nextLabel}
          onPress={handleNext}
          busy={loading || checkingEmail}
          style={{ marginTop: 8 }}
        />

        {!completeProfileOnly && onGoLogin ? (
          <Pressable onPress={onGoLogin} style={{ marginTop: 16 }}>
            <Text style={styles.loginLink}>Already have an account? Log in</Text>
          </Pressable>
        ) : null}

        {loading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={colors.brand} />
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingTop: 20, flexGrow: 1 },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 12,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 18,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  dotActive: { backgroundColor: colors.brand, width: 18 },
  stepBody: { gap: 4 },
  fieldLabel: {
    color: colors.muted,
    fontWeight: '600',
    fontSize: 13,
    marginTop: 8,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
    color: colors.text,
    marginBottom: 8,
  },
  inputError: { borderColor: colors.danger },
  textArea: { minHeight: 140, textAlignVertical: 'top' },
  example: {
    color: colors.muted,
    fontStyle: 'italic',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  genderPair: { flexDirection: 'row', gap: 10, marginVertical: 8 },
  birthdayRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  interestsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  interestChip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    borderRadius: radii.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  interestChipActive: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
  },
  interestText: { color: colors.text, fontSize: 12, fontWeight: '600' },
  interestTextActive: { color: '#fff' },
  photoSlot: { marginBottom: 14 },
  photoLabel: { fontWeight: '700', color: colors.text, marginBottom: 6 },
  photoBox: {
    height: 160,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.bgMuted,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoImg: { width: '100%', height: '100%' },
  photoHint: { color: colors.muted, fontWeight: '600' },
  photoRemove: {
    marginTop: 6,
    color: colors.danger,
    fontWeight: '600',
    fontSize: 13,
  },
  hint: { color: colors.muted, fontSize: 13, marginBottom: 8 },
  errorText: { color: colors.danger, marginTop: 8, marginBottom: 4 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  secondaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: colors.bgMuted,
  },
  secondaryText: { color: colors.text, fontWeight: '700' },
  loginLink: { textAlign: 'center', color: colors.brand, fontWeight: '700' },
  loadingRow: { marginTop: 12, alignItems: 'center' },
});
