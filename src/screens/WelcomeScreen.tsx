import { View, Text, Pressable, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../navigation/types';
import { useLanguage } from '../context/LanguageContext';
import { Logo } from '../components/Logo';
import { BrandButton } from '../components/BrandButton';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { brandGradient, colors, radii } from '../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  const { t } = useLanguage();
  const layout = useResponsiveLayout();
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      colors={[colors.header, colors.brandDark, colors.brand]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.root,
        {
          paddingTop: Math.max(insets.top, 16),
          paddingBottom: Math.max(insets.bottom, 16),
          paddingHorizontal: layout.pad,
        },
      ]}
    >
      <View
        style={[
          styles.card,
          {
            width: '100%',
            maxWidth: 560,
            alignSelf: 'center',
            paddingHorizontal: layout.isCompact ? 20 : 28,
            paddingVertical: layout.isCompact ? 20 : 28,
          },
        ]}
      >
        <Logo height={layout.isCompact ? 44 : layout.isTablet ? 72 : 56} style={styles.logo} />
        <Text
          style={[
            styles.headline,
            { fontSize: layout.font.hero, lineHeight: layout.line.hero },
          ]}
        >
          {t('landing.globalDating', 'Worldwide Online Dating')}
        </Text>
        <Text
          style={[
            styles.tag,
            { fontSize: layout.font.md, lineHeight: layout.line.md },
          ]}
        >
          {t('landing.globalDatingSub', 'Connect virtually with like-minded people across the globe.')}
        </Text>

        <BrandButton title={t('landing.takeAChance', 'Give it a try!')} onPress={() => navigation.navigate('SignupEmail')} />

        <BrandButton
          title={t('auth.signInWithPassword', 'Sign in with password')}
          variant="secondary"
          style={styles.secondary}
          onPress={() => navigation.navigate('Login')}
        />

        <Pressable onPress={() => navigation.navigate('Register')}>
          <Text style={[styles.link, { fontSize: layout.font.lg }]}>
            {t('auth.createAccount', 'Create account')}
          </Text>
        </Pressable>

        <Text style={[styles.legal, { fontSize: layout.font.sm, lineHeight: layout.line.sm }]}>
          By continuing you agree to our{' '}
          <Text style={styles.legalLink} onPress={() => navigation.navigate('Terms')}>
            Terms & Conditions
          </Text>
          ,{' '}
          <Text style={styles.legalLink} onPress={() => navigation.navigate('Privacy')}>
            Privacy Policy
          </Text>
          {' '}and{' '}
          <Text style={styles.legalLink} onPress={() => navigation.navigate('Refund')}>
            Refund Policy
          </Text>
          .
        </Text>

        <Pressable onPress={() => navigation.navigate('Help')}>
          <Text style={[styles.linkMuted, { fontSize: layout.font.sm }]}>
            {t('nav.helpCenter', 'Help & policies')}
          </Text>
        </Pressable>
      </View>
      <View style={[styles.accentBar, { maxWidth: 360, width: '70%', alignSelf: 'center' }]}>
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
    alignItems: 'center',
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.xl,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  logo: { marginBottom: 20 },
  headline: {
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  tag: {
    marginBottom: 24,
    color: colors.muted,
    textAlign: 'center',
  },
  secondary: { marginTop: 12 },
  link: {
    color: colors.brand,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 18,
    marginBottom: 10,
  },
  linkMuted: { color: colors.muted, textAlign: 'center' },
  legal: {
    color: colors.muted,
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 8,
  },
  legalLink: { color: colors.brand, fontWeight: '600', textDecorationLine: 'underline' },
  accentBar: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 18,
    alignSelf: 'center',
  },
  accentFill: { flex: 1 },
});
