import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { getAppSocket, joinUserRoom } from '../api/socket';
import { AppIcon } from '../components/AppIcon';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { colors, radii } from '../theme';
import { useAuth } from '../context/AuthContext';
import type { AppStackParamList } from '../navigation/types';
import { photoUrl } from '../types';
import { ensureCanOpenChat, ensureCanSendEmailAccess } from '../utils/creditsAccess';

type TabKey = 'chats' | 'emails' | 'requests';

type InboxContact = {
  userId: string;
  firstName: string;
  avatar?: string | null;
  lastMessagePreview: string;
  unreadCount: number;
  isAiCompanion: boolean;
  lastMessageAt?: string | null;
};

type EmailRow = {
  id: string;
  subject?: string;
  content?: string;
  isRead?: boolean;
  sender?: string;
  receiver?: string;
  createdAt?: string;
  senderData?: any;
};

type ChatRequestRow = {
  id: string;
  senderId: string;
  name: string;
  message: string;
  sourceType?: string;
  emailMessageId?: string | null;
  avatar?: string | null;
};

function lastMessagePreview(lastMessage: any, otherUserId: string, myUserId?: string): string | null {
  if (!lastMessage) return null;
  const content =
    typeof lastMessage === 'string'
      ? lastMessage
      : lastMessage.content || lastMessage.message || lastMessage.text || '';
  const lower = String(content).toLowerCase().trim();
  const senderId = lastMessage?.sender ?? lastMessage?.sender_id;
  if (lower.includes('removed you from my contacts') && String(senderId) === String(myUserId)) {
    return null;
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
  if (!lastMessageAt && (!preview || preview === 'Tap to open chat')) return null;
  return {
    userId,
    firstName,
    avatar: photoUrl(profile) || photoUrl(otherUser) || null,
    lastMessagePreview: preview,
    unreadCount: Number(conv?.unreadCount || 0),
    isAiCompanion: Boolean(
      otherUser?.isAiCompanion ||
        profile?.isAiCompanion ||
        otherUser?.userType === 'ai_companion' ||
        conv?.isAiCompanion
    ),
    lastMessageAt,
  };
}

function PeerAvatar({ uri, name, size = 44 }: { uri?: string | null; name: string; size?: number }) {
  const radius = size / 2;
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: radius, backgroundColor: colors.brandSoft }}
        contentFit="cover"
      />
    );
  }
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: radius },
      ]}
    >
      <Text style={styles.avatarText}>{name?.[0]?.toUpperCase() || '?'}</Text>
    </View>
  );
}

export function InboxScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const route = useRoute();
  const isEmailsTab = route.name === 'Emails';
  const { user } = useAuth();
  const layout = useResponsiveLayout();
  const [tab, setTab] = useState<TabKey>(isEmailsTab ? 'emails' : 'chats');
  const [contacts, setContacts] = useState<InboxContact[]>([]);
  const [emails, setEmails] = useState<EmailRow[]>([]);
  const [emailFilter, setEmailFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [requests, setRequests] = useState<ChatRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setTab(isEmailsTab ? 'emails' : 'chats');
  }, [isEmailsTab]);

  const loadChats = useCallback(async () => {
    const { data } = await api.get('/api/messages/conversations');
    const raw = Array.isArray(data) ? data : data?.conversations || [];
    const mapped = (raw as any[])
      .map((c) => mapConversation(c, user?.id))
      .filter(Boolean) as InboxContact[];
    mapped.sort((a, b) => {
      const dateA = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
      const dateB = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
      return dateB - dateA;
    });
    setContacts(mapped);
  }, [user?.id]);

  const loadEmails = useCallback(async () => {
    const { data } = await api.get('/api/messages/emails', { params: { filter: emailFilter } });
    setEmails(Array.isArray(data) ? data : []);
  }, [emailFilter]);

  const loadRequests = useCallback(async () => {
    const { data } = await api.get('/api/messages/chat-requests');
    const raw = Array.isArray(data) ? data : [];
    const mapped: ChatRequestRow[] = raw.map((r: any) => {
      const senderId = String(r.senderData?.id || r.senderId || '');
      const profile = r.senderData?.profile;
      return {
        id: String(r.id),
        senderId,
        name: profile?.firstName || r.senderData?.email?.split('@')[0] || 'Member',
        message: r.firstMessage || r.content || r.message || 'New message',
        sourceType: r.sourceType || 'chat',
        emailMessageId: r.relatedMessageId || null,
        avatar: photoUrl(profile) || null,
      };
    });
    setRequests(mapped);
  }, []);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      setError('');
      try {
        if (tab === 'chats') await loadChats();
        else if (tab === 'emails') await loadEmails();
        else await loadRequests();
      } catch (e: any) {
        setError(e?.response?.data?.message || 'Could not load inbox');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [tab, loadChats, loadEmails, loadRequests]
  );

  useEffect(() => {
    setLoading(true);
    load();
  }, [tab, emailFilter, load]);

  useFocusEffect(
    useCallback(() => {
      load(true);

      let cancelled = false;
      const refresh = () => {
        if (!cancelled) load(true);
      };
      const onConnect = () => joinUserRoom(String(user?.id || ''));

      (async () => {
        if (!user?.id) return;
        try {
          const s = await getAppSocket();
          if (cancelled) return;
          joinUserRoom(String(user.id));
          s.on('connect', onConnect);
          s.on('new-message', refresh);
          s.on('new-email', refresh);
          s.on('contact-update', refresh);
          s.on('new-chat-request', refresh);
          s.on('chat-request-accepted', refresh);
        } catch {
          /* polling via pull-to-refresh still works */
        }
      })();

      return () => {
        cancelled = true;
        getAppSocket()
          .then((s) => {
            s.off('connect', onConnect);
            s.off('new-message', refresh);
            s.off('new-email', refresh);
            s.off('contact-update', refresh);
            s.off('new-chat-request', refresh);
            s.off('chat-request-accepted', refresh);
          })
          .catch(() => {});
      };
    }, [load, user?.id])
  );

  const acceptRequest = async (item: ChatRequestRow) => {
    try {
      const { data } = await api.put(`/api/messages/chat-requests/${item.id}/accept`);
      const isEmail =
        data?.sourceType === 'email' || item.sourceType === 'email' || Boolean(item.emailMessageId);
      const emailId = data?.emailMessageId || item.emailMessageId;
      if (isEmail) {
        if (emailId) navigation.navigate('EmailDetail', { emailId: String(emailId) });
        else navigation.getParent()?.navigate('MainTabs', { screen: 'Emails' });
      } else {
        const senderId = String(data?.senderId || item.senderId);
        if (!(await ensureCanOpenChat(navigation, { receiverId: senderId }))) {
          loadRequests();
          return;
        }
        navigation.navigate('Chat', {
          userId: senderId,
          name: item.name,
          avatar: item.avatar,
        });
      }
      loadRequests();
    } catch (e: any) {
      Alert.alert('Request', e?.response?.data?.message || 'Could not accept request');
    }
  };

  const rejectRequest = async (item: ChatRequestRow) => {
    try {
      await api.put(`/api/messages/chat-requests/${item.id}/reject`);
      loadRequests();
    } catch (e: any) {
      Alert.alert('Request', e?.response?.data?.message || 'Could not reject request');
    }
  };

  const chatSubTabs: { key: TabKey; label: string }[] = [
    { key: 'chats', label: 'Chats' },
    { key: 'requests', label: 'Requests' },
  ];

  const listPad = {
    paddingBottom: layout.tabBarHeight + 12,
    maxWidth: layout.isTablet ? layout.maxWidth : undefined,
    width: layout.isTablet ? ('100%' as const) : undefined,
    alignSelf: layout.isTablet ? ('center' as const) : undefined,
  };

  return (
    <View style={styles.root}>
      {!isEmailsTab ? (
        <View style={[styles.tabs, { paddingHorizontal: layout.isCompact ? 8 : 10 }]}>
          {chatSubTabs.map((t) => (
            <Pressable
              key={t.key}
              style={[styles.tab, tab === t.key && styles.tabActive]}
              onPress={() => {
                setTab(t.key);
                setLoading(true);
              }}
            >
              <Text style={[styles.tabText, { fontSize: layout.font.sm }, tab === t.key && styles.tabTextActive]}>
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {isEmailsTab || tab === 'emails' ? (
        <View style={[styles.filters, { paddingHorizontal: layout.pad }]}>
          {(['all', 'unread', 'read'] as const).map((f) => (
            <Pressable
              key={f}
              style={[styles.filterChip, emailFilter === f && styles.filterChipActive]}
              onPress={() => {
                setEmailFilter(f);
                setLoading(true);
              }}
            >
              <Text style={[styles.filterText, emailFilter === f && styles.filterTextActive]}>
                {f === 'all' ? 'All' : f === 'unread' ? 'Unread' : 'Read'}
              </Text>
            </Pressable>
          ))}
          <Pressable
            style={styles.composeBtn}
            onPress={async () => {
              if (!(await ensureCanSendEmailAccess(navigation))) return;
              navigation.navigate('ComposeEmail');
            }}
          >
            <AppIcon name="pencil" size={12} color="#fff" />
            <Text style={styles.composeText}>Compose</Text>
          </Pressable>
        </View>
      ) : null}

      {!!error && <Text style={styles.error}>{error}</Text>}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : tab === 'chats' ? (
        <FlatList
          data={contacts}
          keyExtractor={(item) => item.userId}
          contentContainerStyle={listPad}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brand} />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>No chats yet. Discover people and say hi.</Text>
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.row}
              onPress={async () => {
                if (
                  !(await ensureCanOpenChat(navigation, {
                    receiverId: item.userId,
                    skipForAi: item.isAiCompanion,
                  }))
                ) {
                  return;
                }
                navigation.navigate('Chat', {
                  userId: item.userId,
                  name: item.firstName,
                  avatar: item.avatar,
                  isAiCompanion: item.isAiCompanion,
                });
              }}
            >
              <PeerAvatar uri={item.avatar} name={item.firstName} />
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.name}>{item.firstName}</Text>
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
      ) : tab === 'emails' ? (
        <FlatList
          data={emails}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={listPad}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brand} />
          }
          ListEmptyComponent={<Text style={styles.empty}>No emails yet.</Text>}
          renderItem={({ item }) => {
            const from =
              item.senderData?.profile?.firstName ||
              item.senderData?.email?.split('@')[0] ||
              'Member';
            const unread = !item.isRead && String(item.receiver) === String(user?.id);
            return (
              <Pressable
                style={[styles.row, unread && styles.rowUnread]}
                onPress={() => navigation.navigate('EmailDetail', { emailId: String(item.id) })}
              >
                <View style={styles.avatar}>
                  <AppIcon name={unread ? 'envelope' : 'envelope-o'} size={16} color={colors.brand} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, unread && styles.nameUnread]} numberOfLines={1}>
                    {item.subject || '(No subject)'}
                  </Text>
                  <Text style={styles.preview} numberOfLines={1}>
                    {from} · {item.content || ''}
                  </Text>
                </View>
                <AppIcon name="chevron-right" size={14} color={colors.muted} />
              </Pressable>
            );
          }}
        />
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => item.id}
          contentContainerStyle={listPad}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brand} />
          }
          ListEmptyComponent={<Text style={styles.empty}>No pending chat requests.</Text>}
          renderItem={({ item }) => (
            <View style={styles.requestCard}>
              <View style={styles.requestTop}>
                <PeerAvatar uri={item.avatar} name={item.name} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.preview} numberOfLines={2}>
                    {item.message}
                  </Text>
                </View>
              </View>
              <View style={styles.requestActions}>
                <Pressable style={styles.rejectBtn} onPress={() => rejectRequest(item)}>
                  <Text style={styles.rejectText}>Decline</Text>
                </Pressable>
                <Pressable style={styles.acceptBtn} onPress={() => acceptRequest(item)}>
                  <Text style={styles.acceptText}>Accept</Text>
                </Pressable>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabs: {
    flexDirection: 'row',
    padding: 10,
    gap: 8,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: colors.bgMuted,
    alignItems: 'center',
  },
  tabActive: { backgroundColor: colors.brandSoft },
  tabText: { color: colors.muted, fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: colors.brand },
  filters: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexWrap: 'wrap',
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  filterText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  filterTextActive: { color: '#fff' },
  composeBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.brand,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  composeText: { color: '#fff', fontWeight: '700', fontSize: 12 },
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
  rowUnread: { backgroundColor: colors.brandSoft },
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
  nameUnread: { color: colors.brand },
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
  requestCard: {
    marginHorizontal: 12,
    marginTop: 10,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  requestTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  requestActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  rejectBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  rejectText: { color: colors.muted, fontWeight: '700' },
  acceptBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: colors.brand,
    alignItems: 'center',
  },
  acceptText: { color: '#fff', fontWeight: '700' },
});
