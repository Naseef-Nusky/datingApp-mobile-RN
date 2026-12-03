import { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Pressable,
  Alert,
  Modal,
} from 'react-native';
import { Image } from 'expo-image';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { getAppSocket, joinUserRoom } from '../api/socket';
import { AppIcon, type AppIconName } from '../components/AppIcon';
import { BrandButton } from '../components/BrandButton';
import { useAuth } from '../context/AuthContext';
import { useCallAccessDenied } from '../hooks/useCallAccessDenied';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import {
  displayOrDash,
  isAiCompanion,
  lookingForLabel,
  photoUrl,
  type Profile,
} from '../types';
import { lifestyleHasAny, normalizeProfile } from '../utils/profileDetails';
import { createSafeChannelName } from '../utils/agoraUtils';
import { colors, radii } from '../theme';
import type { RootStackParamList } from '../navigation/types';
import { TodayStatusIcon, todayStatusLabel, todayStatusOption } from '../components/TodayIAmModal';
import { ensureCanMakeCall, ensureCanOpenChat, ensureCanSendEmailAccess } from '../utils/creditsAccess';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

type Action = {
  key: string;
  label: string;
  icon: AppIconName;
  onPress: () => void;
  primary?: boolean;
};

type OutgoingCall = {
  callType: 'video' | 'voice';
  channelName: string;
  receiverId: string;
};

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

export function ProfileScreen({ route, navigation }: Props) {
  const { userId, openChat } = route.params;
  const { user } = useAuth();
  const layout = useResponsiveLayout();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [inContacts, setInContacts] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outgoingCall, setOutgoingCall] = useState<OutgoingCall | null>(null);
  const outgoingCallRef = useRef<OutgoingCall | null>(null);

  const ownerId = String(profile?.userId || userId);
  const ai = isAiCompanion(profile);
  const avatarUri = photoUrl(profile);

  useCallAccessDenied({
    navigation,
    peerUserId: ownerId,
    peerName: profile?.firstName || 'Chat',
  });

  const load = useCallback(async () => {
    try {
      const [{ data }, convRes] = await Promise.all([
        api.get(`/api/profiles/${userId}`),
        api.get('/api/messages/conversations').catch(() => ({ data: [] })),
      ]);
      const normalized = normalizeProfile(data);
      setProfile(normalized);
      const list = Array.isArray(convRes.data) ? convRes.data : [];
      setInContacts(
        list.some(
          (c: any) =>
            String(c.userId || c.user?.id) === String(normalized?.userId || userId)
        )
      );
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!openChat || !profile) return;
    let cancelled = false;
    (async () => {
      const peerId = String(profile.userId || userId);
      const peerIsAi = isAiCompanion(profile);
      if (!(await ensureCanOpenChat(navigation, { receiverId: peerId, skipForAi: peerIsAi }))) {
        navigation.setParams({ openChat: undefined });
        return;
      }
      if (cancelled) return;
      navigation.navigate('Chat', {
        userId: peerId,
        name: profile.firstName || 'Chat',
        avatar: photoUrl(profile),
        isAiCompanion: peerIsAi,
      });
      navigation.setParams({ openChat: undefined });
    })();
    return () => {
      cancelled = true;
    };
  }, [openChat, profile, navigation, userId]);

  const openChatNow = async () => {
    if (!(await ensureCanOpenChat(navigation, { receiverId: ownerId, skipForAi: ai }))) return;
    navigation.navigate('Chat', {
      userId: ownerId,
      name: profile?.firstName || 'Chat',
      avatar: photoUrl(profile),
      isAiCompanion: ai,
    });
  };

  const openEmail = async () => {
    if (!(await ensureCanSendEmailAccess(navigation))) return;
    navigation.navigate('ComposeEmail', {
      receiverId: ownerId,
      name: profile?.firstName || undefined,
    });
  };

  const openPresents = () => {
    navigation.navigate('Presents', { receiverId: ownerId, name: profile?.firstName });
  };

  const toggleContact = async () => {
    setBusy(true);
    try {
      const content = inContacts
        ? 'Removed you from my contacts.'
        : 'Added you to my contacts.';
      await api.post('/api/messages', {
        receiverId: ownerId,
        content,
        messageType: 'text',
      });
      setInContacts(!inContacts);
      Alert.alert('Contacts', inContacts ? 'Removed from contacts' : 'Added to contacts');
    } catch (e: any) {
      Alert.alert('Contacts', e?.response?.data?.message || 'Could not update contacts');
    } finally {
      setBusy(false);
    }
  };

  const clearOutgoingCall = useCallback(() => {
    setOutgoingCall(null);
    outgoingCallRef.current = null;
  }, []);

  const cancelOutgoingCall = useCallback(async () => {
    const current = outgoingCallRef.current;
    try {
      const s = await getAppSocket();
      if (s.connected && user?.id && current) {
        s.emit('call-cancel', {
          callerId: String(user.id),
          receiverId: String(current.receiverId),
        });
      }
    } catch {
      /* ignore */
    }
    clearOutgoingCall();
  }, [user?.id, clearOutgoingCall]);

  // Frontend-style: keep waiting UI until accept/reject (no "request sent" alert).
  useEffect(() => {
    if (!outgoingCall || !user?.id) return;
    let cancelled = false;
    let sock: Awaited<ReturnType<typeof getAppSocket>> | null = null;

    const onAccepted = () => {
      const current = outgoingCallRef.current;
      if (!current) return;
      clearOutgoingCall();
      navigation.navigate('Call', {
        peerUserId: current.receiverId,
        peerName: profile?.firstName || 'Call',
        callType: current.callType,
        channelName: current.channelName,
        role: 'caller',
      });
    };
    const onRejected = () => {
      clearOutgoingCall();
      Alert.alert('Call', 'Call was declined.');
    };
    const onError = () => {
      // useCallAccessDenied handles AI / credits messaging; just clear waiting UI.
      clearOutgoingCall();
    };

    (async () => {
      try {
        sock = await getAppSocket();
        if (cancelled) return;
        joinUserRoom(String(user.id));
        sock.on('call-accepted', onAccepted);
        sock.on('call-rejected', onRejected);
        sock.on('call-request-error', onError);
      } catch {
        /* ignore */
      }
    })();

    return () => {
      cancelled = true;
      sock?.off('call-accepted', onAccepted);
      sock?.off('call-rejected', onRejected);
      sock?.off('call-request-error', onError);
    };
  }, [outgoingCall, user?.id, navigation, profile?.firstName, clearOutgoingCall]);

  const requestCall = async (callType: 'video' | 'voice') => {
    // AI companions: no live A/V — open chat (Cap skips chat-access here) so they can reply in-thread.
    if (ai) {
      navigation.navigate('Chat', {
        userId: ownerId,
        name: profile?.firstName || 'Chat',
        avatar: photoUrl(profile),
        isAiCompanion: true,
      });
      try {
        const s = await getAppSocket();
        if (user?.id) joinUserRoom(String(user.id));
        if (s.connected && user?.id) {
          s.emit('call-request', {
            callerId: String(user.id),
            receiverId: ownerId,
            callType,
            channelName: `ai-no-call-${user.id}-${ownerId}`,
          });
        }
      } catch {
        /* chat still opened */
      }
      return;
    }

    setBusy(true);
    try {
      if (!(await ensureCanMakeCall(navigation, callType))) return;

      const channelName = createSafeChannelName('call', String(user?.id || ''), ownerId);
      const outgoing: OutgoingCall = {
        callType,
        channelName,
        receiverId: ownerId,
      };

      try {
        const s = await getAppSocket();
        if (user?.id) joinUserRoom(String(user.id));
        if (s.connected && user?.id) {
          s.emit('call-request', {
            callerId: String(user.id),
            receiverId: ownerId,
            callType,
            channelName,
          });
        }
      } catch {
        /* notification fallback below */
      }

      try {
        await api.post('/api/notifications', {
          receiverId: ownerId,
          type: 'call_request',
          title: callType === 'video' ? 'Video chat request' : 'Voice call request',
          message: `${user?.email || 'Someone'} wants to ${
            callType === 'video' ? 'video chat' : 'voice call'
          } with you`,
          relatedId: ownerId,
          relatedType: callType === 'video' ? 'video_call' : 'voice_call',
        });
      } catch {
        /* socket notify is enough */
      }

      // Match frontend: show waiting UI (not an alert) until they accept/decline.
      outgoingCallRef.current = outgoing;
      setOutgoingCall(outgoing);
    } catch (e: any) {
      Alert.alert('Call', e?.response?.data?.message || 'Could not start call request');
      clearOutgoingCall();
    } finally {
      setBusy(false);
    }
  };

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
  const photos = Array.isArray(profile.photos) ? profile.photos : [];
  const interests = Array.isArray(profile.interests) ? profile.interests : [];
  const lifestyle = profile.lifestyle || {};
  const location = profile.location || {};
  const preferences = profile.preferences || {};
  const persona = profile.aiPersona || null;
  const liveIn = [location.city, location.country].filter(Boolean).join(', ');
  const languages = Array.isArray(lifestyle.languages)
    ? lifestyle.languages.filter(Boolean).join(', ')
    : '';
  const lookingAge =
    preferences.ageRange?.min != null
      ? `${preferences.ageRange.min} years and older`
      : preferences.ageRange?.max != null
        ? `up to ${preferences.ageRange.max}`
        : '';

  const aboutRowsRaw: { label: string; value: string }[] = [
    { label: 'Zodiac sign', value: lifestyle.zodiac || '' },
    { label: 'Live in', value: liveIn },
    { label: 'Work as', value: lifestyle.work || '' },
    { label: 'Education', value: lifestyle.education || '' },
    { label: 'Know', value: languages },
    { label: 'Relationship', value: lifestyle.relationship || '' },
    {
      label: 'Have kids',
      value:
        lifestyle.haveKids === undefined || lifestyle.haveKids === null
          ? ''
          : lifestyle.haveKids
            ? 'Yes'
            : 'No',
    },
    { label: 'Smoke', value: lifestyle.smoke || '' },
    { label: 'Drink', value: lifestyle.drink || '' },
    { label: 'Height', value: lifestyle.height || '' },
    { label: 'Body type', value: lifestyle.bodyType || '' },
    { label: 'Eyes', value: lifestyle.eyes || '' },
    { label: 'Hair', value: lifestyle.hair || '' },
  ];

  // AI companions often have empty lifestyle — fill About Me from persona
  if (ai && persona) {
    aboutRowsRaw.unshift(
      { label: 'Personality', value: persona.humourStyle || '' },
      {
        label: 'Chat style',
        value: [persona.messageLength, persona.emojiUse ? `${persona.emojiUse} emoji` : '']
          .filter(Boolean)
          .join(' · '),
      }
    );
  }

  const filledAbout = aboutRowsRaw.filter((r) => String(r.value || '').trim());
  const aboutRows =
    filledAbout.length > 0
      ? filledAbout
      : aboutRowsRaw.map((r) => ({ ...r, value: displayOrDash(r.value) }));

  const actions: Action[] = [
    { key: 'chat', label: 'Chat', icon: 'comments', onPress: openChatNow, primary: true },
    { key: 'email', label: 'Email', icon: 'envelope', onPress: openEmail },
    { key: 'gift', label: 'Present', icon: 'gift', onPress: openPresents },
    { key: 'voice', label: 'Voice', icon: 'phone', onPress: () => requestCall('voice') },
    { key: 'video', label: 'Video', icon: 'video-camera', onPress: () => requestCall('video') },
  ];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {img ? (
        <Image source={{ uri: img }} style={[styles.hero, { height: layout.heroH }]} contentFit="cover" />
      ) : (
        <View style={[styles.hero, styles.heroFallback, { height: layout.heroH }]}>
          <Text style={[styles.initial, { fontSize: layout.font.title + 16 }]}>
            {(profile.firstName || '?')[0]}
          </Text>
        </View>
      )}

      <View
        style={[
          styles.body,
          {
            paddingHorizontal: layout.pad,
            maxWidth: layout.maxWidth,
            width: '100%',
            alignSelf: 'center',
          },
        ]}
      >
        <View style={styles.topRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.nameRow}>
              <Text style={[styles.name, { fontSize: layout.font.title }]} numberOfLines={2}>
                {profile.firstName}
                {profile.lastName ? ` ${profile.lastName}` : ''}
                {profile.age ? `, ${profile.age}` : ''}
              </Text>
            </View>
            <Text style={styles.online}>
              {profile.isOnline ? 'Online' : 'Offline'}
              {profile.gender ? ` · ${profile.gender}` : ''}
              {location.city ? ` · ${location.city}` : ''}
            </Text>
            {profile.todayStatus ? (
              <View
                style={[
                  styles.todayChip,
                  {
                    backgroundColor: todayStatusOption(profile.todayStatus)?.soft || colors.brandSoft,
                  },
                ]}
              >
                <TodayStatusIcon status={profile.todayStatus} size={13} />
                <Text
                  style={[
                    styles.todayStatus,
                    { color: todayStatusOption(profile.todayStatus)?.color || colors.brand },
                  ]}
                >
                  {todayStatusLabel(profile.todayStatus)}
                </Text>
              </View>
            ) : null}
          </View>
          <Pressable style={styles.starBtn} onPress={toggleContact} disabled={busy}>
            <AppIcon name="star" size={18} color={inContacts ? '#D97706' : colors.muted} />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>About</Text>
        <Text style={styles.bio}>{profile.bio || 'No bio yet.'}</Text>

        {/* Action bar */}
        <View style={[styles.actions, layout.isCompact && styles.actionsCompact]}>
          {actions.map((a) => (
            <Pressable
              key={a.key}
              style={[
                styles.actionBtn,
                a.primary && styles.actionPrimary,
                layout.isCompact && styles.actionBtnCompact,
              ]}
              onPress={a.onPress}
              disabled={busy}
            >
              <AppIcon name={a.icon} size={16} color={a.primary ? '#fff' : colors.brand} />
              <Text style={[styles.actionLabel, a.primary && styles.actionLabelPrimary]}>
                {a.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <BrandButton title="Open chat" icon="comments" style={styles.chatBtn} onPress={openChatNow} />

        {/* Interests — same block as frontend */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>My Interests</Text>
          {interests.length > 0 ? (
            <View style={styles.chips}>
              {interests.map((interest) => (
                <View key={interest} style={styles.chip}>
                  <Text style={styles.chipText}>{interest}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.muted}>No interests yet</Text>
          )}
        </View>

        {/* About Me details */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>About Me</Text>
          {aboutRows.map((row) => (
            <DetailRow key={row.label} label={row.label} value={row.value} />
          ))}
          {ai && persona?.characterBrief ? (
            <View style={styles.characterBox}>
              <Text style={styles.characterLabel}>Character</Text>
              <Text style={styles.characterText}>{persona.characterBrief}</Text>
            </View>
          ) : null}
          {ai && !lifestyleHasAny(lifestyle) && !persona ? (
            <Text style={styles.muted}>Profile details will appear when updated in CRM.</Text>
          ) : null}
        </View>

        {/* Looking for */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>I'm Looking for</Text>
          <Text style={styles.lookingLine}>
            {lookingForLabel(preferences.lookingFor)}
            {lookingAge ? `, ${lookingAge}` : ''}
          </Text>
          {preferences.description ? (
            <Text style={styles.lookingDesc}>{preferences.description}</Text>
          ) : null}
        </View>

        {photos.length > 1 ? (
          <View style={styles.gallery}>
            <Text style={styles.galleryTitle}>Photos ({photos.length})</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {photos.slice(0, 12).map((p, i) => {
                const uri = typeof p === 'string' ? p : p?.url;
                if (!uri) return null;
                return (
                  <Image
                    key={`${uri}-${i}`}
                    source={{ uri }}
                    style={styles.thumb}
                    contentFit="cover"
                  />
                );
              })}
            </ScrollView>
          </View>
        ) : null}
      </View>

      {/* Frontend-style outgoing call waiting UI */}
      <Modal visible={Boolean(outgoingCall)} transparent animationType="fade">
        <View style={styles.callBackdrop}>
          <View style={styles.callCard}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.callAvatar} contentFit="cover" />
            ) : (
              <View style={styles.callAvatarFallback}>
                <Text style={styles.callInitial}>
                  {(profile?.firstName || '?')[0]?.toUpperCase()}
                </Text>
              </View>
            )}
            <Text style={styles.callName}>{profile?.firstName || 'Calling…'}</Text>
            <Text style={styles.callType}>
              {outgoingCall?.callType === 'video' ? 'Video' : 'Voice'} Call
            </Text>
            <View style={styles.callDots}>
              <View style={[styles.callDot, styles.callDotA]} />
              <View style={[styles.callDot, styles.callDotB]} />
              <View style={[styles.callDot, styles.callDotC]} />
            </View>
            <Text style={styles.callWait}>
              Waiting for {profile?.firstName || 'them'} to accept…
            </Text>
            <Pressable style={styles.callCancel} onPress={cancelOutgoingCall}>
              <Text style={styles.callCancelText}>Cancel Call</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  hero: { width: '100%', backgroundColor: colors.brandSoft },
  heroFallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { fontWeight: '700', color: colors.brand },
  body: { paddingVertical: 16 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: { fontWeight: '800', color: colors.text, flexShrink: 1 },
  online: { marginTop: 6, color: colors.muted, fontSize: 13 },
  todayChip: {
    marginTop: 8,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  todayStatus: { fontSize: 12, fontWeight: '700' },
  starBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    marginTop: 16,
    marginBottom: 6,
    fontWeight: '800',
    color: colors.text,
    fontSize: 16,
  },
  bio: { color: colors.text, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.muted },
  aiNote: {
    marginTop: 14,
    backgroundColor: colors.aiBg,
    borderRadius: 12,
    padding: 12,
  },
  aiNoteText: { color: colors.ai, fontSize: 13, lineHeight: 18 },
  actions: {
    marginTop: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionsCompact: { justifyContent: 'space-between' },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionBtnCompact: { flexGrow: 1, justifyContent: 'center', minWidth: '30%' },
  actionPrimary: { backgroundColor: colors.brand, borderColor: colors.brand },
  actionLabel: { color: colors.brand, fontWeight: '700', fontSize: 13 },
  actionLabelPrimary: { color: '#fff' },
  chatBtn: { marginTop: 16 },
  card: {
    marginTop: 16,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  cardTitle: { fontWeight: '800', color: colors.text, fontSize: 16, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: colors.brandSoft,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipText: { color: colors.brand, fontWeight: '600', fontSize: 13 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  detailLabel: { color: colors.muted, fontWeight: '600', fontSize: 13, flex: 1 },
  detailValue: { color: colors.text, fontSize: 13, flex: 1.2, textAlign: 'right' },
  characterBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  characterLabel: { color: colors.muted, fontWeight: '700', fontSize: 12, marginBottom: 6 },
  characterText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  lookingLine: { color: colors.text, fontSize: 14, fontWeight: '600' },
  lookingDesc: { marginTop: 8, color: colors.muted, fontSize: 13, lineHeight: 20 },
  gallery: { marginTop: 20 },
  galleryTitle: { fontWeight: '700', color: colors.text, marginBottom: 10 },
  thumb: {
    width: 88,
    height: 88,
    borderRadius: 12,
    marginRight: 8,
    backgroundColor: colors.brandSoft,
  },
  callBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  callCard: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    padding: 28,
    alignItems: 'center',
    marginBottom: 24,
  },
  callAvatar: { width: 112, height: 112, borderRadius: 56, marginBottom: 16 },
  callAvatarFallback: {
    width: 112,
    height: 112,
    borderRadius: 56,
    marginBottom: 16,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callInitial: { color: '#fff', fontSize: 40, fontWeight: '800' },
  callName: { fontSize: 22, fontWeight: '800', color: colors.text },
  callType: { marginTop: 6, color: colors.muted, fontWeight: '600' },
  callDots: { flexDirection: 'row', gap: 8, marginTop: 16, marginBottom: 12 },
  callDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#EAB308' },
  callDotA: { opacity: 1 },
  callDotB: { opacity: 0.7 },
  callDotC: { opacity: 0.45 },
  callWait: { color: colors.muted, textAlign: 'center', marginBottom: 20, fontSize: 14 },
  callCancel: {
    backgroundColor: '#EF4444',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
    minWidth: '80%',
    alignItems: 'center',
  },
  callCancelText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
