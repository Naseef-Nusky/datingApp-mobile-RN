import { ScrollView, Text, StyleSheet, View } from 'react-native';
import { colors } from '../../theme';

const COPY: Record<string, { title: string; body: string }> = {
  Terms: {
    title: 'Terms of Use',
    body:
      'By using Vantage Dating you agree to our terms of service, community guidelines, and acceptable use policies. You must be 18 or older. Do not share illegal content, harass members, or attempt to bypass safety systems. Full legal terms are maintained by the site and may be updated over time.',
  },
  Privacy: {
    title: 'Privacy Policy',
    body:
      'We process account, profile, chat, and payment data to run the dating service. You can request access or deletion subject to legal retention rules. AI companion chats are labeled so you know when you are interacting with an automated profile.',
  },
  Refund: {
    title: 'Refund Policy',
    body:
      'Credit packs and subscriptions are generally non-refundable once delivered, except where required by law or where a billing error is confirmed by support. Contact help for purchase issues.',
  },
  Safety: {
    title: 'Safety Policy',
    body:
      'Never send money to people you have not met in person. Report suspicious profiles. Meet in public places. AI companions cannot take live calls; callback requests go to the site team when offered.',
  },
  About: {
    title: 'About Vantage Dating',
    body:
      'Vantage Dating helps adults meet and connect. This React Native app uses the same mobile API as our Capacitor app, including AI companion profiles, chat, gifts, and VIP features.',
  },
  Help: {
    title: 'Help Center',
    body:
      'Need help? Use Account → Help for policies, or contact support through the site help channels. Common topics: login links, credits, subscriptions, reporting, and AI companion gift/callback behaviour.',
  },
};

export function LegalScreen({ kind }: { kind: keyof typeof COPY }) {
  const doc = COPY[kind];
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{doc.title}</Text>
      <View style={styles.card}>
        <Text style={styles.body}>{doc.body}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 12 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  body: { color: colors.text, fontSize: 15, lineHeight: 22 },
});
