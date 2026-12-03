import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { AppIcon } from '../components/AppIcon';
import { useAuth } from '../context/AuthContext';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import type { AppStackParamList } from '../navigation/types';
import { photoUrl, type Profile } from '../types';
import { useChatVoiceRecorder } from '../hooks/useChatVoiceRecorder';
import {
  appendChatFile,
  chooseImageSource,
  inferChatMessageType,
  type ChatUploadFile,
} from '../utils/chatMedia';
import { CONTACT_INFO_WARNING, isContactInfoBlockedError } from '../utils/contactInfoBlock';
import { ensureCanSendEmailAccess } from '../utils/creditsAccess';
import { colors, radii } from '../theme';

type Props = NativeStackScreenProps<AppStackParamList, 'ComposeEmail'>;

/** Same shape Cap InboxEmailComposer sends in `attachments` (JSON). */
type EmailAttachment = { type: 'photo' | 'voice' | 'video'; url: string };

function formatRecordingTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, '0')}`;
}

function profileImage(p?: Profile | null) {
  if (!p) return null;
  return (p as any).profileImage || photoUrl(p);
}

export function ComposeEmailScreen({ route, navigation }: Props) {
  const { refreshMe } = useAuth();
  const layout = useResponsiveLayout();
  const initialReceiverId = route.params?.receiverId || '';
  const initialName = route.params?.name || '';

  const [receiverId, setReceiverId] = useState(initialReceiverId);
  const [receiverProfile, setReceiverProfile] = useState<Profile | null>(null);
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [searching, setSearching] = useState(false);
  const [showSearch, setShowSearch] = useState(!initialReceiverId);
  const [attachments, setAttachments] = useState<EmailAttachment[]>([]);
  const [uploading, setUploading] = useState(false);

  const goEmails = useCallback(() => {
    navigation.navigate('MainTabs', { screen: 'Emails' });
  }, [navigation]);

  const fetchReceiverProfile = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const { data } = await api.get(`/api/profiles/${id}`);
      setReceiverProfile(data || null);
    } catch {
      if (initialName) {
        setReceiverProfile({
          userId: id,
          firstName: initialName,
        } as Profile);
      }
    }
  }, [initialName]);

  useEffect(() => {
    if (receiverId) {
      fetchReceiverProfile(receiverId);
      setShowSearch(false);
    }
  }, [receiverId, fetchReceiverProfile]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ok = await ensureCanSendEmailAccess(navigation);
      if (!ok && !cancelled) navigation.goBack();
    })();
    return () => {
      cancelled = true;
    };
  }, [navigation]);

  useEffect(() => {
    navigation.setOptions({
      title: 'Compose email',
      headerRight: () => (
        <Pressable onPress={goEmails} hitSlop={12} style={{ paddingHorizontal: 8 }}>
          <AppIcon name="times" size={18} color={colors.headerText} />
        </Pressable>
      ),
    });
  }, [navigation, goEmails]);

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (query.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const { data } = await api.get('/api/profiles', {
        params: { search: query.trim(), limit: 10 },
      });
      const list = Array.isArray(data) ? data : data?.profiles || data?.results || [];
      setSearchResults(list);
      setShowSearch(true);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleSelectReceiver = (profile: Profile) => {
    const id = String(profile.userId || profile.id || '');
    if (!id) return;
    setReceiverId(id);
    setReceiverProfile(profile);
    setSearchQuery('');
    setSearchResults([]);
    setShowSearch(false);
  };

  const clearReceiver = () => {
    setReceiverId('');
    setReceiverProfile(null);
    setShowSearch(true);
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleInsufficientCredits = (err: any) => {
    const data = err?.response?.data;
    const code = data?.code || data?.errorCode;
    const msg = String(data?.message || '').toLowerCase();
    if (code === 'INSUFFICIENT_CREDITS' || msg.includes('credit') || err?.response?.status === 402) {
      Alert.alert('Credits', data?.message || 'Not enough credits to send this email.', [
        { text: 'Get credits', onPress: () => navigation.navigate('Credits') },
        { text: 'OK', style: 'cancel' },
      ]);
      return true;
    }
    return false;
  };

  /** Cap: POST /api/messages/upload (multipart `file` + `receiverId`) → { url, messageType }. */
  const uploadAttachment = useCallback(
    async (file: ChatUploadFile) => {
      if (!receiverId) {
        Alert.alert('Recipient', 'Choose a recipient before adding attachments.');
        return;
      }
      setUploading(true);
      try {
        const form = new FormData();
        appendChatFile(form, file);
        form.append('receiverId', String(receiverId));
        const { data } = await api.post('/api/messages/upload', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 120000,
        });
        if (!data?.url) throw new Error('Upload failed');
        const mt = data.messageType || inferChatMessageType(file);
        const type: EmailAttachment['type'] =
          mt === 'voice' ? 'voice' : mt === 'video' ? 'video' : 'photo';
        setAttachments((prev) => [...prev, { type, url: data.url }]);
      } catch (e: any) {
        Alert.alert('Attachment', e?.response?.data?.message || e?.message || 'Failed to upload attachment');
      } finally {
        setUploading(false);
      }
    },
    [receiverId]
  );

  const addPhoto = async () => {
    if (uploading || loading) return;
    const file = await chooseImageSource();
    if (file) await uploadAttachment(file);
  };

  const { isStarting, isVoiceActive, recordingTime, startLockedRecording, sendRecording, cancelRecording } =
    useChatVoiceRecorder({
      onRecorded: uploadAttachment,
      blocked: uploading || loading || !receiverId,
    });

  const removeAttachment = (index: number) =>
    setAttachments((prev) => prev.filter((_, i) => i !== index));

  const send = async () => {
    if (!receiverId) {
      Alert.alert('Recipient', 'Please select a recipient');
      return;
    }
    if (!content.trim() && attachments.length === 0) {
      Alert.alert('Message', 'Please enter email content or add an attachment');
      return;
    }
    if (!(await ensureCanSendEmailAccess(navigation))) return;

    setLoading(true);
    try {
      await api.post('/api/messages/send-email', {
        receiverId,
        subject: subject.trim() || undefined,
        content: content.trim(),
        // Backend requires content or media — fall back to the first attachment like Cap's `media` upload.
        mediaUrl: !content.trim() && attachments[0] ? attachments[0].url : undefined,
        attachments: attachments.length ? attachments : undefined,
      });
      try {
        await refreshMe();
      } catch {
        /* ignore */
      }
      Alert.alert('Sent', 'Email sent successfully!', [{ text: 'OK', onPress: goEmails }]);
    } catch (e: any) {
      if (isContactInfoBlockedError(e)) {
        Alert.alert('Not allowed', CONTACT_INFO_WARNING);
      } else if (!handleInsufficientCredits(e)) {
        Alert.alert('Error', e?.response?.data?.message || 'Failed to send email');
      }
    } finally {
      setLoading(false);
    }
  };

  const avatar = profileImage(receiverProfile);
  const canSend = Boolean(
    receiverId && (content.trim() || attachments.length) && !loading && !uploading && !isVoiceActive
  );

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingHorizontal: layout.pad,
            maxWidth: layout.isTablet ? layout.maxWidth : undefined,
            width: layout.isTablet ? '100%' : undefined,
            alignSelf: layout.isTablet ? 'center' : undefined,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.heading}>Compose Email</Text>
        <Text style={styles.sub}>Send a message via email</Text>

        <Text style={styles.label}>To</Text>
        {receiverProfile ? (
          <View style={styles.recipientCard}>
            {avatar ? (
              <Image source={{ uri: avatar }} style={styles.avatar} contentFit="cover" />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarText}>
                  {(receiverProfile.firstName || '?')[0]?.toUpperCase()}
                </Text>
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.recipientName} numberOfLines={1}>
                {receiverProfile.firstName}
                {receiverProfile.lastName ? ` ${receiverProfile.lastName}` : ''}
              </Text>
              {receiverProfile.age != null ? (
                <Text style={styles.recipientMeta}>{receiverProfile.age} years old</Text>
              ) : null}
            </View>
            <Pressable onPress={clearReceiver} hitSlop={10} style={styles.clearBtn}>
              <AppIcon name="times" size={16} color={colors.muted} />
            </Pressable>
          </View>
        ) : (
          <View>
            <View style={styles.searchWrap}>
              <AppIcon name="search" size={14} color={colors.muted} />
              <TextInput
                style={styles.searchInput}
                value={searchQuery}
                onChangeText={handleSearch}
                onFocus={() => setShowSearch(true)}
                placeholder="Search for a user..."
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {searching ? <ActivityIndicator size="small" color={colors.brand} /> : null}
            </View>
            {showSearch && searchResults.length > 0 ? (
              <View style={styles.results}>
                {searchResults.map((profile) => {
                  const id = String(profile.userId || profile.id || '');
                  const img = profileImage(profile);
                  return (
                    <Pressable
                      key={id || profile.firstName}
                      style={styles.resultRow}
                      onPress={() => handleSelectReceiver(profile)}
                    >
                      {img ? (
                        <Image source={{ uri: img }} style={styles.avatarSm} contentFit="cover" />
                      ) : (
                        <View style={[styles.avatarSm, styles.avatarFallback]}>
                          <Text style={styles.avatarTextSm}>
                            {(profile.firstName || '?')[0]?.toUpperCase()}
                          </Text>
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.resultName}>
                          {profile.firstName}
                          {profile.lastName ? ` ${profile.lastName}` : ''}
                        </Text>
                        {profile.age != null ? (
                          <Text style={styles.recipientMeta}>{profile.age} years old</Text>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            {showSearch && searchQuery.trim().length >= 2 && !searching && searchResults.length === 0 ? (
              <Text style={styles.emptySearch}>No users found</Text>
            ) : null}
          </View>
        )}

        <Text style={styles.label}>Subject (optional)</Text>
        <TextInput
          style={styles.input}
          value={subject}
          onChangeText={setSubject}
          placeholder="Email subject..."
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>Message</Text>
        <TextInput
          style={[styles.input, styles.body]}
          value={content}
          onChangeText={setContent}
          placeholder="Write your message here..."
          placeholderTextColor={colors.muted}
          multiline
          textAlignVertical="top"
        />

        <Text style={styles.label}>Attachments</Text>
        {attachments.length > 0 ? (
          <View style={styles.attachRow}>
            {attachments.map((a, i) => (
              <View key={`${a.url}-${i}`} style={styles.attachThumb}>
                {a.type === 'photo' ? (
                  <Image source={{ uri: a.url }} style={styles.attachImg} contentFit="cover" />
                ) : (
                  <View style={[styles.attachImg, styles.attachVoice]}>
                    <AppIcon name={a.type === 'voice' ? 'microphone' : 'video-camera'} size={22} color={colors.brand} />
                    <Text style={styles.attachVoiceText}>{a.type === 'voice' ? 'Voice' : 'Video'}</Text>
                  </View>
                )}
                <Pressable style={styles.attachRemove} onPress={() => removeAttachment(i)} hitSlop={6}>
                  <AppIcon name="times" size={10} color="#fff" />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
        {isVoiceActive ? (
          <View style={styles.recordingBar}>
            <Pressable onPress={cancelRecording} hitSlop={8} style={styles.attachBtn}>
              <AppIcon name="times" size={16} color={colors.danger} />
            </Pressable>
            <View style={styles.recordingDot} />
            <Text style={styles.recordingTime}>{formatRecordingTime(recordingTime)}</Text>
            <Text style={styles.recordingHint}>{isStarting ? 'Starting…' : uploading ? 'Uploading…' : 'Tap ■ to attach'}</Text>
            <Pressable
              onPress={sendRecording}
              disabled={isStarting || uploading}
              style={[styles.attachBtn, { backgroundColor: '#25D366', borderColor: '#25D366' }]}
            >
              {uploading ? <ActivityIndicator color="#fff" /> : <AppIcon name="stop" size={14} color="#fff" />}
            </Pressable>
          </View>
        ) : (
          <View style={styles.attachActions}>
            <Pressable style={styles.attachBtnWide} onPress={addPhoto} disabled={uploading || !receiverId}>
              <AppIcon name="camera" size={14} color={colors.brand} />
              <Text style={styles.attachBtnText}>Photo</Text>
            </Pressable>
            <Pressable
              style={styles.attachBtnWide}
              onPress={startLockedRecording}
              disabled={uploading || !receiverId}
            >
              <AppIcon name="microphone" size={14} color={colors.brand} />
              <Text style={styles.attachBtnText}>Voice</Text>
            </Pressable>
            {uploading ? <ActivityIndicator color={colors.brand} /> : null}
          </View>
        )}

        <View style={styles.actions}>
          <Pressable style={styles.cancelBtn} onPress={goEmails} disabled={loading}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
            onPress={send}
            disabled={!canSend}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <AppIcon name="paper-plane" size={14} color="#fff" />
                <Text style={styles.sendText}>Send Email</Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingTop: 16, paddingBottom: 40, flexGrow: 1 },
  heading: { fontSize: 24, fontWeight: '800', color: colors.text },
  sub: { color: colors.muted, marginTop: 4, marginBottom: 18 },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
    marginTop: 4,
  },
  recipientCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    backgroundColor: colors.card,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  avatarSm: { width: 40, height: 40, borderRadius: 20 },
  avatarFallback: {
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.brand, fontWeight: '700', fontSize: 16 },
  avatarTextSm: { color: colors.brand, fontWeight: '700', fontSize: 14 },
  recipientName: { fontWeight: '700', color: colors.text, fontSize: 15 },
  recipientMeta: { color: colors.muted, fontSize: 13, marginTop: 2 },
  clearBtn: { padding: 6 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    backgroundColor: colors.card,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 15,
  },
  results: {
    backgroundColor: colors.card,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
    overflow: 'hidden',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  resultName: { fontWeight: '700', color: colors.text, fontSize: 14 },
  emptySearch: { color: colors.muted, fontSize: 13, marginBottom: 14, paddingHorizontal: 4 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 14,
    backgroundColor: colors.card,
    color: colors.text,
    fontSize: 15,
  },
  body: { minHeight: 160 },
  attachRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
  attachThumb: { width: 72, height: 72 },
  attachImg: { width: 72, height: 72, borderRadius: radii.sm },
  attachVoice: {
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  attachVoiceText: { fontSize: 10, color: colors.brand, fontWeight: '700' },
  attachRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachActions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  attachBtnWide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  attachBtnText: { color: colors.brand, fontWeight: '700' },
  attachBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  recordingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 6,
    marginBottom: 6,
  },
  recordingDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#EF4444' },
  recordingTime: { color: '#B91C1C', fontWeight: '800', fontVariant: ['tabular-nums'] },
  recordingHint: { color: colors.muted, fontSize: 12, flex: 1 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  cancelText: { color: colors.text, fontWeight: '600' },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radii.md,
    backgroundColor: colors.brand,
    minWidth: 130,
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.5 },
  sendText: { color: '#fff', fontWeight: '700' },
});
