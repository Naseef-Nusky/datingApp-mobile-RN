import { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Modal, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { api } from '../api/client';
import { getAppSocket, joinUserRoom } from '../api/socket';
import { useAuth } from '../context/AuthContext';
import { AppIcon } from './AppIcon';
import { photoUrl } from '../types';
import { createSafeChannelName } from '../utils/agoraUtils';
import { colors, radii } from '../theme';

type IncomingCall = {
  callerId: string;
  callType: 'video' | 'voice';
  channelName: string;
};

/**
 * Cap IncomingCallManager parity — global incoming video/voice overlay.
 * Accept navigates into Call screen (RTC media needs native Agora / dev client).
 */
export function IncomingCallManager() {
  const { user } = useAuth();
  const navigation = useNavigation<any>();
  const [incoming, setIncoming] = useState<IncomingCall | null>(null);
  const [callerName, setCallerName] = useState('Incoming call');
  const [callerPhoto, setCallerPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sockRef = useRef<Awaited<ReturnType<typeof getAppSocket>> | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;

    (async () => {
      try {
        const s = await getAppSocket();
        if (cancelled) return;
        sockRef.current = s;
        joinUserRoom(String(user.id));

        const onIncoming = async (data: any) => {
          const callerId = String(data?.callerId || '');
          if (!callerId) return;
          const callType = data?.callType === 'voice' ? 'voice' : 'video';
          const channelName = createSafeChannelName('call', callerId, String(user.id));
          setIncoming({ callerId, callType, channelName });
          setCallerName('Incoming call');
          setCallerPhoto(null);
          try {
            const { data: profile } = await api.get(`/api/profiles/${callerId}`);
            setCallerName(profile?.firstName || 'Incoming call');
            setCallerPhoto(photoUrl(profile));
          } catch {
            /* optional */
          }
        };

        const clear = () => {
          setIncoming(null);
          setCallerName('Incoming call');
          setCallerPhoto(null);
        };

        s.on('connect', () => joinUserRoom(String(user.id)));
        s.on('incoming-call', onIncoming);
        s.on('call-cancelled', clear);
        s.on('call-rejected', clear);

        sockRef.current = s;
      } catch {
        /* ignore */
      }
    })();

    return () => {
      cancelled = true;
      const s = sockRef.current;
      if (!s) return;
      s.off('incoming-call');
      s.off('call-cancelled');
      s.off('call-rejected');
    };
  }, [user?.id]);

  const reject = () => {
    if (!incoming || !user?.id) return;
    sockRef.current?.emit('call-reject', {
      callerId: incoming.callerId,
      receiverId: String(user.id),
    });
    setIncoming(null);
  };

  const accept = () => {
    if (!incoming || !user?.id || busy) return;
    setBusy(true);
    sockRef.current?.emit('call-accept', {
      callerId: incoming.callerId,
      receiverId: String(user.id),
    });
    const payload = { ...incoming };
    setIncoming(null);
    setBusy(false);
    navigation.navigate('Call', {
      peerUserId: payload.callerId,
      peerName: callerName,
      callType: payload.callType,
      channelName: payload.channelName,
      role: 'callee',
    });
  };

  return (
    <Modal visible={Boolean(incoming)} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {callerPhoto ? (
            <Image source={{ uri: callerPhoto }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={styles.avatarFallback}>
              <AppIcon
                name={incoming?.callType === 'voice' ? 'phone' : 'video-camera'}
                size={32}
                color="#fff"
              />
            </View>
          )}
          <Text style={styles.name}>{callerName}</Text>
          <Text style={styles.sub}>
            Incoming {incoming?.callType === 'voice' ? 'voice' : 'video'} call
          </Text>
          <View style={styles.actions}>
            <Pressable style={[styles.btn, styles.decline]} onPress={reject} disabled={busy}>
              <AppIcon name="times" size={18} color="#fff" />
              <Text style={styles.btnText}>Decline</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.accept]} onPress={accept} disabled={busy}>
              {busy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <AppIcon
                    name={incoming?.callType === 'voice' ? 'phone' : 'video-camera'}
                    size={18}
                    color="#fff"
                  />
                  <Text style={styles.btnText}>Accept</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
  },
  avatar: { width: 96, height: 96, borderRadius: 48, marginBottom: 14 },
  avatarFallback: {
    width: 96,
    height: 96,
    borderRadius: 48,
    marginBottom: 14,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 22, fontWeight: '800', color: colors.text },
  sub: { color: colors.muted, marginTop: 6, marginBottom: 20 },
  actions: { flexDirection: 'row', gap: 12, width: '100%' },
  btn: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
  },
  decline: { backgroundColor: '#EF4444' },
  accept: { backgroundColor: '#22C55E' },
  btnText: { color: '#fff', fontWeight: '800' },
});
