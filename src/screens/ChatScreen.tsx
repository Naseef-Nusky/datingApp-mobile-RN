import { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import type { Socket } from 'socket.io-client';
import { getAppSocket, joinUserRoom } from '../api/socket';
import { AppIcon } from '../components/AppIcon';
import { ChatVideoBubble } from '../components/ChatVideoBubble';
import { ChatVoiceMessageBubble } from '../components/ChatVoiceMessageBubble';
import { colors } from '../theme';
import type { RootStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isAiCompanion as detectAi, photoUrl } from '../types';
import { CHAT_EMOJIS } from '../utils/chatEmojis';
import {
  appendChatFile,
  captureCameraImage,
  chooseMediaSource,
  inferChatMessageType,
  pickLibraryImage,
  type ChatUploadFile,
} from '../utils/chatMedia';
import {
  CONTACT_INFO_WARNING,
  hasBlockedContactInfo,
  isContactInfoBlockedError,
} from '../utils/contactInfoBlock';
import { ensureCanOpenChat } from '../utils/creditsAccess';
import { useChatVoiceRecorder } from '../hooks/useChatVoiceRecorder';

type Props = NativeStackScreenProps<RootStackParamList, 'Chat'>;

type ChatMessage = {
  id: string;
  sender?: string;
  content?: string;
  createdAt?: string;
  isRead?: boolean;
  messageType?: string;
  mediaUrl?: string | null;
  attachments?: {
    kind?: string;
    giftId?: string;
    giftName?: string;
    creditCost?: number;
    imageUrl?: string;
    dismissible?: boolean;
  } | null;
};

type CatalogGift = {
  id: string;
  name?: string;
  creditCost?: number;
  imageUrl?: string | null;
};

function formatRecordingTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function ChatScreen({ route, navigation }: Props) {
  const { userId, name: nameParam, avatar: avatarParam, isAiCompanion: aiParam } = route.params;
  const { user, refreshMe } = useAuth();
  const layout = useResponsiveLayout();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [titleName, setTitleName] = useState(nameParam || 'Chat');
  const [peerPhoto, setPeerPhoto] = useState<string | null>(avatarParam || null);
  const [isAi, setIsAi] = useState(Boolean(aiParam));
  const [catalog, setCatalog] = useState<CatalogGift[]>([]);
  const [giftsLoading, setGiftsLoading] = useState(true);
  const [sendingGiftId, setSendingGiftId] = useState<string | null>(null);
  const [peerTyping, setPeerTyping] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const typingStopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const peerTypingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const iAmTypingRef = useRef(false);
  const markedReadRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 220 }}>
          {peerPhoto ? (
            <Image
              source={{ uri: peerPhoto }}
              style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.brandSoft }}
              contentFit="cover"
            />
          ) : (
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: colors.brandSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontWeight: '700', color: colors.brand }}>
                {titleName?.[0]?.toUpperCase() || '?'}
              </Text>
            </View>
          )}
          <Text style={{ fontWeight: '700', fontSize: 17, color: colors.text }} numberOfLines={1}>
            {titleName}
          </Text>
        </View>
      ),
      headerRight: undefined,
    });
  }, [navigation, titleName, peerPhoto]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Pass receiverId so AI companions waive subscription on chat-access.
      const ok = await ensureCanOpenChat(navigation, {
        receiverId: userId,
        skipForAi: Boolean(aiParam),
      });
      if (!ok && !cancelled) navigation.goBack();
    })();
    return () => {
      cancelled = true;
    };
  }, [navigation, userId, aiParam]);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/api/profiles/${userId}`);
        if (data?.firstName) setTitleName(data.firstName);
        const url = photoUrl(data);
        if (url) setPeerPhoto(url);
        setIsAi(Boolean(aiParam) || detectAi(data));
      } catch {
        /* keep defaults */
      }
    })();
  }, [nameParam, userId, aiParam]);

  useEffect(() => {
    (async () => {
      setGiftsLoading(true);
      try {
        const { data } = await api.get('/api/gifts/catalog', { params: { type: 'virtual' } });
        const list = Array.isArray(data) ? data : data?.gifts || [];
        setCatalog(
          (Array.isArray(list) ? list : []).map((g: any) => ({
            id: String(g.id),
            name: g.name,
            creditCost: Number(g.creditCost) || 0,
            imageUrl: g.imageUrl || null,
          }))
        );
      } catch {
        setCatalog([]);
      } finally {
        setGiftsLoading(false);
      }
    })();
  }, []);

  const mapMessage = (m: any, index: number): ChatMessage => ({
    id: String(m.id || `${m.createdAt || ''}-${index}`),
    sender: m.sender ?? m.senderId ?? m.sender_id ?? m.senderData?.id,
    content: m.content || m.message || m.message_text || '',
    createdAt: m.createdAt || m.created_at,
    isRead: Boolean(m.isRead ?? m.is_read),
    messageType: m.messageType || m.message_type || 'text',
    mediaUrl: m.mediaUrl || m.media_url || null,
    attachments: m.attachments || null,
  });

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/api/messages', { params: { userId } });
      const list = Array.isArray(data) ? data : data?.messages || [];
      const mapped: ChatMessage[] = (Array.isArray(list) ? list : []).map(mapMessage);
      setMessages(mapped);
      // Mark incoming unread messages as read while the thread is open (Cap: PUT /api/messages/:id/read).
      for (const m of mapped) {
        if (!m.id || m.isRead || String(m.sender) === String(user?.id)) continue;
        if (markedReadRef.current.has(m.id)) continue;
        markedReadRef.current.add(m.id);
        api.put(`/api/messages/${m.id}/read`).catch(() => markedReadRef.current.delete(m.id));
      }
    } catch (e: any) {
      Alert.alert('Chat', e?.response?.data?.message || 'Failed to load messages');
    } finally {
      setLoading(false);
    }
  }, [userId, user?.id]);

  useEffect(() => {
    load();
    // AI replies can take a few seconds — poll a bit faster so they show up quickly.
    const poll = setInterval(load, isAi || aiParam ? 4000 : 8000);
    let cancelled = false;

    const handlers = {
      onMsg: () => load(),
      onConnect: () => {
        if (user?.id) joinUserRoom(String(user.id));
      },
      onTyping: (data: any) => {
        if (String(data?.userId) !== String(userId)) return;
        setPeerTyping(true);
        if (peerTypingTimer.current) clearTimeout(peerTypingTimer.current);
        // Safety net if the "stopped-typing" event is missed.
        peerTypingTimer.current = setTimeout(() => setPeerTyping(false), 5000);
      },
      onStoppedTyping: (data: any) => {
        if (String(data?.userId) !== String(userId)) return;
        if (peerTypingTimer.current) clearTimeout(peerTypingTimer.current);
        setPeerTyping(false);
      },
    };
    let sock: Socket | null = null;

    (async () => {
      if (!user?.id) return;
      try {
        const s = await getAppSocket();
        if (cancelled) return;
        sock = s;
        socketRef.current = s;
        joinUserRoom(String(user.id));
        s.on('connect', handlers.onConnect);
        s.on('new-message', handlers.onMsg);
        // Cap AgoraChat / Dashboard: server relays 'typing' → 'user-typing' to the other user's room.
        s.on('user-typing', handlers.onTyping);
        s.on('user-stopped-typing', handlers.onStoppedTyping);
      } catch {
        /* polling fallback */
      }
    })();

    return () => {
      cancelled = true;
      clearInterval(poll);
      if (peerTypingTimer.current) clearTimeout(peerTypingTimer.current);
      if (sock) {
        sock.off('connect', handlers.onConnect);
        sock.off('new-message', handlers.onMsg);
        sock.off('user-typing', handlers.onTyping);
        sock.off('user-stopped-typing', handlers.onStoppedTyping);
      }
      socketRef.current = null;
    };
  }, [load, user?.id, isAi, aiParam]);

  const emitTyping = useCallback(
    (event: 'typing' | 'stopped-typing') => {
      const sock = socketRef.current;
      if (!sock?.connected || !user?.id) return;
      sock.emit(event, { userId: String(user.id), remoteUserId: String(userId) });
    },
    [user?.id, userId]
  );

  const stopTyping = useCallback(() => {
    if (typingStopTimer.current) clearTimeout(typingStopTimer.current);
    typingStopTimer.current = null;
    if (iAmTypingRef.current) {
      iAmTypingRef.current = false;
      emitTyping('stopped-typing');
    }
  }, [emitTyping]);

  const onChangeText = (value: string) => {
    setText(value);
    if (!value.trim()) {
      stopTyping();
      return;
    }
    // Emit at most once per burst; stop 2s after the last keystroke (same as Cap).
    if (!iAmTypingRef.current) {
      iAmTypingRef.current = true;
      emitTyping('typing');
    }
    if (typingStopTimer.current) clearTimeout(typingStopTimer.current);
    typingStopTimer.current = setTimeout(stopTyping, 2000);
  };

  useEffect(() => () => stopTyping(), [stopTyping]);

  const handleCreditsError = (e: any, fallbackTitle: string) => {
    if (isContactInfoBlockedError(e)) {
      Alert.alert('Not allowed', CONTACT_INFO_WARNING);
      return;
    }
    const code = e?.response?.data?.code;
    const msg =
      e?.response?.data?.message ||
      e?.response?.data?.error ||
      e?.message ||
      'Error';
    if (code === 'INSUFFICIENT_CREDITS' || code === 'SUBSCRIPTION_REQUIRED') {
      Alert.alert('Credits', msg, [
        { text: 'Get credits', onPress: () => navigation.navigate('Credits') },
        { text: 'OK', style: 'cancel' },
      ]);
      return;
    }
    Alert.alert(fallbackTitle, msg);
  };

  const uploadAndSendFile = useCallback(
    async (file: ChatUploadFile, messageTypeOverride?: string) => {
      setMediaUploading(true);
      try {
        const messageType = messageTypeOverride || inferChatMessageType(file);
        const form = new FormData();
        appendChatFile(form, file);
        form.append('receiverId', String(userId));
        form.append('messageType', messageType);

        const uploadRes = await api.post('/api/messages/upload', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 120000,
        });
        const url = uploadRes.data?.url;
        if (!url) throw new Error('Upload failed');

        await api.post('/api/messages', {
          receiverId: userId,
          content: '',
          messageType: uploadRes.data?.messageType || messageType,
          mediaUrl: url,
        });
        await load();
      } catch (e: any) {
        handleCreditsError(e, 'Media');
      } finally {
        setMediaUploading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [load, userId]
  );

  const {
    isStarting,
    isVoiceActive,
    recordingTime,
    startLockedRecording,
    sendRecording,
    cancelRecording,
  } = useChatVoiceRecorder({
    onRecorded: (file) => uploadAndSendFile(file, 'voice'),
    blocked: Boolean(text.trim()) || mediaUploading || sending,
  });

  const send = async () => {
    const content = text.trim();
    if (!content || sending || isVoiceActive) return;
    if (hasBlockedContactInfo(content)) {
      Alert.alert('Not allowed', CONTACT_INFO_WARNING);
      return;
    }
    stopTyping();
    setSending(true);
    setText('');
    setShowEmoji(false);
    try {
      await api.post('/api/messages', {
        receiverId: userId,
        content,
        messageType: 'text',
      });
      await load();
    } catch (e: any) {
      handleCreditsError(e, 'Send failed');
      setText(content);
    } finally {
      setSending(false);
    }
  };

  const sendGift = async (gift: CatalogGift | { id: string; name?: string; creditCost?: number }) => {
    if (!gift?.id || sendingGiftId) return;
    setSendingGiftId(gift.id);
    try {
      // Virtual gifts (frontend chat strip) — not the physical Present Shop.
      await api.post('/api/gifts/send', {
        receiverId: userId,
        giftId: gift.id,
      });
      try {
        await refreshMe();
      } catch {
        /* ignore */
      }
      await load();
    } catch (e: any) {
      handleCreditsError(e, 'Gift');
    } finally {
      setSendingGiftId(null);
    }
  };

  /** AI gift suggestions are virtual — send in-chat, don't open physical Present Shop. */
  const openSuggestedGift = async (giftId?: string, giftName?: string, creditCost?: number) => {
    if (!giftId) return;
    const fromCatalog = catalog.find((g) => g.id === String(giftId));
    await sendGift(
      fromCatalog || {
        id: String(giftId),
        name: giftName,
        creditCost,
      }
    );
  };

  const optOutGiftSuggestions = async () => {
    try {
      await api.post('/api/ai-companions/gift-suggestions/opt-out');
      Alert.alert('Gift ideas', 'Got it — we won’t suggest gifts from AI companions anymore.');
    } catch (e: any) {
      Alert.alert('Gift ideas', e?.response?.data?.message || 'Could not update preference');
    }
  };

  const attachImage = async (source: 'library' | 'camera') => {
    if (mediaUploading || isVoiceActive) return;
    setShowEmoji(false);
    try {
      const file = source === 'camera' ? await captureCameraImage() : await pickLibraryImage();
      if (!file) return;
      await uploadAndSendFile(file, 'image');
    } catch (e: any) {
      Alert.alert('Photo', e?.message || 'Could not attach photo');
    }
  };

  const attachMedia = async () => {
    if (mediaUploading || isVoiceActive) return;
    setShowEmoji(false);
    try {
      const file = await chooseMediaSource();
      if (!file) return;
      await uploadAndSendFile(file);
    } catch (e: any) {
      Alert.alert('Media', e?.message || 'Could not attach media');
    }
  };

  const insertEmoji = (emoji: string) => {
    setText((prev) => `${prev}${emoji}`);
  };

  const hasText = Boolean(text.trim());

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 + Math.max(insets.top, 0) : 0}
    >
      <FlatList
        inverted
        data={[...messages].reverse()}
        keyExtractor={(item, index) => String(item.id || index)}
        contentContainerStyle={[styles.list, { paddingHorizontal: layout.pad }]}
        renderItem={({ item }) => {
          const mine = String(item.sender) === String(user?.id);
          const suggest = item.attachments?.kind === 'gift_suggestion';
          const isGift = item.messageType === 'gift';
          const isVoice = item.messageType === 'voice' && !!item.mediaUrl;
          const isImage = item.messageType === 'image' && !!item.mediaUrl;
          const isVideo = item.messageType === 'video' && !!item.mediaUrl;
          return (
            <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
              {isGift && item.mediaUrl ? (
                <Image source={{ uri: item.mediaUrl }} style={styles.giftImage} contentFit="contain" />
              ) : null}
              {isVoice ? <ChatVoiceMessageBubble src={item.mediaUrl!} isOwn={mine} /> : null}
              {isImage ? (
                <Image source={{ uri: item.mediaUrl! }} style={styles.chatImage} contentFit="cover" />
              ) : null}
              {isVideo ? <ChatVideoBubble src={item.mediaUrl!} /> : null}
              {!!item.content && !isVoice && (
                <Text style={[styles.bubbleText, mine && styles.mineText]}>{item.content}</Text>
              )}
              {suggest && (
                <View style={styles.suggestBox}>
                  {item.attachments?.imageUrl ? (
                    <Image
                      source={{ uri: item.attachments.imageUrl }}
                      style={styles.suggestImg}
                      contentFit="contain"
                    />
                  ) : null}
                  <Text style={styles.suggestMeta}>
                    Gift idea: {item.attachments?.giftName}
                    {item.attachments?.creditCost != null
                      ? ` · ${item.attachments.creditCost} credits`
                      : ''}
                  </Text>
                  <Pressable
                    style={styles.suggestBtn}
                    onPress={() =>
                      openSuggestedGift(
                        item.attachments?.giftId,
                        item.attachments?.giftName,
                        item.attachments?.creditCost
                      )
                    }
                  >
                    <Text style={styles.suggestBtnText}>Send gift</Text>
                  </Pressable>
                  {item.attachments?.dismissible !== false ? (
                    <Pressable style={styles.suggestDismiss} onPress={optOutGiftSuggestions}>
                      <Text style={styles.suggestDismissText}>Stop gift ideas</Text>
                    </Pressable>
                  ) : null}
                </View>
              )}
              {mine && !isGift && !suggest ? (
                <Text style={styles.receipt}>{item.isRead ? '✓✓ Seen' : '✓ Sent'}</Text>
              ) : null}
            </View>
          );
        }}
      />

      <View style={styles.giftsRow}>
        {giftsLoading ? (
          <Text style={styles.giftsHint}>Loading gifts…</Text>
        ) : catalog.length === 0 ? (
          <Text style={styles.giftsHint}>No virtual gifts available.</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.giftsScroll}>
            {catalog.map((g) => {
              const busy = sendingGiftId === g.id;
              return (
                <Pressable
                  key={g.id}
                  style={styles.giftChip}
                  disabled={!!sendingGiftId}
                  onPress={() => sendGift(g)}
                >
                  {g.imageUrl ? (
                    <Image source={{ uri: g.imageUrl }} style={styles.giftChipImg} contentFit="contain" />
                  ) : (
                    <AppIcon name="gift" size={18} color={colors.brand} />
                  )}
                  <Text style={styles.giftChipCost} numberOfLines={1}>
                    {busy ? '…' : Number(g.creditCost) > 0 ? `${g.creditCost} cr` : 'FREE'}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {peerTyping ? (
        <View style={styles.typingRow}>
          <Text style={styles.typingText}>{titleName} is typing…</Text>
        </View>
      ) : null}

      {showEmoji && !isVoiceActive ? (
        <View style={styles.emojiPanel}>
          <ScrollView contentContainerStyle={styles.emojiGrid}>
            {CHAT_EMOJIS.map((emoji) => (
              <Pressable key={emoji} style={styles.emojiBtn} onPress={() => insertEmoji(emoji)}>
                <Text style={styles.emojiText}>{emoji}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View
        style={[
          styles.composer,
          {
            paddingBottom: Math.max(insets.bottom, 10),
            paddingHorizontal: layout.pad,
          },
        ]}
      >
        {isVoiceActive ? (
          <View style={styles.recordingBar}>
            <Pressable style={styles.iconBtn} onPress={cancelRecording}>
              <AppIcon name="times" size={16} color={colors.danger} />
            </Pressable>
            <View style={styles.recordingMeta}>
              <View style={styles.recordingDot} />
              <Text style={styles.recordingTime}>{formatRecordingTime(recordingTime)}</Text>
              <Text style={styles.recordingHint}>
                {isStarting ? 'Starting…' : mediaUploading ? 'Sending…' : 'Tap ■ to send'}
              </Text>
            </View>
            <Pressable
              style={[styles.send, styles.sendGreen]}
              onPress={sendRecording}
              disabled={isStarting || mediaUploading}
            >
              {mediaUploading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <AppIcon name="stop" size={14} color="#fff" />
              )}
            </Pressable>
          </View>
        ) : (
          <>
            <Pressable
              style={styles.iconBtn}
              onPress={() => setShowEmoji((v) => !v)}
              disabled={mediaUploading}
            >
              <AppIcon name="smile-o" size={20} color={showEmoji ? colors.brand : colors.muted} />
            </Pressable>
            <Pressable
              style={styles.iconBtn}
              onPress={attachMedia}
              disabled={mediaUploading || sending}
            >
              <AppIcon name="image" size={18} color={colors.muted} />
            </Pressable>
            <Pressable
              style={styles.iconBtn}
              onPress={() => attachImage('camera')}
              disabled={mediaUploading || sending}
            >
              <AppIcon name="camera" size={18} color={colors.muted} />
            </Pressable>
            <TextInput
              style={[styles.input, { fontSize: layout.font.md }]}
              placeholder="Message…"
              placeholderTextColor={colors.muted}
              value={text}
              onChangeText={onChangeText}
              multiline
              editable={!mediaUploading}
              onFocus={() => setShowEmoji(false)}
            />
            {hasText ? (
              <Pressable style={styles.send} onPress={send} disabled={sending || mediaUploading}>
                {sending ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <AppIcon name="paper-plane" size={16} color="#fff" />
                )}
              </Pressable>
            ) : (
              <Pressable
                style={[styles.send, styles.sendMic]}
                onPress={startLockedRecording}
                disabled={mediaUploading}
              >
                {mediaUploading ? (
                  <ActivityIndicator color={colors.brand} />
                ) : (
                  <AppIcon name="microphone" size={16} color={colors.brand} />
                )}
              </Pressable>
            )}
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 12 },
  bubble: {
    maxWidth: '80%',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.brand },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  bubbleText: { color: colors.text, fontSize: 15, lineHeight: 20 },
  mineText: { color: '#fff' },
  receipt: { alignSelf: 'flex-end', marginTop: 2, fontSize: 10, color: 'rgba(255,255,255,0.75)' },
  typingRow: { paddingHorizontal: 14, paddingVertical: 4, backgroundColor: colors.bg },
  typingText: { color: colors.muted, fontSize: 12, fontStyle: 'italic' },
  giftImage: { width: 96, height: 96, marginBottom: 6, alignSelf: 'center' },
  chatImage: { width: 200, height: 200, borderRadius: 12, marginBottom: 4 },
  suggestBox: { marginTop: 6, gap: 6 },
  suggestImg: { width: 64, height: 64, alignSelf: 'flex-start' },
  suggestMeta: { fontSize: 11, color: colors.ai, fontWeight: '600' },
  suggestDismiss: { marginTop: 8, alignSelf: 'flex-start' },
  suggestDismissText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  suggestBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.ai,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  suggestBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  giftsRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
    paddingVertical: 8,
    minHeight: 64,
  },
  giftsScroll: { paddingHorizontal: 10, gap: 8, alignItems: 'center' },
  giftsHint: { color: colors.muted, fontSize: 12, paddingHorizontal: 12 },
  giftChip: {
    width: 64,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  giftChipImg: { width: 36, height: 36 },
  giftChipCost: { fontSize: 10, color: colors.muted, fontWeight: '600' },
  emojiPanel: {
    maxHeight: 180,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 8,
  },
  emojiBtn: {
    width: '12.5%',
    paddingVertical: 8,
    alignItems: 'center',
  },
  emojiText: { fontSize: 22 },
  composer: {
    flexDirection: 'row',
    gap: 6,
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'flex-end',
  },
  iconBtn: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    maxHeight: 110,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
  },
  send: {
    backgroundColor: colors.brand,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendGreen: { backgroundColor: '#25D366' },
  sendMic: {
    backgroundColor: colors.brandSoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  recordingBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  recordingMeta: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EF4444',
  },
  recordingTime: {
    color: '#B91C1C',
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  recordingHint: { color: colors.muted, fontSize: 12, flexShrink: 1 },
});
