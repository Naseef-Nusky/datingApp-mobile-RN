import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { colors, radii } from '../theme';

export type TodayStatusId = 'serious' | 'penpal' | 'romantic' | 'flirty' | 'naughty';

type StatusOption = {
  id: TodayStatusId;
  label: string;
  /** Realistic emoji glyph for the mood */
  emoji: string;
  color: string;
  soft: string;
};

/**
 * Realistic mood icons (emoji) — clearer than abstract vector glyphs for
 * Serious / Pen pal / Romantic / Flirty / Naughty.
 */
export const TODAY_STATUS_OPTIONS: StatusOption[] = [
  {
    id: 'serious',
    label: 'Serious',
    emoji: '🤝',
    color: '#0F766E',
    soft: '#CCFBF1',
  },
  {
    id: 'penpal',
    label: 'Pen pal',
    emoji: '💌',
    color: '#C2410C',
    soft: '#FFEDD5',
  },
  {
    id: 'romantic',
    label: 'Romantic',
    emoji: '🌹',
    color: '#BE123C',
    soft: '#FFE4E6',
  },
  {
    id: 'flirty',
    label: 'Flirty',
    emoji: '😘',
    color: '#BE185D',
    soft: '#FCE7F3',
  },
  {
    id: 'naughty',
    label: 'Naughty',
    emoji: '🔥',
    color: '#B45309',
    soft: '#FEF3C7',
  },
];

export function todayStatusLabel(status?: string | null) {
  if (!status) return null;
  return TODAY_STATUS_OPTIONS.find((o) => o.id === status)?.label || null;
}

export function todayStatusOption(status?: string | null) {
  if (!status) return null;
  return TODAY_STATUS_OPTIONS.find((o) => o.id === status) || null;
}

export function TodayStatusIcon({
  status,
  size = 18,
}: {
  status?: string | null;
  size?: number;
  /** Kept for call-site compat; emoji color is intrinsic. */
  color?: string;
}) {
  const opt = todayStatusOption(status) || TODAY_STATUS_OPTIONS[3];
  return (
    <Text style={{ fontSize: size, lineHeight: size + 4 }} allowFontScaling={false}>
      {opt.emoji}
    </Text>
  );
}

type Props = {
  visible: boolean;
  onClose: () => void;
  currentStatus?: string | null;
  onStatusUpdate?: (status: string | null) => void;
};

/** Cap TodayIAmModal parity with realistic emoji mood icons. */
export function TodayIAmModal({ visible, onClose, currentStatus, onStatusUpdate }: Props) {
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<string | null>(currentStatus ?? null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) setSelected(currentStatus ?? null);
  }, [visible, currentStatus]);

  const save = async (status: string | null) => {
    if (saving) return;
    setSaving(true);
    if (status) setSelected(status);
    try {
      await api.put('/api/profiles/me', { todayStatus: status });
      onStatusUpdate?.(status);
      onClose();
    } catch (e: any) {
      setSelected(currentStatus ?? null);
      Alert.alert('Today I am', e?.response?.data?.message || 'Failed to update status. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const close = () => {
    if (!saving) onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 14) + 8 }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>Today I am</Text>
            <Text style={styles.subtitle}>Pick a vibe for your profile today</Text>
            <Pressable onPress={close} hitSlop={8} style={styles.closeBtn} accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={colors.muted} />
            </Pressable>
          </View>

          <View style={styles.options}>
            <View style={styles.timeline} />
            {TODAY_STATUS_OPTIONS.map((o) => {
              const active = selected === o.id;
              return (
                <Pressable
                  key={o.id}
                  style={[styles.option, saving && { opacity: 0.6 }]}
                  onPress={() => save(o.id)}
                  disabled={saving}
                  accessibilityLabel={o.label}
                >
                  <View
                    style={[
                      styles.circle,
                      {
                        backgroundColor: o.soft,
                        borderColor: active ? o.color : 'rgba(255,255,255,0.9)',
                        borderWidth: active ? 2.5 : 1.5,
                        transform: [{ scale: active ? 1.08 : 1 }],
                      },
                    ]}
                  >
                    <Text style={styles.emoji}>{o.emoji}</Text>
                  </View>
                  <View style={[styles.stem, active && { backgroundColor: o.color }]} />
                  <View
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? o.color : o.soft,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.pillText, { color: active ? '#fff' : o.color }]}
                      numberOfLines={1}
                    >
                      {o.label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.footer}>
            <Pressable
              style={[styles.clearBtn, saving && { opacity: 0.6 }]}
              onPress={() => save(null)}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color={colors.muted} size="small" />
              ) : (
                <>
                  <Text style={styles.clearEmoji}>🤷</Text>
                  <Text style={styles.clearText}>Don’t know…</Text>
                </>
              )}
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 10, 25, 0.5)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginTop: 10,
    marginBottom: 4,
  },
  header: {
    paddingTop: 10,
    paddingBottom: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  title: { fontSize: 20, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  subtitle: { marginTop: 4, fontSize: 13, color: colors.muted, fontWeight: '500' },
  closeBtn: { position: 'absolute', right: 16, top: 12 },
  options: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 8,
  },
  timeline: {
    position: 'absolute',
    top: 38,
    left: 28,
    right: 28,
    height: 2,
    backgroundColor: colors.border,
    borderRadius: 1,
  },
  option: { flex: 1, alignItems: 'center' },
  circle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  emoji: { fontSize: 28, lineHeight: 34 },
  stem: { width: 2, height: 16, backgroundColor: colors.border, marginVertical: 6, borderRadius: 1 },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radii.pill,
    maxWidth: '100%',
  },
  pillText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.2 },
  footer: { alignItems: 'center', paddingTop: 10, paddingBottom: 4 },
  clearBtn: {
    minWidth: 160,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.bgMuted,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: radii.pill,
  },
  clearEmoji: { fontSize: 16 },
  clearText: { color: colors.text, fontWeight: '600', fontSize: 14 },
});
