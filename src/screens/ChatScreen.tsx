import { useCallback, useEffect, useState } from 'react';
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
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { getAppSocket, joinUserRoom } from '../api/socket';
import { AiBadge } from '../components/AiBadge';
import { AppIcon } from '../components/AppIcon';
import { colors } from '../theme';
import type { RootStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = NativeStackScreenProps<RootStackParamList, 'Chat'>;

type ChatMessage = {
  id: string;
  sender?: string;
  content?: string;
  createdAt?: string;
  attachments?: { kind?: string; giftName?: string; creditCost?: number } | null;
};

export function ChatScreen({ route, navigation }: Props) {
  const { userId, name: nameParam, isAiCompanion } = route.params;
  const { user } = useAuth();
  const layout = useResponsiveLayout();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [titleName, setTitleName] = useState(nameParam || 'Chat');

  useEffect(() => {
    navigation.setOptions({
      title: titleName,
      headerRight: () => (isAiCompanion ? <AiBadge compact /> : null),
    });
  }, [navigation, titleName, isAiCompanion]);

  useEffect(() => {
    if (nameParam) return;
    (async () => {
      try {
        const { data } = await api.get(`/api/profiles/${userId}`);
        if (data?.firstName) setTitleName(data.firstName);
      } catch {
        /* keep default */
      }
    })();
  }, [nameParam, userId]);

  const load = useCallback(async () => {
    try {
      // Backend returns a raw message array (also accepts { messages })
      const { data } = await api.get('/api/messages', { params: { userId } });
      const list = Array.isArray(data) ? data : data?.messages || [];
      setMessages(
        (Array.isArray(list) ? list : []).map((m: any, index: number) => ({
          id: String(m.id || `${m.createdAt || ''}-${index}`),
          sender: m.sender ?? m.sender_id ?? m.senderData?.id,
          content: m.content || m.message || m.message_text || '',
          createdAt: m.createdAt || m.created_at,
          attachments: m.attachments || null,
        }))
      );
    } catch (e: any) {
      Alert.alert('Chat', e?.response?.data?.message || 'Failed to load messages');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
    const poll = setInterval(load, 8000);
    let cancelled = false;

    (async () => {
      if (!user?.id) return;
      try {
        const s = await getAppSocket();
        if (cancelled) return;
        joinUserRoom(String(user.id));
        const onMsg = () => load();
        s.on('connect', () => joinUserRoom(String(user.id)));
        s.on('new-message', onMsg);
      } catch {
        /* polling fallback */
      }
    })();

    return () => {
      cancelled = true;
      clearInterval(poll);
      getAppSocket()
        .then((s) => s.off('new-message'))
        .catch(() => {});
    };
  }, [load, user?.id]);

  const send = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    setText('');
    try {
      await api.post('/api/messages', {
        receiverId: userId,
        content,
        messageType: 'text',
      });
      await load();
    } catch (e: any) {
      Alert.alert('Send failed', e?.response?.data?.message || e?.message || 'Error');
      setText(content);
    } finally {
      setSending(false);
    }
  };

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
      {isAiCompanion && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            AI companion chat · gifts optional · live calls go to site-team callback flow
          </Text>
        </View>
      )}

      <FlatList
        inverted
        data={[...messages].reverse()}
        keyExtractor={(item, index) => String(item.id || index)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const mine = String(item.sender) === String(user?.id);
          const suggest = item.attachments?.kind === 'gift_suggestion';
          return (
            <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
              <Text style={[styles.bubbleText, mine && styles.mineText]}>
                {item.content || ''}
              </Text>
              {suggest && (
                <Text style={styles.suggestMeta}>
                  Gift idea: {item.attachments?.giftName} · {item.attachments?.creditCost} credits
                </Text>
              )}
            </View>
          );
        }}
      />

      <View
        style={[
          styles.composer,
          {
            paddingBottom: Math.max(insets.bottom, 10),
            paddingHorizontal: layout.pad,
          },
        ]}
      >
        <TextInput
          style={[styles.input, { fontSize: layout.font.md }]}
          placeholder="Message…"
          placeholderTextColor={colors.muted}
          value={text}
          onChangeText={setText}
          multiline
        />
        <Pressable style={styles.send} onPress={send} disabled={sending}>
          {sending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <AppIcon name="paper-plane" size={16} color="#fff" />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  banner: { backgroundColor: colors.aiBg, paddingHorizontal: 12, paddingVertical: 8 },
  bannerText: { color: colors.ai, fontSize: 12 },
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
  suggestMeta: { marginTop: 6, fontSize: 11, color: colors.ai, fontWeight: '600' },
  composer: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'flex-end',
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
});
