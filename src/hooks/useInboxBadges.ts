import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { api } from '../api/client';
import { getAppSocket, joinUserRoom } from '../api/socket';
import { useAuth } from '../context/AuthContext';

export function formatTabBadge(count: number): number | string | undefined {
  if (!count || count < 1) return undefined;
  return count > 99 ? '99+' : count;
}

/** Live unread counts for Chat / Email bottom-tab badges. */
export function useInboxBadges() {
  const { user } = useAuth();
  const [chatUnread, setChatUnread] = useState(0);
  const [emailUnread, setEmailUnread] = useState(0);

  const refresh = useCallback(async () => {
    if (!user?.id) {
      setChatUnread(0);
      setEmailUnread(0);
      return;
    }
    try {
      const [convRes, emailRes, reqRes] = await Promise.all([
        api.get('/api/messages/conversations'),
        api.get('/api/messages/emails', { params: { filter: 'unread' } }),
        api.get('/api/messages/chat-requests').catch(() => ({ data: [] })),
      ]);

      const raw = Array.isArray(convRes.data) ? convRes.data : convRes.data?.conversations || [];
      const chatSum = (raw as any[]).reduce((sum, c) => sum + Number(c?.unreadCount || 0), 0);
      const requestCount = Array.isArray(reqRes.data) ? reqRes.data.length : 0;
      setChatUnread(chatSum + requestCount);

      const emails = Array.isArray(emailRes.data) ? emailRes.data : [];
      setEmailUnread(emails.length);
    } catch {
      /* keep last known counts */
    }
  }, [user?.id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!user?.id) return;

    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const onAppState = (state: string) => {
      if (state === 'active' && !cancelled) refresh();
    };
    const sub = AppState.addEventListener('change', onAppState);

    const onEvent = () => {
      if (!cancelled) refresh();
    };
    const onConnect = () => {
      joinUserRoom(String(user.id));
      onEvent();
    };

    (async () => {
      try {
        const s = await getAppSocket();
        if (cancelled) return;
        joinUserRoom(String(user.id));
        s.on('connect', onConnect);
        s.on('new-message', onEvent);
        s.on('new-email', onEvent);
        s.on('contact-update', onEvent);
        s.on('new-chat-request', onEvent);
        s.on('chat-request-accepted', onEvent);
        s.on('messages-read', onEvent);
      } catch {
        /* pull/poll still works */
      }
    })();

    pollTimer = setInterval(() => {
      if (!cancelled) refresh();
    }, 45000);

    return () => {
      cancelled = true;
      sub.remove();
      if (pollTimer) clearInterval(pollTimer);
      getAppSocket()
        .then((s) => {
          s.off('connect', onConnect);
          s.off('new-message', onEvent);
          s.off('new-email', onEvent);
          s.off('contact-update', onEvent);
          s.off('new-chat-request', onEvent);
          s.off('chat-request-accepted', onEvent);
          s.off('messages-read', onEvent);
        })
        .catch(() => {});
    };
  }, [user?.id, refresh]);

  return {
    chatUnread,
    emailUnread,
    chatBadge: formatTabBadge(chatUnread),
    emailBadge: formatTabBadge(emailUnread),
    refresh,
  };
}
