import { View, Text, Pressable, StyleSheet, Image } from 'react-native';
import { colors, radii } from '../theme';

const OPTIONS = [
  {
    value: 'female',
    label: 'Woman',
    icon: require('../../assets/female_icon.png'),
  },
  {
    value: 'male',
    label: 'Man',
    icon: require('../../assets/male_icon.png'),
  },
] as const;

type Props = {
  value: string;
  onChange: (gender: string) => void;
  label?: string;
  /** Compact row for About / Seeking side-by-side layouts */
  compact?: boolean;
};

/** Modern gender cards — same icons as web RegistrationWizard. */
export function GenderPicker({ value, onChange, label = 'I am a:', compact = false }: Props) {
  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <View style={[styles.row, compact && styles.rowCompact]}>
        {OPTIONS.map((g) => {
          const active = value === g.value;
          return (
            <Pressable
              key={g.value}
              style={[styles.card, compact && styles.cardCompact, active && styles.cardActive]}
              onPress={() => onChange(g.value)}
            >
              <View style={[styles.iconWrap, compact && styles.iconWrapCompact, active && styles.iconWrapActive]}>
                <Image
                  source={g.icon}
                  style={[styles.icon, compact && styles.iconCompact]}
                  resizeMode="contain"
                />
              </View>
              <Text style={[styles.cardLabel, active && styles.cardLabelActive]}>{g.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 12 },
  wrapCompact: { flex: 1, marginBottom: 0 },
  label: {
    color: colors.muted,
    fontWeight: '600',
    fontSize: 13,
    marginBottom: 8,
  },
  row: { flexDirection: 'row', gap: 12 },
  rowCompact: { gap: 8 },
  card: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  cardCompact: {
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  cardActive: {
    borderColor: colors.brand,
    backgroundColor: colors.brandSoft,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  iconWrapCompact: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  iconWrapActive: {
    backgroundColor: '#fff',
  },
  icon: {
    width: 52,
    height: 52,
  },
  iconCompact: {
    width: 42,
    height: 42,
  },
  cardLabel: {
    fontWeight: '700',
    fontSize: 14,
    color: colors.text,
  },
  cardLabelActive: {
    color: colors.brand,
  },
});
