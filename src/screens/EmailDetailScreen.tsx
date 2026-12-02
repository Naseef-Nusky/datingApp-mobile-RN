import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Pressable,
  Modal,
  Linking,
} from 'react-native';
import { Image } from 'expo-image';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { AppIcon } from '../components/AppIcon';
import { BrandButton } from '../components/BrandButton';
import { ChatVoiceMessageBubble } from '../components/ChatVoiceMessageBubble';
import { handleCreditsError } from '../utils/creditsAccess';
import { colors, radii, spacing } from '../theme';
import type { AppStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';

type Props = NativeStackScreenProps<AppStackParamList, 'EmailDetail'>;

type EmailAttachment = { type?: string; url?: string | null; locked?: boolean; index?: number };

export function EmailDetailScreen({ route, navigation }: Props) {
  const { emailId } = route.params;
  const { user, refreshMe } = useAuth();
  const [email, setEmail] = useState<any>(null);
  const [unlockingIndex, setUnlockingIndex] = useState<number | null>(null);
  const [viewUrl, setViewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/api/messages/emails/${emailId}`);
        setEmail(data);
        if (data?.id && String(data.receiver) === String(user?.id) && !data.isRead) {
          await api.put(`/api/messages/emails/${emailId}/read`).catch(() => {});
        }
      } catch (e: any) {
        Alert.alert('Email', e?.response?.data?.message || 'Failed to load email');
      } finally {
        setLoading(false);
      }
    })();
  }, [emailId, user?.id]);

  const attachments: EmailAttachment[] = Array.isArray(email?.attachments) ? email.attachments : [];

  const unlockCost = (type?: string) => {
    const c = email?.creditCosts || {};
    if (type === 'voice') return Number(c.voiceMessageCredits) || 0;
    if (type === 'video') return Number(c.videoViewCredits ?? c.photoViewCredits) || 0;
    return Number(c.photoViewCredits) || 0;
  };

  /** Cap EmailDetailModal: POST /api/messages/emails/:id/unlock-attachment { index }. */
  const doUnlock = async (index: number) => {
    setUnlockingIndex(index);
    try {
      const { data } = await api.post(`/api/messages/emails/${emailId}/unlock-attachment`, { index });
      setEmail((prev: any) => {
        const next = [...(prev?.attachments || [])];
        if (next[index]) next[index] = { ...next[index], url: data.url, locked: false };
        return { ...prev, attachments: next };
      });
      refreshMe().catch(() => {});
    } catch (e: any) {
      if (!handleCreditsError(navigation, e, 'Unlock attachment')) {
        Alert.alert('Unlock failed', e?.response?.data?.message || 'Failed to unlock attachment');
      }
    } finally {
      setUnlockingIndex(null);
    }
  };

  const confirmUnlock = (index: number) => {
    const att = attachments[index];
    if (!att || unlockingIndex !== null) return;
    const cost = unlockCost(att.type);
    const label = att.type === 'voice' ? 'voice message' : att.type === 'video' ? 'video' : 'photo';
    Alert.alert(
      `View ${label}`,
      cost > 0 ? `Unlock this ${label} for ${cost} credits?` : `Unlock this ${label}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: cost > 0 ? `Unlock (${cost} cr)` : 'Unlock', onPress: () => doUnlock(index) },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  if (!email) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Email not found</Text>
      </View>
    );
  }

  const fromName =
    email.senderData?.profile?.firstName ||
    email.senderData?.email?.split('@')[0] ||
    'Member';
  const otherId =
    String(email.sender) === String(user?.id) ? email.receiver : email.sender;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.subject}>{email.subject || 'No subject'}</Text>
      <Text style={styles.meta}>From: {fromName}</Text>
      <Text style={styles.meta}>
        {email.createdAt ? new Date(email.createdAt).toLocaleString() : ''}
      </Text>
      <View style={styles.bodyBox}>
        <Text style={styles.body}>{email.content || email.message || ''}</Text>
      </View>

      {attachments.length > 0 ? (
        <View style={styles.attachSection}>
          <Text style={styles.attachTitle}>Attachments</Text>
          <View style={styles.attachGrid}>
            {attachments.map((att, idx) => {
              const locked = Boolean(att.locked);
              const busy = unlockingIndex === idx;
              if (att.type === 'voice' && !locked && att.url) {
                return (
                  <View key={idx} style={styles.voiceWrap}>
                    <ChatVoiceMessageBubble src={att.url} />
                  </View>
                );
              }
              if (locked) {
                return (
                  <Pressable key={idx} style={styles.tile} onPress={() => confirmUnlock(idx)} disabled={busy}>
                    {att.type === 'photo' && att.url ? (
                      <Image source={{ uri: att.url }} style={styles.tileImg} contentFit="cover" blurRadius={18} />
                    ) : (
                      <View style={[styles.tileImg, styles.tileLockedBg]} />
                    )}
                    <View style={styles.tileOverlay}>
                      {busy ? (
                        <ActivityIndicator color="#fff" />
                      ) : (
                        <>
                          <AppIcon name="lock" size={22} color="#fff" />
                          <Text style={styles.tileOverlayText}>
                            {att.type === 'voice' ? 'Voice' : att.type === 'video' ? 'View video' : 'View photo'}
                          </Text>
                        </>
                      )}
                    </View>
                  </Pressable>
                );
              }
              if (att.type === 'photo' && att.url) {
                return (
                  <Pressable key={idx} style={styles.tile} onPress={() => setViewUrl(att.url!)}>
                    <Image source={{ uri: att.url }} style={styles.tileImg} contentFit="cover" />
                  </Pressable>
                );
              }
              if (att.type === 'video' && att.url) {
                return (
                  <Pressable
                    key={idx}
                    style={[styles.tile, styles.tileLockedBg, styles.tileCenter]}
                    onPress={() => Linking.openURL(att.url!).catch(() => {})}
                  >
                    <AppIcon name="play-circle" size={30} color="#fff" />
                    <Text style={styles.tileOverlayText}>Play video</Text>
                  </Pressable>
                );
              }
              return null;
            })}
          </View>
        </View>
      ) : null}

      <Modal visible={!!viewUrl} transparent animationType="fade" onRequestClose={() => setViewUrl(null)}>
        <Pressable style={styles.viewer} onPress={() => setViewUrl(null)}>
          {viewUrl ? <Image source={{ uri: viewUrl }} style={styles.viewerImg} contentFit="contain" /> : null}
          <View style={styles.viewerClose}>
            <AppIcon name="times" size={20} color="#fff" />
          </View>
        </Pressable>
      </Modal>

      <BrandButton
        title="Reply"
        icon="reply"
        onPress={() =>
          navigation.navigate('ComposeEmail', {
            receiverId: String(otherId),
            name: fromName,
          })
        }
      />
      <BrandButton
        title="Open chat"
        icon="comments"
        variant="secondary"
        style={{ marginTop: 10 }}
        onPress={() =>
          navigation.navigate('Chat', {
            userId: String(otherId),
            name: fromName,
          })
        }
      />
      <Pressable
        style={styles.delete}
        onPress={() =>
          Alert.alert('Delete email', 'Remove this email?', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: async () => {
                try {
                  await api.delete(`/api/messages/emails/${emailId}`);
                  navigation.goBack();
                } catch (e: any) {
                  Alert.alert('Error', e?.response?.data?.message || 'Delete failed');
                }
              },
            },
          ])
        }
      >
        <Text style={styles.deleteText}>Delete</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.screen, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  subject: { fontSize: 22, fontWeight: '800', color: colors.text },
  meta: { color: colors.muted, marginTop: 6, fontSize: 13 },
  bodyBox: {
    marginTop: 16,
    marginBottom: 20,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  body: { color: colors.text, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.muted },
  attachSection: { marginBottom: 20 },
  attachTitle: { color: colors.text, fontWeight: '700', marginBottom: 10 },
  attachGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  voiceWrap: { width: '100%', minWidth: 200 },
  tile: { width: 110, height: 110, borderRadius: radii.md, overflow: 'hidden' },
  tileImg: { width: '100%', height: '100%' },
  tileLockedBg: { backgroundColor: colors.brandMid },
  tileCenter: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  tileOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tileOverlayText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' },
  viewerImg: { width: '100%', height: '80%' },
  viewerClose: { position: 'absolute', top: 56, right: 20 },
  delete: { marginTop: 18, alignItems: 'center', padding: 12 },
  deleteText: { color: colors.danger, fontWeight: '700' },
});
