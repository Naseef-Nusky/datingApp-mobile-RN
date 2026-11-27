import { View, StyleSheet } from 'react-native';
import { Logo } from './Logo';

/** Compact logo for dark tab headers. */
export function TabHeaderLogo() {
  return (
    <View style={styles.wrap}>
      <Logo height={28} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginLeft: 4 },
});
