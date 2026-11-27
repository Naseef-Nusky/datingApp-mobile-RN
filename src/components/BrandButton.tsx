import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppIcon, type AppIconName } from './AppIcon';
import { brandGradient, colors, radii } from '../theme';

type Props = PressableProps & {
  title: string;
  busy?: boolean;
  icon?: AppIconName;
  variant?: 'primary' | 'secondary' | 'danger';
  style?: StyleProp<ViewStyle>;
};

export function BrandButton({
  title,
  busy,
  icon,
  variant = 'primary',
  style,
  disabled,
  ...rest
}: Props) {
  if (variant === 'secondary') {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={disabled || busy}
        style={({ pressed }) => [styles.secondary, pressed && styles.pressed, style]}
        {...rest}
      >
        {busy ? (
          <ActivityIndicator color={colors.brand} />
        ) : (
          <View style={styles.row}>
            {icon ? <AppIcon name={icon} size={15} color={colors.brand} /> : null}
            <Text style={styles.secondaryLabel}>{title}</Text>
          </View>
        )}
      </Pressable>
    );
  }

  if (variant === 'danger') {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={disabled || busy}
        style={({ pressed }) => [styles.danger, pressed && styles.pressed, style]}
        {...rest}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <View style={styles.row}>
            {icon ? <AppIcon name={icon} size={15} color="#fff" /> : null}
            <Text style={styles.label}>{title}</Text>
          </View>
        )}
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || busy}
      style={({ pressed }) => [styles.press, pressed && styles.pressed, style]}
      {...rest}
    >
      <LinearGradient
        colors={[...brandGradient.colors]}
        start={brandGradient.start}
        end={brandGradient.end}
        style={styles.grad}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <View style={styles.row}>
            {icon ? <AppIcon name={icon} size={15} color="#fff" /> : null}
            <Text style={styles.label}>{title}</Text>
          </View>
        )}
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  press: { borderRadius: radii.md, overflow: 'hidden' },
  pressed: { opacity: 0.9 },
  grad: {
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { color: '#fff', fontWeight: '700', fontSize: 16 },
  secondary: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  secondaryLabel: { color: colors.text, fontWeight: '600', fontSize: 15 },
  danger: {
    borderRadius: radii.md,
    backgroundColor: colors.brandDark,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
});
