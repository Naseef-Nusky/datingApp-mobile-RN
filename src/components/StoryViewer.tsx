import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEventListener } from 'expo';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { AppIcon } from './AppIcon';
import { colors, radii } from '../theme';
import type { Story, StoryGroup } from '../types';
import { CONTACT_INFO_WARNING, hasBlockedContactInfo } from '../utils/contactInfoBlock';

const STORY_MS = 5000; // Photos auto-advance every 5s (videos advance when playback ends)
const TICK_MS = 100;

type Props = {
  visible: boolean;
  group: StoryGroup | null;
  onClose: () => void;
  /** Called after a story is deleted so the carousel can refresh. */
  onDeleted?: (storyId: string) => void;
};

/** Video story: plays with sound, reports progress, and advances when playback ends. */
function StoryVideo({
  uri,
  paused,
  onProgress,
  onEnd,
  onReady,
  onFailed,
}: {
  uri: string;
  paused: boolean;
  onProgress: (pct: number) => void;
  onEnd: () => void;
  onReady: () => void;
  onFailed: () => void;
}) {
  const player = useVideoPlayer({ uri }, (p) => {
    p.loop = false;
    p.muted = false;
    p.timeUpdateEventInterval = 0.1;
    p.play();
  });
  const endedRef = useRef(false);

  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'readyToPlay') onReady();
    else if (status === 'error') onFailed();
  });
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    const d = player.duration;
    if (d > 0 && !endedRef.current) onProgress(Math.min(99.5, (currentTime / d) * 100));
  });
  useEventListener(player, 'playToEnd', () => {
    if (endedRef.current) return;
    endedRef.current = true;
    onEnd();
  });

  useEffect(() => {
    if (paused) player.pause();
    else if (!endedRef.current) player.play();
  }, [paused, player]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="contain"
      nativeControls={false}
    />
  );
}

/** Port of Cap StoryViewer — tap prev/next, progress bars, reply (other users), delete (own). */
export function StoryViewer({ visible, group, onClose, onDeleted }: Props) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [stories, setStories] = useState<Story[]>([]);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');
  const [paused, setPaused] = useState(false);
  const [sending, setSending] = useState(false);
  const [mediaLoading, setMediaLoading] = useState(true);
  const [mediaFailed, setMediaFailed] = useState(false);
  const indexRef = useRef(0);
  indexRef.current = index;

  const isOwn = !!group && !!user && String(group.userId) === String(user.id);

  // Load (oldest → newest) whenever the viewer opens for a group.
  useEffect(() => {
    if (!visible || !group) return;
    const sorted = [...group.stories].sort(
      (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
    );
    setStories(sorted);
    setIndex(0);
    setProgress(0);
    setMessage('');
    setPaused(false);
  }, [visible, group]);

  const current = stories[index];

  useEffect(() => {
    setMediaLoading(true);
    setMediaFailed(false);
  }, [current?.id]);

  // Cap/backend: GET /api/stories/:id records a view for other members' stories.
  useEffect(() => {
    if (!visible || !current?.id || isOwn) return;
    api.get(`/api/stories/${current.id}`).catch(() => {
      /* view tracking is best-effort */
    });
  }, [visible, current?.id, isOwn]);

  const next = useCallback(() => {
    setProgress(0);
    if (indexRef.current < stories.length - 1) setIndex(indexRef.current + 1);
    else onClose();
  }, [stories.length, onClose]);

  const prev = useCallback(() => {
    setProgress(0);
    if (indexRef.current > 0) setIndex(indexRef.current - 1);
    else onClose();
  }, [onClose]);

  const isVideo = current?.mediaType === 'video';

  // Auto-advance photos (paused while typing a reply). Videos drive progress themselves.
  useEffect(() => {
    if (!visible || !current || paused || isVideo) return;
    const t = setInterval(() => {
      setProgress((p) => p + (TICK_MS / STORY_MS) * 100);
    }, TICK_MS);
    return () => clearInterval(t);
  }, [visible, current, paused, isVideo]);

  useEffect(() => {
    if (progress >= 100) next();
  }, [progress, next]);

  const sendReply = async () => {
    const text = message.trim();
    if (!text || !group || sending) return;
    if (hasBlockedContactInfo(text)) {
      Alert.alert('Message', CONTACT_INFO_WARNING);
      return;
    }
    setSending(true);
    try {
      await api.post('/api/messages', {
        receiverId: String(group.userId),
        content: text,
        messageType: 'text',
      });
      setMessage('');
    } catch (e: any) {
      Alert.alert('Message', e?.response?.data?.message || 'Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const confirmDelete = () => {
    if (!current?.id) return;
    setPaused(true);
    Alert.alert('Delete story', 'Are you sure you want to delete this story?', [
      { text: 'Cancel', style: 'cancel', onPress: () => setPaused(false) },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/api/stories/${current.id}`);
            onDeleted?.(String(current.id));
            const remaining = stories.filter((s) => s.id !== current.id);
            if (!remaining.length) {
              onClose();
              return;
            }
            setStories(remaining);
            setIndex((i) => Math.min(i, remaining.length - 1));
            setProgress(0);
            setPaused(false);
          } catch (e: any) {
            setPaused(false);
            Alert.alert('Delete story', e?.response?.data?.message || 'Failed to delete story. Please try again.');
          }
        },
      },
    ]);
  };

  if (!group) return null;

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Media */}
        <View style={styles.media}>
          {current ? (
            current.mediaType === 'video' ? (
              mediaFailed ? (
                <View style={styles.center}>
                  <Text style={styles.noteText}>Story not available</Text>
                </View>
              ) : (
                <StoryVideo
                  key={current.id}
                  uri={current.mediaUrl}
                  paused={paused || !visible}
                  onProgress={setProgress}
                  onEnd={() => setProgress(100)}
                  onReady={() => setMediaLoading(false)}
                  onFailed={() => {
                    setMediaLoading(false);
                    setMediaFailed(true);
                  }}
                />
              )
            ) : mediaFailed ? (
              <View style={styles.center}>
                <Text style={styles.noteText}>Story not available</Text>
              </View>
            ) : (
              <Image
                key={current.id}
                source={{ uri: current.mediaUrl }}
                style={StyleSheet.absoluteFill}
                contentFit="contain"
                onLoad={() => setMediaLoading(false)}
                onError={() => {
                  setMediaLoading(false);
                  setMediaFailed(true);
                }}
              />
            )
          ) : (
            <View style={styles.center}>
              <Text style={styles.noteText}>No stories available</Text>
            </View>
          )}
          {current && mediaLoading ? (
            <ActivityIndicator color={colors.white} style={StyleSheet.absoluteFill} />
          ) : null}

          {/* Tap zones: left = previous, right = next */}
          <View style={styles.tapRow} pointerEvents="box-none">
            <Pressable style={styles.tapZone} onPress={prev} accessibilityLabel="Previous story" />
            <Pressable style={styles.tapZone} onPress={next} accessibilityLabel="Next story" />
          </View>
        </View>

        {/* Top overlay: progress + author */}
        <View style={[styles.top, { paddingTop: Math.max(insets.top, 12) }]} pointerEvents="box-none">
          <View style={styles.bars}>
            {stories.map((s, i) => (
              <View key={s.id} style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${i < index ? 100 : i === index ? Math.min(100, progress) : 0}%`,
                    },
                  ]}
                />
              </View>
            ))}
          </View>
          <View style={styles.authorRow}>
            {group.avatar ? (
              <Image source={{ uri: group.avatar }} style={styles.authorAvatar} contentFit="cover" />
            ) : (
              <View style={[styles.authorAvatar, styles.authorFallback]}>
                <Text style={styles.authorInitial}>{(group.name || 'U')[0].toUpperCase()}</Text>
              </View>
            )}
            <Text style={styles.authorName} numberOfLines={1}>
              {isOwn ? 'Your story' : group.name}
            </Text>
            <View style={{ flex: 1 }} />
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
              <AppIcon name="times" size={22} color={colors.white} />
            </Pressable>
          </View>
        </View>

        {/* Bottom: delete (own) or reply (others) */}
        <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {isOwn ? (
            <Pressable style={styles.deleteBtn} onPress={confirmDelete} accessibilityLabel="Delete story">
              <AppIcon name="trash" size={16} color={colors.white} />
              <Text style={styles.deleteText}>Delete</Text>
            </Pressable>
          ) : (
            <View style={styles.replyRow}>
              <TextInput
                style={styles.replyInput}
                value={message}
                onChangeText={setMessage}
                placeholder="Type your message..."
                placeholderTextColor="rgba(255,255,255,0.7)"
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
                onSubmitEditing={sendReply}
                returnKeyType="send"
              />
              <Pressable onPress={sendReply} disabled={!message.trim() || sending} hitSlop={8}>
                <AppIcon
                  name="paper-plane"
                  size={18}
                  color={!message.trim() || sending ? 'rgba(255,255,255,0.4)' : colors.white}
                />
              </Pressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  media: { ...(StyleSheet.absoluteFill as object), backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  noteText: { color: colors.headerMuted, fontSize: 14, textAlign: 'center' },
  tapRow: { ...(StyleSheet.absoluteFill as object), flexDirection: 'row' },
  tapZone: { flex: 1 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 12, gap: 10 },
  bars: { flexDirection: 'row', gap: 4 },
  barTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.white },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  authorAvatar: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)' },
  authorFallback: { backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  authorInitial: { color: colors.white, fontWeight: '700', fontSize: 13 },
  authorName: { color: colors.white, fontWeight: '700', fontSize: 15, flexShrink: 1 },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 14 },
  replyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  replyInput: { flex: 1, color: colors.white, fontSize: 14, paddingVertical: 8 },
  deleteBtn: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(185,28,28,0.9)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.pill,
  },
  deleteText: { color: colors.white, fontWeight: '700' },
});
