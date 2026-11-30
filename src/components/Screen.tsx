import {
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { colors } from '../theme';

type Props = {
  children: React.ReactNode;
  scroll?: boolean;
  /** Extra bottom padding for tab screens */
  tabSafe?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
};

/** Responsive page shell — centers content on large phones/tablets. */
export function Screen({ children, scroll, tabSafe, style, contentStyle }: Props) {
  const layout = useResponsiveLayout();
  const insets = useSafeAreaInsets();
  const bottomPad = (tabSafe ? layout.tabBarHeight : 24) + Math.max(insets.bottom, 0);

  const shell = [
    styles.content,
    {
      paddingHorizontal: layout.pad,
      paddingBottom: bottomPad,
      maxWidth: layout.maxWidth,
      width: '100%' as const,
      alignSelf: 'center' as const,
    },
    contentStyle,
  ];

  if (scroll) {
    return (
      <ScrollView
        style={[styles.root, style]}
        contentContainerStyle={shell}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    );
  }

  return (
    <View style={[styles.root, styles.fill, { paddingHorizontal: layout.pad }, style]}>
      <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
  content: { flexGrow: 1 },
});
