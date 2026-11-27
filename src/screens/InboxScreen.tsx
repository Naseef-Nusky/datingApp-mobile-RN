import { useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { AppIcon } from '../components/AppIcon';
import { colors } from '../theme';
import { useAuth } from '../context/AuthContext';
import type { AppStackParamList } from '../navigation/types';

type InboxContact = {
  userId: string;
  firstName: string;
  lastMessagePreview: string;
  unreadCount: number;
  isAiCompanion: boolean;
  lastMessageAt?: string | null;
};

function lastMessagePreview(
  lastMessage: any,
  otherUserId: string,
  myUserId?: string
): string | null {
  if (!lastMessage) return null;

  const content =
    typeof lastMessage === 'string'
      ? lastMessage
      : lastMessage.content || lastMessage.message || lastMessage.text || '';
  const lower = String(content).toLowerCase().trim();
  const senderId = lastMessage?.sender ?? lastMessage?.sender_id;

  if (lower.includes('removed you from my contacts') && String(senderId) === String(myUserId)) {
    return null; // hide contact
  }
  if (lastMessage?.messageType === 'gift') {
    return String(senderId) === String(otherUserId) ? 'Received a gift' : 'You sent a gift';
  }
  if (lower.includes('added you to my contacts') && String(senderId) === String(myUserId)) {
    return 'Added to contacts';
  }
  return content || 'Tap to open chat';
}

function mapConversation(conv: any, myUserId?: string): InboxContact | null {
  const otherUser = conv?.user || conv?.otherUser || {};
  const profile = otherUser?.profile || {};
  const userId = String(conv?.userId || otherUser?.id || conv?.id || '');
  if (!userId) return null;

  const preview = lastMessagePreview(conv?.lastMessage, userId, myUserId);
  if (preview === null) return null;

  const firstName =
    profile?.firstName ||
    otherUser?.firstName ||
    (otherUser?.email ? String(otherUser.email).split('@')[0] : '') ||
    'Member';

  const lastMessageAt =
    conv?.lastMessage?.createdAt || conv?.lastMessage?.created_at || conv?.lastMessageAt || null;

  // Skip empty stub conversations (parity with Capacitor inbox sidebar)
  if (!lastMessageAt && (!preview || preview === 'Tap to open chat')) {
    return null;
  }

  return {
    userId,
    firstName,
    lastMessagePreview: preview,
    unreadCount: Number(conv?.unreadCount || 0),
    isAiCompanion: Boolean(
      otherUser?.isAiCompanion || profile?.isAiCompanion || otherUser?.userType === 'ai_companion'
    ),
    lastMessageAt,
  };
}

export function InboxScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user } = useAuth();
  const [contacts, setContacts] = useState<InboxContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      setError('');
      try {
        // Same endpoint Capacitor Inbox / Dashboard contacts sidebar uses
        const { data } = await api.get('/api/messages/conversations');
        const raw = Array.isArray(data) ? data : data?.conversations || data?.contacts || [];
        const mapped = (raw as any[])
          .map((conv) => mapConversation(conv, user?.id))
          .filter(Boolean) as InboxContact[];

        mapped.sort((a, b) => {
          const dateA = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
          const dateB = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
          return dateB - dateA;
        });

        setContacts(mapped);
      } catch (e: any) {
        setError(e?.response?.data?.message || 'Could not load inbox');
        setContacts([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.id]
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openChat = (item: InboxContact) => {
    // Chat lives on the parent App stack (above MainTabs)
    navigation.navigate('Chat', {
      userId: item.userId,
      name: item.firstName,
      isAiCompanion: item.isAiCompanion,
    });
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <FlatList
        data={contacts}
        keyExtractor={(item) => item.userId}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brand} />
        }
        ListEmptyComponent={
          <Text style={styles.empty}>No chats yet. Discover people and say hi.</Text>
        }
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => openChat(item)}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{item.firstName[0]?.toUpperCase() || '?'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{item.firstName}</Text>
                {item.isAiCompanion ? <AppIcon name="magic" size={12} color={colors.ai} /> : null}
                {item.unreadCount > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {item.unreadCount > 99 ? '99+' : item.unreadCount}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.preview} numberOfLines={1}>
                {item.lastMessagePreview}
              </Text>
            </View>
            <AppIcon name="chevron-right" size={14} color={colors.muted} />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontWeight: '700', color: colors.brand },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontWeight: '700', color: colors.text, fontSize: 15 },
  preview: { color: colors.muted, marginTop: 2, fontSize: 13 },
  badge: {
    marginLeft: 4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 48, paddingHorizontal: 24 },
  error: { color: colors.danger, padding: 12, fontSize: 13 },
});
