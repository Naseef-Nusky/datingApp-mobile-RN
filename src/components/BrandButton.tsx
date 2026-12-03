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
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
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
  const layout = useResponsiveLayout();
  const labelSize = layout.font.md;
  const minH = layout.isTablet ? 54 : 48;
  const padV = layout.isTablet ? 16 : 14;
  const iconSize = layout.isTablet ? 17 : 15;

  if (variant === 'secondary') {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={disabled || busy}
        style={({ pressed }) => [
          styles.secondary,
          { minHeight: minH, paddingVertical: padV },
          pressed && styles.pressed,
          style,
        ]}
        {...rest}
      >
        {busy ? (
          <ActivityIndicator color={colors.brand} />
        ) : (
          <View style={styles.row}>
            {icon ? <AppIcon name={icon} size={iconSize} color={colors.brand} /> : null}
            <Text style={[styles.secondaryLabel, { fontSize: labelSize }]}>{title}</Text>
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
        style={({ pressed }) => [
          styles.danger,
          { minHeight: minH, paddingVertical: padV },
          pressed && styles.pressed,
          style,
        ]}
        {...rest}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <View style={styles.row}>
            {icon ? <AppIcon name={icon} size={iconSize} color="#fff" /> : null}
            <Text style={[styles.label, { fontSize: labelSize }]}>{title}</Text>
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
        style={[styles.grad, { minHeight: minH, paddingVertical: padV }]}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <View style={styles.row}>
            {icon ? <AppIcon name={icon} size={iconSize} color="#fff" /> : null}
            <Text style={[styles.label, { fontSize: labelSize }]}>{title}</Text>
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { color: '#fff', fontWeight: '700' },
  secondary: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: { color: colors.text, fontWeight: '600' },
  danger: {
    borderRadius: radii.md,
    backgroundColor: colors.brandDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
