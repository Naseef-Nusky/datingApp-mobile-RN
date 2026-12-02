import { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  Switch,
  TextInput,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from './AppIcon';
import { BrandButton } from './BrandButton';
import { SelectField } from './SelectField';
import { colors, radii } from '../theme';
import {
  AGE_OPTIONS,
  BODY_TYPE_OPTIONS,
  DEFAULT_BROWSE_FILTERS,
  EDUCATION_OPTIONS,
  EYES_OPTIONS,
  HAIR_OPTIONS,
  HEIGHT_OPTIONS,
  INTEREST_OPTIONS,
  KIDS_OPTIONS,
  LANGUAGE_OPTIONS,
  LOOKING_FOR_OPTIONS,
  RELATIONSHIP_OPTIONS,
  YES_NO_SOMETIMES,
  ZODIAC_SIGNS,
  cloneBrowseFilters,
  isBrowseFiltersEmpty,
  toOptions,
  type BrowseFilters,
} from '../utils/browseFilters';

type Props = {
  visible: boolean;
  filters: BrowseFilters;
  onClose: () => void;
  onApply: (filters: BrowseFilters) => void;
};

const ageOptions = [
  { label: 'Any', value: '' },
  ...AGE_OPTIONS.map((a) => ({ label: String(a), value: String(a) })),
];

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.chip, active && styles.chipActive]} onPress={onPress}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function SearchFilterModal({ visible, filters, onClose, onApply }: Props) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<BrowseFilters>(filters);
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (!visible) return;
    // Cap SearchFilterModal always boots with man / 20–35 until the parent has applied filters.
    setDraft(isBrowseFiltersEmpty(filters) ? cloneBrowseFilters(DEFAULT_BROWSE_FILTERS) : cloneBrowseFilters(filters));
  }, [visible, filters]);

  const set = <K extends keyof BrowseFilters>(key: K, value: BrowseFilters[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Search for your matches</Text>
            <Pressable onPress={() => setDraft(cloneBrowseFilters(DEFAULT_BROWSE_FILTERS))} hitSlop={8}>
              <Text style={styles.reset}>Set to default</Text>
            </Pressable>
            <Pressable onPress={onClose} hitSlop={8} style={{ marginLeft: 14 }}>
              <AppIcon name="times" size={18} color={colors.muted} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={{ paddingBottom: 16 }}
            keyboardShouldPersistTaps="handled"
          >
            <SelectField
              fill={false}
              label="Looking for"
              value={draft.lookingFor}
              options={LOOKING_FOR_OPTIONS}
              onChange={(v) => set('lookingFor', v)}
            />

            <Text style={styles.label}>Ages</Text>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <SelectField
              fill={false}
                  placeholder="Min"
                  value={draft.ageMin}
                  options={ageOptions}
                  onChange={(v) => set('ageMin', v)}
                />
              </View>
              <Text style={styles.dash}>–</Text>
              <View style={{ flex: 1 }}>
                <SelectField
              fill={false}
                  placeholder="Max"
                  value={draft.ageMax}
                  options={ageOptions}
                  onChange={(v) => set('ageMax', v)}
                />
              </View>
            </View>

            <Text style={styles.label}>City or country</Text>
            <TextInput
              style={styles.input}
              value={draft.location}
              onChangeText={(v) => set('location', v)}
              placeholder="e.g. London, United Kingdom"
              placeholderTextColor={colors.muted}
              autoCapitalize="words"
            />

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Available for video chat</Text>
              <Switch
                value={draft.availableForVideoChat}
                onValueChange={(v) => set('availableForVideoChat', v)}
                trackColor={{ true: colors.brand, false: colors.border }}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Only zodiac signs compatible with me</Text>
              <Switch
                value={draft.compatibleZodiacOnly}
                onValueChange={(v) => set('compatibleZodiacOnly', v)}
                trackColor={{ true: colors.brand, false: colors.border }}
              />
            </View>

            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Zodiac signs</Text>
              <Pressable
                onPress={() =>
                  set(
                    'zodiacSigns',
                    draft.zodiacSigns.length === ZODIAC_SIGNS.length ? [] : ZODIAC_SIGNS.map((z) => z.id)
                  )
                }
              >
                <Text style={styles.link}>
                  {draft.zodiacSigns.length === ZODIAC_SIGNS.length ? 'Clear' : 'Select all'}
                </Text>
              </Pressable>
            </View>
            <View style={styles.chips}>
              {ZODIAC_SIGNS.map((z) => (
                <Chip
                  key={z.id}
                  label={`${z.symbol} ${z.name}`}
                  active={draft.zodiacSigns.includes(z.id)}
                  onPress={() => set('zodiacSigns', toggle(draft.zodiacSigns, z.id))}
                />
              ))}
            </View>

            <Pressable style={styles.moreBtn} onPress={() => setMore((v) => !v)}>
              <Text style={styles.link}>{more ? 'Hide more options' : 'Add more options'}</Text>
            </Pressable>

            {more ? (
              <View>
                <Text style={styles.sectionTitle}>Interests</Text>
                <View style={styles.chips}>
                  {INTEREST_OPTIONS.map((i) => (
                    <Chip
                      key={i}
                      label={i}
                      active={draft.interests.includes(i)}
                      onPress={() => set('interests', toggle(draft.interests, i))}
                    />
                  ))}
                </View>

                <Text style={[styles.sectionTitle, { marginTop: 14 }]}>Languages</Text>
                <View style={styles.chips}>
                  {LANGUAGE_OPTIONS.map((l) => (
                    <Chip
                      key={l}
                      label={l}
                      active={draft.languages.includes(l)}
                      onPress={() => set('languages', toggle(draft.languages, l))}
                    />
                  ))}
                </View>

                <View style={{ height: 14 }} />
                <SelectField
              fill={false}
                  label="Education"
                  value={draft.education}
                  options={toOptions(EDUCATION_OPTIONS)}
                  onChange={(v) => set('education', v)}
                />
                <SelectField
              fill={false}
                  label="Relationship"
                  value={draft.relationship}
                  options={toOptions(RELATIONSHIP_OPTIONS)}
                  onChange={(v) => set('relationship', v)}
                />
                <SelectField
              fill={false}
                  label="Kids"
                  value={draft.kids}
                  options={toOptions(KIDS_OPTIONS)}
                  onChange={(v) => set('kids', v)}
                />
                <SelectField
              fill={false}
                  label="Smoke"
                  value={draft.smoke}
                  options={toOptions(YES_NO_SOMETIMES)}
                  onChange={(v) => set('smoke', v)}
                />
                <SelectField
              fill={false}
                  label="Drink"
                  value={draft.drink}
                  options={toOptions(YES_NO_SOMETIMES)}
                  onChange={(v) => set('drink', v)}
                />
                <Text style={styles.label}>Height</Text>
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <SelectField
              fill={false}
                      placeholder="From"
                      value={draft.heightMin}
                      options={toOptions(HEIGHT_OPTIONS)}
                      onChange={(v) => set('heightMin', v)}
                    />
                  </View>
                  <Text style={styles.dash}>–</Text>
                  <View style={{ flex: 1 }}>
                    <SelectField
              fill={false}
                      placeholder="To"
                      value={draft.heightMax}
                      options={toOptions(HEIGHT_OPTIONS)}
                      onChange={(v) => set('heightMax', v)}
                    />
                  </View>
                </View>
                <SelectField
              fill={false}
                  label="Body type"
                  value={draft.bodyType}
                  options={toOptions(BODY_TYPE_OPTIONS)}
                  onChange={(v) => set('bodyType', v)}
                />
                <SelectField
              fill={false}
                  label="Eyes"
                  value={draft.eyes}
                  options={toOptions(EYES_OPTIONS)}
                  onChange={(v) => set('eyes', v)}
                />
                <SelectField
              fill={false}
                  label="Hair"
                  value={draft.hair}
                  options={toOptions(HAIR_OPTIONS)}
                  onChange={(v) => set('hair', v)}
                />
              </View>
            ) : null}
          </ScrollView>

          <BrandButton
            title="Show matches"
            onPress={() => {
              const min = Number(draft.ageMin);
              const max = Number(draft.ageMax);
              // Keep range sane — swap if the user picked min > max.
              const next =
                min && max && min > max
                  ? { ...draft, ageMin: draft.ageMax, ageMax: draft.ageMin }
                  : draft;
              // Always clone so Discover's useEffect reloads even if values are unchanged.
              onApply(cloneBrowseFilters(next));
              onClose();
            }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: 16,
    paddingTop: 14,
    maxHeight: '92%',
  },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  title: { flex: 1, fontSize: 17, fontWeight: '800', color: colors.text },
  reset: { color: colors.brand, fontWeight: '700' },
  body: { flexGrow: 0 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 6, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dash: { color: colors.muted, fontSize: 16, paddingTop: 12 },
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  switchLabel: { flex: 1, color: colors.text, paddingRight: 12 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  sectionTitle: { color: colors.text, fontWeight: '700', fontSize: 14, marginBottom: 8 },
  link: { color: colors.brand, fontWeight: '700', fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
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
  moreBtn: { alignItems: 'center', paddingVertical: 14 },
});
