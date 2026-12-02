import { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  FlatList,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from './AppIcon';
import { colors, radii } from '../theme';

type Option = { label: string; value: string };

type Props = {
  label?: string;
  placeholder?: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  /** Default true (flex:1 for row layouts). Pass false when stacking vertically in a ScrollView. */
  fill?: boolean;
};

/**
 * Picker that works inside another Modal (Filters / Mingle).
 * Sheet stops propagation so option taps are not swallowed by the outer backdrop.
 */
export function SelectField({
  label,
  placeholder = 'Select',
  value,
  options,
  onChange,
  fill = true,
}: Props) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const selected = options.find((o) => String(o.value) === String(value));

  return (
    <View style={fill ? styles.wrap : styles.wrapStatic}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <Pressable style={styles.field} onPress={() => setOpen(true)}>
        <Text style={[styles.value, !selected && styles.placeholder]} numberOfLines={1}>
          {selected?.label || placeholder}
        </Text>
        <AppIcon name="chevron-down" size={14} color={colors.muted} />
      </Pressable>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <Pressable
            style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{label || placeholder}</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={8}>
                <Text style={styles.done}>Done</Text>
              </Pressable>
            </View>
            <FlatList
              data={options}
              keyExtractor={(item, index) => `${item.value}-${index}`}
              keyboardShouldPersistTaps="always"
              nestedScrollEnabled
              renderItem={({ item }) => {
                const active = String(item.value) === String(value);
                return (
                  <Pressable
                    style={[styles.option, active && styles.optionActive]}
                    onPress={() => {
                      onChange(String(item.value));
                      setOpen(false);
                    }}
                  >
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>
                      {item.label}
                    </Text>
                    {active ? <AppIcon name="check" size={14} color={colors.brand} /> : null}
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  wrapStatic: { marginBottom: 10 },
  label: { color: colors.muted, fontWeight: '600', fontSize: 12, marginBottom: 6 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
    gap: 8,
  },
  value: { flex: 1, color: colors.text, fontWeight: '600', fontSize: 14 },
  placeholder: { color: colors.muted, fontWeight: '500' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '70%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sheetTitle: { fontWeight: '700', fontSize: 16, color: colors.text },
  done: { color: colors.brand, fontWeight: '700' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionActive: { backgroundColor: colors.brandSoft },
  optionText: { color: colors.text, fontSize: 15, flex: 1, paddingRight: 8 },
  optionTextActive: { color: colors.brand, fontWeight: '700' },
});
