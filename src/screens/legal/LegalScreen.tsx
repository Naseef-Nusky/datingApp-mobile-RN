import { ScrollView, Text, StyleSheet, View, Pressable, Linking } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import * as WebBrowser from 'expo-web-browser';
import { SITE_URL, SUPPORT_EMAIL } from '../../config';
import { colors, radii } from '../../theme';

type LegalKind = 'Help' | 'Terms' | 'Privacy' | 'Refund' | 'Safety' | 'About';

const WEB_PATH: Partial<Record<LegalKind, string>> = {
  Terms: '/terms',
  Privacy: '/privacy',
  Refund: '/refund',
  Safety: '/safety',
  About: '/about',
  Help: '/help',
};

const COPY: Record<
  LegalKind,
  {
    title: string;
    body: string;
    related?: { label: string; kind: LegalKind }[];
  }
> = {
  Terms: {
    title: 'Terms of Use',
    body:
      'By using Vantage Dating you agree to our Terms of Use, community guidelines, and acceptable use policies. You must be 18 or older. Do not share illegal content, harass members, or attempt to bypass safety systems.\n\nThese Terms work together with our Privacy Policy and Refund & Cancellation Policy. Full legal terms are published on our website and may be updated over time.',
    related: [
      { label: 'Privacy Policy', kind: 'Privacy' },
      { label: 'Refund Policy', kind: 'Refund' },
      { label: 'Safety Policy', kind: 'Safety' },
    ],
  },
  Privacy: {
    title: 'Privacy Policy',
    body:
      'We process account, profile, chat, and payment data to run the dating service. You can request access or deletion subject to legal retention rules.\n\nThis Privacy Policy works together with our Terms of Use and Refund & Cancellation Policy. The full policy is published on our website.',
    related: [
      { label: 'Terms of Use', kind: 'Terms' },
      { label: 'Refund Policy', kind: 'Refund' },
      { label: 'Safety Policy', kind: 'Safety' },
    ],
  },
  Refund: {
    title: 'Refund Policy',
    body:
      'Credit packs and subscriptions are generally non-refundable once delivered, except where required by law or where a billing error is confirmed by support. Contact help for purchase issues.',
    related: [
      { label: 'Terms of Use', kind: 'Terms' },
      { label: 'Privacy Policy', kind: 'Privacy' },
    ],
  },
  Safety: {
    title: 'Safety Policy',
    body:
      'Never send money to people you have not met in person. Report suspicious profiles. Meet in public places. Use the in-app report tools if something feels wrong.',
    related: [
      { label: 'Terms of Use', kind: 'Terms' },
      { label: 'Privacy Policy', kind: 'Privacy' },
      { label: 'Help Center', kind: 'Help' },
    ],
  },
  About: {
    title: 'About Vantage Dating',
    body:
      'Vantage Dating helps adults meet and connect worldwide through chat, email, gifts, and VIP features.',
    related: [
      { label: 'Terms of Use', kind: 'Terms' },
      { label: 'Privacy Policy', kind: 'Privacy' },
      { label: 'Help Center', kind: 'Help' },
    ],
  },
  Help: {
    title: 'Help Center',
    body:
      'Need help? Common topics: login links, credits, subscriptions, reporting, and account settings. You can also email support or open our full help pages on the website.',
    related: [
      { label: 'Terms of Use', kind: 'Terms' },
      { label: 'Privacy Policy', kind: 'Privacy' },
      { label: 'Refund Policy', kind: 'Refund' },
      { label: 'Safety Policy', kind: 'Safety' },
    ],
  },
};

async function openWebPath(path: string) {
  const url = `${SITE_URL}${path}`;
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    await Linking.openURL(url);
  }
}

export function LegalScreen({ kind }: { kind: LegalKind }) {
  const navigation = useNavigation<any>();
  const doc = COPY[kind];
  const webPath = WEB_PATH[kind];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{doc.title}</Text>
      <View style={styles.card}>
        <Text style={styles.body}>{doc.body}</Text>
      </View>

      {webPath ? (
        <Pressable style={styles.primaryLink} onPress={() => openWebPath(webPath)}>
          <Text style={styles.primaryLinkText}>Open full {doc.title.toLowerCase()} on website</Text>
        </Pressable>
      ) : null}

      {doc.related?.length ? (
        <View style={styles.linksCard}>
          <Text style={styles.linksTitle}>Related policies</Text>
          {doc.related.map((item) => (
            <Pressable
              key={item.kind}
              style={styles.linkRow}
              onPress={() => navigation.navigate(item.kind)}
            >
              <Text style={styles.linkText}>{item.label}</Text>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={styles.linksCard}>
        <Text style={styles.linksTitle}>Contact</Text>
        <Pressable
          style={styles.linkRow}
          onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
        >
          <Text style={styles.linkText}>{SUPPORT_EMAIL}</Text>
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => openWebPath('/help')}>
          <Text style={styles.linkText}>Help center (website)</Text>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => openWebPath('/terms')}>
          <Text style={styles.linkText}>Terms of Use (website)</Text>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <Pressable style={[styles.linkRow, styles.linkRowLast]} onPress={() => openWebPath('/privacy')}>
          <Text style={styles.linkText}>Privacy Policy (website)</Text>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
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
    borderRadius: radii.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  body: { color: colors.text, fontSize: 15, lineHeight: 22 },
  primaryLink: {
    marginTop: 14,
    backgroundColor: colors.brand,
    borderRadius: radii.md,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  primaryLinkText: { color: '#fff', fontWeight: '700', fontSize: 14, textAlign: 'center' },
  linksCard: {
    marginTop: 14,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  linksTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.muted,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  linkRowLast: {},
  linkText: { color: colors.brand, fontWeight: '600', fontSize: 15, flex: 1, paddingRight: 8 },
  chevron: { color: colors.muted, fontSize: 20, fontWeight: '300' },
});
