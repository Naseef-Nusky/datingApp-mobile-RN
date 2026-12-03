import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  TextInput,
  Pressable,
  Alert,
  Modal,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { api } from '../api/client';
import { AppIcon } from '../components/AppIcon';
import { BrandButton } from '../components/BrandButton';
import { SelectField } from '../components/SelectField';
import { useAuth } from '../context/AuthContext';
import { photoUrl, type Profile } from '../types';
import { normalizeLifestyle, normalizePreferences } from '../utils/profileDetails';
import {
  AGE_OPTIONS,
  BODY_TYPE_OPTIONS,
  EDUCATION_OPTIONS,
  EYES_OPTIONS,
  HAIR_OPTIONS,
  HEIGHT_OPTIONS,
  INTEREST_OPTIONS,
  LANGUAGE_OPTIONS,
  RELATIONSHIP_OPTIONS,
  YES_NO_SOMETIMES,
  toOptions,
} from '../utils/browseFilters';
import { chooseImageSource, type ChatUploadFile } from '../utils/chatMedia';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { colors, radii } from '../theme';

type PhotoItem = string | { url?: string; isPublic?: boolean };

const ageOptions = AGE_OPTIONS.map((a) => ({ label: String(a), value: String(a) }));
const LOOKING_FOR = [
  { label: 'Men', value: 'male' },
  { label: 'Women', value: 'female' },
  { label: 'Both', value: 'both' },
];
const KIDS_OPTIONS = [
  { label: 'Not set', value: '' },
  { label: 'Yes', value: 'Yes' },
  { label: 'No', value: 'No' },
];

type WishlistEntry = { productId: string; name: string; imageUrl: string };
type WishlistCategory = { id: string; name: string; slug?: string };
type WishlistProduct = {
  id: string;
  categoryId?: string;
  name: string;
  imageUrl?: string;
  category?: { id: string };
};

function coverUrlOf(c: unknown): string {
  if (!c) return '';
  if (typeof c === 'string') return c;
  return (c as { url?: string }).url || '';
}

function toWishlistEntries(list: unknown): WishlistEntry[] {
  if (!Array.isArray(list)) return [];
  return list.map((item: any) => ({
    productId: String(item?.productId || item?.id || ''),
    name: item?.name || item?.item || '',
    imageUrl: item?.imageUrl || '',
  }));
}

function urlOf(p: PhotoItem) {
  return typeof p === 'string' ? p : p?.url || '';
}

function toggle(list: string[], v: string) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export function MyProfileScreen() {
  const layout = useResponsiveLayout();
  const { user, refreshMe } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const insets = useSafeAreaInsets();
  const [coverPhoto, setCoverPhoto] = useState('');
  const [coverBusy, setCoverBusy] = useState(false);
  const [wishlist, setWishlist] = useState<WishlistEntry[]>([]);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [wishlistDraft, setWishlistDraft] = useState<WishlistEntry[]>([]);
  const [wishlistTab, setWishlistTab] = useState<string>('wishlist');
  const [wishlistCatalog, setWishlistCatalog] = useState<{
    categories: WishlistCategory[];
    products: WishlistProduct[];
  }>({ categories: [], products: [] });
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [wishlistSaving, setWishlistSaving] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [bio, setBio] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [newInterest, setNewInterest] = useState('');
  const [lookingFor, setLookingFor] = useState('');
  const [ageMin, setAgeMin] = useState('20');
  const [ageMax, setAgeMax] = useState('35');
  const [lookingDesc, setLookingDesc] = useState('');
  const [work, setWork] = useState('');
  const [education, setEducation] = useState('');
  const [relationship, setRelationship] = useState('');
  const [haveKids, setHaveKids] = useState('');
  const [smoke, setSmoke] = useState('');
  const [drink, setDrink] = useState('');
  const [height, setHeight] = useState('');
  const [bodyType, setBodyType] = useState('');
  const [eyes, setEyes] = useState('');
  const [hair, setHair] = useState('');
  const [languages, setLanguages] = useState<string[]>([]);

  const hydrate = useCallback((p: any) => {
    setProfile(p);
    setCoverPhoto(coverUrlOf(p?.coverPhoto));
    setWishlist(toWishlistEntries(p?.wishlist));
    setFirstName(p?.firstName || '');
    setLastName(p?.lastName || '');
    setBio(p?.bio || '');
    setInterests(Array.isArray(p?.interests) ? p.interests.map(String) : []);
    const prefs = normalizePreferences(p?.preferences);
    setLookingFor(prefs.lookingFor || '');
    setAgeMin(String(prefs.ageRange?.min || 20));
    setAgeMax(String(prefs.ageRange?.max || 35));
    setLookingDesc(prefs.description || '');
    const ls = normalizeLifestyle(p?.lifestyle);
    setWork(ls.work || '');
    setEducation(ls.education || '');
    setRelationship(ls.relationship || '');
    setHaveKids(ls.haveKids === undefined ? '' : ls.haveKids ? 'Yes' : 'No');
    setSmoke(ls.smoke || '');
    setDrink(ls.drink || '');
    setHeight(ls.height || '');
    setBodyType(ls.bodyType || '');
    setEyes(ls.eyes || '');
    setHair(ls.hair || '');
    setLanguages(ls.languages || []);
  }, []);

  const load = useCallback(async () => {
    try {
      const [{ data: meProfile }] = await Promise.all([api.get('/api/profiles/me'), refreshMe()]);
      hydrate(meProfile);
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [refreshMe, hydrate]);

  useEffect(() => {
    load();
  }, [load]);

  const addInterest = (value?: string) => {
    const v = (value ?? newInterest).trim();
    if (!v) return;
    if (!interests.some((i) => i.toLowerCase() === v.toLowerCase())) {
      setInterests((prev) => [...prev, v]);
    }
    setNewInterest('');
  };

  const save = async () => {
    if (!firstName.trim()) {
      Alert.alert('Name', 'Please enter your name or nickname.');
      return;
    }
    if (Number(ageMin) > Number(ageMax)) {
      Alert.alert('Age range', 'Minimum age cannot be higher than maximum age.');
      return;
    }
    setSaving(true);
    try {
      const lifestyle: Record<string, unknown> = {
        work: work.trim(),
        education,
        languages,
        relationship,
        smoke,
        drink,
        height,
        bodyType,
        eyes,
        hair,
      };
      if (haveKids === 'Yes') lifestyle.haveKids = true;
      else if (haveKids === 'No') lifestyle.haveKids = false;

      // Same shapes as Cap MyProfile: PUT /api/profiles/me (server merges preferences + lifestyle).
      const { data } = await api.put('/api/profiles/me', {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        bio,
        interests,
        preferences: {
          ...(profile?.preferences || {}),
          ...(lookingFor ? { lookingFor } : {}),
          ageRange: { min: Number(ageMin), max: Number(ageMax) },
          description: lookingDesc,
        },
        lifestyle,
      });
      if (data) hydrate({ ...profile, ...data });
      refreshMe().catch(() => {});
      Alert.alert('Saved', 'Profile updated');
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  // ---- Photos (same endpoints as registration + Cap MyProfile) ----
  const photos: PhotoItem[] = Array.isArray(profile?.photos) ? (profile!.photos as PhotoItem[]) : [];

  const uploadPhoto = async (file: ChatUploadFile, endpoint: string) => {
    const fd = new FormData();
    fd.append('photo', { uri: file.uri, name: file.name, type: file.type } as any);
    fd.append('isPublic', 'true');
    const { data } = await api.post(endpoint, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
    return data?.photos as PhotoItem[] | undefined;
  };

  const addPhoto = async () => {
    if (photoBusy) return;
    const file = await chooseImageSource();
    if (!file) return;
    setPhotoBusy(true);
    try {
      // First photo becomes the profile photo (replace endpoint); the rest go to the gallery.
      const next = await uploadPhoto(
        file,
        photos.length === 0 ? '/api/profiles/me/photos' : '/api/profiles/me/photos/add'
      );
      if (next) setProfile((prev) => ({ ...(prev as Profile), photos: next }));
      else await load();
    } catch (e: any) {
      Alert.alert('Photo', e?.response?.data?.message || 'Failed to upload photo');
    } finally {
      setPhotoBusy(false);
    }
  };

  const replaceMainPhoto = async () => {
    if (photoBusy) return;
    const file = await chooseImageSource();
    if (!file) return;
    setPhotoBusy(true);
    try {
      const next = await uploadPhoto(file, '/api/profiles/me/photos');
      if (next) setProfile((prev) => ({ ...(prev as Profile), photos: next }));
      else await load();
    } catch (e: any) {
      Alert.alert('Photo', e?.response?.data?.message || 'Failed to update profile photo');
    } finally {
      setPhotoBusy(false);
    }
  };

  const deletePhoto = (index: number) => {
    Alert.alert('Delete photo', 'Remove this photo from your profile?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setPhotoBusy(true);
          try {
            const { data } = await api.delete(`/api/profiles/me/photos/${index}`);
            setProfile((prev) => ({ ...(prev as Profile), photos: data?.photos || [] }));
          } catch (e: any) {
            Alert.alert('Photo', e?.response?.data?.message || 'Failed to delete photo');
          } finally {
            setPhotoBusy(false);
          }
        },
      },
    ]);
  };

  const setMainPhoto = async (index: number) => {
    setPhotoBusy(true);
    try {
      await api.put(`/api/profiles/me/photos/${index}/set-thumbnail`);
      await load();
    } catch (e: any) {
      Alert.alert('Photo', e?.response?.data?.message || 'Failed to set main photo');
    } finally {
      setPhotoBusy(false);
    }
  };

  const photoActions = (index: number) => {
    const buttons: { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }[] = [];
    if (index === 0) buttons.push({ text: 'Replace main photo', onPress: replaceMainPhoto });
    else buttons.push({ text: 'Set as main photo', onPress: () => setMainPhoto(index) });
    buttons.push({ text: 'Delete photo', style: 'destructive', onPress: () => deletePhoto(index) });
    buttons.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(index === 0 ? 'Main photo' : `Photo ${index + 1}`, undefined, buttons);
  };

  // ---- Cover photo (POST /api/profiles/me/cover-photo, field name `coverPhoto`) ----
  const changeCover = async () => {
    if (coverBusy) return;
    const file = await chooseImageSource();
    if (!file) return;
    setCoverBusy(true);
    try {
      const fd = new FormData();
      fd.append('coverPhoto', { uri: file.uri, name: file.name, type: file.type } as any);
      const { data } = await api.post('/api/profiles/me/cover-photo', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
      });
      const next = coverUrlOf(data?.coverPhoto);
      if (next) {
        setCoverPhoto(next);
        setProfile((prev) => ({ ...(prev as Profile), coverPhoto: next }));
      } else {
        await load();
      }
    } catch (e: any) {
      Alert.alert('Cover photo', e?.response?.data?.message || 'Failed to upload cover photo');
    } finally {
      setCoverBusy(false);
    }
  };

  // ---- Wishlist (GET /api/wishlist/catalog, save via PUT /api/profiles/me { wishlist }) ----
  const openWishlistEdit = async () => {
    setWishlistDraft(wishlist);
    setWishlistTab('wishlist');
    setWishlistOpen(true);
    setCatalogLoading(true);
    try {
      const { data } = await api.get('/api/wishlist/catalog');
      setWishlistCatalog({
        categories: data?.categories || [],
        products: data?.products || [],
      });
    } catch (e: any) {
      setWishlistCatalog({ categories: [], products: [] });
      Alert.alert('Wishlist', e?.response?.data?.message || 'Could not load wishlist catalog');
    } finally {
      setCatalogLoading(false);
    }
  };

  const toggleWishlistProduct = (product: WishlistProduct) => {
    setWishlistDraft((prev) =>
      prev.some((w) => w.productId === product.id)
        ? prev.filter((w) => w.productId !== product.id)
        : [...prev, { productId: product.id, name: product.name, imageUrl: product.imageUrl || '' }]
    );
  };

  const saveWishlist = async () => {
    setWishlistSaving(true);
    try {
      await api.put('/api/profiles/me', {
        wishlist: wishlistDraft.map(({ productId, name, imageUrl }) => ({
          productId,
          name,
          imageUrl,
        })),
      });
      setWishlist(wishlistDraft);
      setProfile((prev) => ({ ...(prev as Profile), wishlist: wishlistDraft }));
      setWishlistOpen(false);
    } catch (e: any) {
      Alert.alert('Wishlist', e?.response?.data?.message || 'Failed to save wishlist');
    } finally {
      setWishlistSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  const img = photoUrl(profile);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        {
          paddingHorizontal: layout.pad,
          paddingBottom: 48 + Math.max(layout.insets.bottom, 0),
        },
      ]}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={colors.brand} />}
    >
      <View style={styles.coverWrap}>
        {coverPhoto ? (
          <Image source={{ uri: coverPhoto }} style={styles.cover} contentFit="cover" />
        ) : (
          <View style={[styles.cover, styles.coverEmpty]}>
            <AppIcon name="picture-o" size={28} color={colors.muted} />
            <Text style={styles.coverEmptyText}>No cover photo yet</Text>
          </View>
        )}
        <Pressable style={styles.coverBtn} onPress={changeCover} disabled={coverBusy}>
          {coverBusy ? (
            <ActivityIndicator color={colors.white} size="small" />
          ) : (
            <>
              <AppIcon name="camera" size={13} color={colors.white} />
              <Text style={styles.coverBtnText}>{coverPhoto ? 'Change cover' : 'Add cover'}</Text>
            </>
          )}
        </Pressable>
      </View>
      {img ? (
        <Image source={{ uri: img }} style={styles.photo} contentFit="cover" />
      ) : (
        <View style={[styles.photo, styles.fallback]}>
          <Text style={styles.initial}>{(profile?.firstName || '?')[0]}</Text>
        </View>
      )}
      <Text style={styles.name}>
        {profile?.firstName || 'You'}
        {profile?.age ? `, ${profile.age}` : ''}
      </Text>
      <Text style={styles.meta}>{user?.email}</Text>
      <Text style={styles.meta}>Credits: {user?.credits ?? 0}</Text>

      <Text style={styles.section}>Photos</Text>
      <View style={styles.photoGrid}>
        {photos.map((p, i) => {
          const u = urlOf(p);
          return (
            <Pressable key={`${u}-${i}`} style={styles.thumbWrap} onPress={() => photoActions(i)}>
              {u ? <Image source={{ uri: u }} style={styles.thumb} contentFit="cover" /> : <View style={styles.thumb} />}
              {i === 0 ? (
                <View style={styles.mainBadge}>
                  <Text style={styles.mainBadgeText}>Main</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
        <Pressable style={[styles.thumb, styles.addThumb]} onPress={addPhoto} disabled={photoBusy}>
          {photoBusy ? (
            <ActivityIndicator color={colors.brand} />
          ) : (
            <>
              <AppIcon name="plus" size={20} color={colors.brand} />
              <Text style={styles.addText}>Add</Text>
            </>
          )}
        </Pressable>
      </View>
      <Text style={styles.hint}>Tap a photo to replace, set as main, or delete.</Text>

      <Text style={styles.section}>Basic info</Text>
      <Text style={styles.label}>First name / nickname</Text>
      <TextInput
        style={styles.inputLine}
        value={firstName}
        onChangeText={setFirstName}
        placeholder="First name"
        placeholderTextColor={colors.muted}
      />
      <Text style={styles.label}>Last name</Text>
      <TextInput
        style={styles.inputLine}
        value={lastName}
        onChangeText={setLastName}
        placeholder="Last name"
        placeholderTextColor={colors.muted}
      />

      <Text style={styles.section}>Bio</Text>
      <TextInput
        style={styles.input}
        multiline
        value={bio}
        onChangeText={setBio}
        placeholder="About you"
        placeholderTextColor={colors.muted}
      />

      <Text style={styles.section}>Interests</Text>
      <View style={styles.chips}>
        {interests.map((i) => (
          <Pressable key={i} style={[styles.chip, styles.chipActive]} onPress={() => setInterests((p) => p.filter((x) => x !== i))}>
            <Text style={[styles.chipText, styles.chipTextActive]}>{i}</Text>
            <AppIcon name="times" size={10} color={colors.white} />
          </Pressable>
        ))}
        {interests.length === 0 ? <Text style={styles.hintInline}>No interests yet</Text> : null}
      </View>
      <View style={styles.addRow}>
        <TextInput
          style={[styles.inputLine, { flex: 1, marginBottom: 0 }]}
          value={newInterest}
          onChangeText={setNewInterest}
          onSubmitEditing={() => addInterest()}
          placeholder="Add an interest"
          placeholderTextColor={colors.muted}
          returnKeyType="done"
        />
        <Pressable style={styles.addBtn} onPress={() => addInterest()}>
          <AppIcon name="plus" size={14} color={colors.white} />
        </Pressable>
      </View>
      <Text style={styles.label}>Suggestions</Text>
      <View style={styles.chips}>
        {INTEREST_OPTIONS.filter((o) => !interests.includes(o)).map((o) => (
          <Pressable key={o} style={styles.chip} onPress={() => addInterest(o)}>
            <Text style={styles.chipText}>+ {o}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.section}>Looking for</Text>
      <View style={styles.segment}>
        {LOOKING_FOR.map((o) => (
          <Pressable
            key={o.value}
            style={[styles.segBtn, lookingFor === o.value && styles.segBtnActive]}
            onPress={() => setLookingFor(o.value)}
          >
            <Text style={[styles.segText, lookingFor === o.value && styles.segTextActive]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.label}>Age range</Text>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <SelectField fill={false} value={ageMin} options={ageOptions} onChange={setAgeMin} />
        </View>
        <Text style={styles.dash}>–</Text>
        <View style={{ flex: 1 }}>
          <SelectField fill={false} value={ageMax} options={ageOptions} onChange={setAgeMax} />
        </View>
      </View>
      <Text style={styles.label}>What are you looking for?</Text>
      <TextInput
        style={[styles.input, { minHeight: 70 }]}
        multiline
        value={lookingDesc}
        onChangeText={setLookingDesc}
        placeholder="Describe your ideal match"
        placeholderTextColor={colors.muted}
      />

      <Text style={styles.section}>About me</Text>
      <Text style={styles.label}>Work</Text>
      <TextInput
        style={styles.inputLine}
        value={work}
        onChangeText={setWork}
        placeholder="Occupation"
        placeholderTextColor={colors.muted}
      />
      <SelectField fill={false} label="Education" value={education} options={toOptions(EDUCATION_OPTIONS, 'Not set')} onChange={setEducation} />
      <SelectField fill={false} label="Relationship" value={relationship} options={toOptions(RELATIONSHIP_OPTIONS, 'Not set')} onChange={setRelationship} />
      <SelectField fill={false} label="Have kids" value={haveKids} options={KIDS_OPTIONS} onChange={setHaveKids} />
      <SelectField fill={false} label="Smoke" value={smoke} options={toOptions(YES_NO_SOMETIMES, 'Not set')} onChange={setSmoke} />
      <SelectField fill={false} label="Drink" value={drink} options={toOptions(YES_NO_SOMETIMES, 'Not set')} onChange={setDrink} />
      <SelectField fill={false} label="Height" value={height} options={toOptions(HEIGHT_OPTIONS, 'Not set')} onChange={setHeight} />
      <SelectField fill={false} label="Body type" value={bodyType} options={toOptions(BODY_TYPE_OPTIONS, 'Not set')} onChange={setBodyType} />
      <SelectField fill={false} label="Eyes" value={eyes} options={toOptions(EYES_OPTIONS, 'Not set')} onChange={setEyes} />
      <SelectField fill={false} label="Hair" value={hair} options={toOptions(HAIR_OPTIONS, 'Not set')} onChange={setHair} />
      <Text style={styles.label}>Languages</Text>
      <View style={styles.chips}>
        {LANGUAGE_OPTIONS.map((l) => {
          const active = languages.includes(l);
          return (
            <Pressable key={l} style={[styles.chip, active && styles.chipActive]} onPress={() => setLanguages((p) => toggle(p, l))}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{l}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.sectionRow}>
        <Text style={[styles.section, { marginTop: 0, marginBottom: 0 }]}>Wishlist</Text>
        <Pressable style={styles.editBtn} onPress={openWishlistEdit}>
          <AppIcon name="gift" size={12} color={colors.brand} />
          <Text style={styles.editBtnText}>Edit wishlist</Text>
        </Pressable>
      </View>
      {wishlist.length ? (
        <View style={styles.wishGrid}>
          {wishlist.map((w, i) => (
            <View key={`${w.productId}-${i}`} style={styles.wishTile}>
              {w.imageUrl ? (
                <Image source={{ uri: w.imageUrl }} style={styles.wishImg} contentFit="cover" />
              ) : (
                <View style={[styles.wishImg, styles.wishImgFallback]}>
                  <AppIcon name="gift" size={20} color={colors.muted} />
                </View>
              )}
              <Text style={styles.wishName} numberOfLines={2}>
                {w.name || 'Wishlist item'}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.hintInline}>Looks like the wishlist hasn’t been completed yet.</Text>
      )}

      <BrandButton title="Save profile" onPress={save} busy={saving} style={{ marginTop: 24 }} />
      <Modal
        visible={wishlistOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setWishlistOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={styles.modalHeader}>
              <Pressable onPress={() => setWishlistOpen(false)} hitSlop={8}>
                <Text style={styles.modalCancel}>Cancel</Text>
              </Pressable>
              <Text style={styles.modalTitle}>Edit wishlist</Text>
              <Pressable onPress={saveWishlist} disabled={wishlistSaving} hitSlop={8}>
                {wishlistSaving ? (
                  <ActivityIndicator color={colors.brand} />
                ) : (
                  <Text style={styles.modalSave}>Save</Text>
                )}
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.tabsScroll}
              contentContainerStyle={styles.tabs}
            >
              {[{ id: 'wishlist', name: `My wishlist (${wishlistDraft.length})` }, ...wishlistCatalog.categories].map(
                (tab) => {
                  const active = wishlistTab === tab.id;
                  return (
                    <Pressable
                      key={tab.id}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setWishlistTab(tab.id)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{tab.name}</Text>
                    </Pressable>
                  );
                }
              )}
            </ScrollView>

            <ScrollView contentContainerStyle={styles.modalBody}>
              {catalogLoading ? <ActivityIndicator color={colors.brand} style={{ marginVertical: 24 }} /> : null}

              {wishlistTab === 'wishlist' ? (
                wishlistDraft.length === 0 ? (
                  <Text style={styles.hintInline}>
                    No items in your wishlist. Add from the categories above.
                  </Text>
                ) : (
                  <View style={styles.productGrid}>
                    {wishlistDraft.map((w) => (
                      <View key={w.productId} style={styles.productCard}>
                        {w.imageUrl ? (
                          <Image source={{ uri: w.imageUrl }} style={styles.productImg} contentFit="cover" />
                        ) : (
                          <View style={[styles.productImg, styles.wishImgFallback]}>
                            <AppIcon name="gift" size={24} color={colors.muted} />
                          </View>
                        )}
                        <Text style={styles.productName} numberOfLines={1}>
                          {w.name}
                        </Text>
                        <Pressable
                          style={[styles.productBtn, styles.productBtnRemove]}
                          onPress={() =>
                            setWishlistDraft((prev) => prev.filter((x) => x.productId !== w.productId))
                          }
                        >
                          <Text style={[styles.productBtnText, { color: colors.danger }]}>Remove</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )
              ) : (
                (() => {
                  const prods = wishlistCatalog.products.filter(
                    (p) => p.categoryId === wishlistTab || p.category?.id === wishlistTab
                  );
                  if (!catalogLoading && prods.length === 0) {
                    return <Text style={styles.hintInline}>No products in this category.</Text>;
                  }
                  return (
                    <View style={styles.productGrid}>
                      {prods.map((p) => {
                        const inList = wishlistDraft.some((w) => w.productId === p.id);
                        return (
                          <View key={p.id} style={styles.productCard}>
                            {p.imageUrl ? (
                              <Image source={{ uri: p.imageUrl }} style={styles.productImg} contentFit="cover" />
                            ) : (
                              <View style={[styles.productImg, styles.wishImgFallback]}>
                                <AppIcon name="gift" size={24} color={colors.muted} />
                              </View>
                            )}
                            <Text style={styles.productName} numberOfLines={1}>
                              {p.name}
                            </Text>
                            <Pressable
                              style={[styles.productBtn, inList && styles.productBtnRemove]}
                              onPress={() => toggleWishlistProduct(p)}
                            >
                              <Text style={[styles.productBtnText, inList && { color: colors.brand }]}>
                                {inList ? 'In wishlist · Remove' : 'Add to wishlist'}
                              </Text>
                            </Pressable>
                          </View>
                        );
                      })}
                    </View>
                  );
                })()
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  coverWrap: { marginBottom: 12 },
  cover: { width: '100%', height: 140, borderRadius: 14, backgroundColor: colors.brandSoft },
  coverEmpty: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  coverEmptyText: { color: colors.muted, fontSize: 12 },
  coverBtn: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    minWidth: 40,
    justifyContent: 'center',
  },
  coverBtnText: { color: colors.white, fontWeight: '700', fontSize: 12 },
  sectionRow: {
    marginTop: 22,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.brand,
    backgroundColor: colors.brandSoft,
  },
  editBtnText: { color: colors.brand, fontWeight: '700', fontSize: 12 },
  wishGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  wishTile: { width: 72 },
  wishImg: { width: 72, height: 72, borderRadius: radii.sm, backgroundColor: colors.brandSoft },
  wishImgFallback: { alignItems: 'center', justifyContent: 'center' },
  wishName: { marginTop: 4, fontSize: 10, color: colors.muted, textAlign: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: {
    height: '85%',
    backgroundColor: colors.bg,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: { fontWeight: '800', fontSize: 16, color: colors.text },
  modalCancel: { color: colors.muted, fontWeight: '600' },
  modalSave: { color: colors.brand, fontWeight: '800' },
  tabsScroll: { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: colors.border },
  tabs: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  modalBody: { padding: 12, paddingBottom: 32 },
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  productCard: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  productImg: { width: '100%', aspectRatio: 1, backgroundColor: colors.brandSoft },
  productName: { paddingHorizontal: 10, paddingTop: 8, fontWeight: '600', color: colors.text, fontSize: 13 },
  productBtn: {
    marginTop: 8,
    paddingVertical: 9,
    alignItems: 'center',
    backgroundColor: colors.brand,
  },
  productBtnRemove: { backgroundColor: colors.brandSoft },
  productBtnText: { color: colors.white, fontWeight: '700', fontSize: 12 },
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingTop: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: 220, borderRadius: 14, backgroundColor: '#DDD' },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 40, fontWeight: '700', color: colors.muted },
  name: { marginTop: 14, fontSize: 24, fontWeight: '800', color: colors.text },
  meta: { color: colors.muted, marginTop: 4 },
  section: {
    marginTop: 22,
    marginBottom: 8,
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  label: { marginTop: 4, marginBottom: 6, fontWeight: '600', color: colors.muted, fontSize: 12 },
  input: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 12,
    backgroundColor: colors.card,
    color: colors.text,
    textAlignVertical: 'top',
    marginBottom: 6,
  },
  inputLine: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: colors.card,
    color: colors.text,
    marginBottom: 10,
  },
  hint: { marginTop: 8, color: colors.muted, fontSize: 12 },
  hintInline: { color: colors.muted, fontSize: 13 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  thumbWrap: { width: 92, height: 92 },
  thumb: { width: 92, height: 92, borderRadius: radii.md, backgroundColor: colors.brandSoft },
  addThumb: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.brand,
  },
  addText: { color: colors.brand, fontWeight: '700', fontSize: 12 },
  mainBadge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    backgroundColor: colors.brand,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  mainBadgeText: { color: colors.white, fontSize: 10, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: colors.text, fontSize: 13 },
  chipTextActive: { color: colors.white, fontWeight: '700' },
  addRow: { flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 10 },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  segBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
  },
  segBtnActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  segText: { color: colors.text, fontWeight: '600' },
  segTextActive: { color: colors.white },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dash: { color: colors.muted, fontSize: 16, paddingTop: 12 },
});
