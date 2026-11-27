import { View, Text, Pressable, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../navigation/types';
import { Logo } from '../components/Logo';
import { BrandButton } from '../components/BrandButton';
import { brandGradient, colors, radii } from '../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  return (
    <LinearGradient
      colors={[colors.header, colors.brandDark, colors.brand]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.root}
    >
      <View style={styles.card}>
        <Logo height={56} style={styles.logo} />
        <Text style={styles.headline}>Worldwide Online Dating</Text>
        <Text style={styles.tag}>Connect virtually with like-minded people across the globe.</Text>

        <BrandButton title="Give it a try!" onPress={() => navigation.navigate('SignupEmail')} />

        <BrandButton
          title="Sign in with password"
          variant="secondary"
          style={styles.secondary}
          onPress={() => navigation.navigate('Login')}
        />

        <Pressable onPress={() => navigation.navigate('Register')}>
          <Text style={styles.link}>Create account</Text>
        </Pressable>
        <Pressable onPress={() => navigation.navigate('Help')}>
          <Text style={styles.linkMuted}>Help & policies</Text>
        </Pressable>
      </View>
      <View style={styles.accentBar}>
        <LinearGradient
          colors={[...brandGradient.colors]}
          start={brandGradient.start}
          end={brandGradient.end}
          style={styles.accentFill}
        />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.xl,
    padding: 28,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  logo: { marginBottom: 20 },
  headline: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  tag: {
    marginBottom: 24,
    color: colors.muted,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  secondary: { marginTop: 12 },
  link: {
    color: colors.brand,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 18,
    marginBottom: 10,
  },
  linkMuted: { color: colors.muted, textAlign: 'center', fontSize: 13 },
  accentBar: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 18,
    marginHorizontal: 40,
  },
  accentFill: { flex: 1 },
});
