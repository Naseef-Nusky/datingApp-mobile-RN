import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Pressable,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { AiBadge } from '../components/AiBadge';
import { BrandButton } from '../components/BrandButton';
import { isAiCompanion, photoUrl, type Profile } from '../types';
import { colors } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

export function ProfileScreen({ route, navigation }: Props) {
  const { userId } = route.params;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/api/profiles/${userId}`);
        setProfile(data);
      } catch (e: any) {
        Alert.alert('Error', e?.response?.data?.message || 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    })();
  }, [userId]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Profile not found</Text>
      </View>
    );
  }

  const img = photoUrl(profile);
  const ai = isAiCompanion(profile);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {img ? (
        <Image source={{ uri: img }} style={styles.hero} contentFit="cover" />
      ) : (
        <View style={[styles.hero, styles.heroFallback]}>
          <Text style={styles.initial}>{(profile.firstName || '?')[0]}</Text>
        </View>
      )}

      <View style={styles.body}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>
            {profile.firstName}
            {profile.age ? `, ${profile.age}` : ''}
          </Text>
          {ai && <AiBadge />}
        </View>
        <Text style={styles.online}>
          {profile.isOnline ? 'Online' : 'Offline'}
          {profile.gender ? ` · ${profile.gender}` : ''}
        </Text>
        <Text style={styles.bio}>{profile.bio || 'No bio yet.'}</Text>

        {ai && (
          <View style={styles.aiNote}>
            <Text style={styles.aiNoteText}>
              This is an AI companion. Chat works like normal dating text. Live calls are not
              available — repeat call requests can create a site-team callback.
            </Text>
          </View>
        )}

        <BrandButton
          title="Open chat"
          icon="comments"
          style={styles.chatBtn}
          onPress={() =>
            navigation.navigate('Chat', {
              userId: String(profile.userId || userId),
              name: profile.firstName || 'Chat',
              isAiCompanion: ai,
            })
          }
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  hero: { width: '100%', height: 320, backgroundColor: colors.brandSoft },
  heroFallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 48, fontWeight: '700', color: colors.brand },
  body: { padding: 16 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: { fontSize: 26, fontWeight: '800', color: colors.text },
  online: { marginTop: 6, color: colors.muted, fontSize: 13 },
  bio: { marginTop: 14, color: colors.text, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.muted },
  aiNote: {
    marginTop: 14,
    backgroundColor: colors.aiBg,
    borderRadius: 12,
    padding: 12,
  },
  aiNoteText: { color: colors.ai, fontSize: 13, lineHeight: 18 },
  chatBtn: { marginTop: 18 },
});
