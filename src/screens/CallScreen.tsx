import { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Alert,
  PermissionsAndroid,
  Platform,
  type Permission,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { IRtcEngine } from 'react-native-agora';
import { requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { api } from '../api/client';
import { getAppSocket, joinUserRoom } from '../api/socket';
import { useAuth } from '../context/AuthContext';
import { AppIcon } from '../components/AppIcon';
import { createSafeChannelName, isAgoraNativeAvailable } from '../utils/agoraUtils';
import type { AppStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'Call'>;

type Status = 'connecting' | 'waiting' | 'connected' | 'unavailable' | 'ended';

/** Lazy-load the native module so Expo Go never crashes on require. */
function loadAgora(): typeof import('react-native-agora') | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('react-native-agora');
  } catch {
    return null;
  }
}

async function ensureMediaPermissions(video: boolean) {
  if (Platform.OS === 'android') {
    const wanted: Permission[] = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
    if (video) wanted.push(PermissionsAndroid.PERMISSIONS.CAMERA);
    const res = await PermissionsAndroid.requestMultiple(wanted);
    return wanted.every((p) => res[p] === PermissionsAndroid.RESULTS.GRANTED);
  }

  // iOS: previously skipped prompts and relied on Agora — request explicitly first.
  const mic = await requestRecordingPermissionsAsync();
  if (!mic.granted) return false;
  if (video) {
    const cam = await ImagePicker.requestCameraPermissionsAsync();
    if (!cam.granted) return false;
  }
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      allowsRecording: true,
    });
  } catch {
    /* non-fatal */
  }
  return true;
}

/**
 * Agora live A/V (Cap AgoraVoice/VideoCall parity).
 * Needs a development build (`npx expo run:ios`); Expo Go only gets signaling + token.
 */
export function CallScreen({ route, navigation }: Props) {
  const { peerUserId, peerName, callType, channelName: channelParam } = route.params;
  const { user, refreshMe } = useAuth();
  const isVideo = callType === 'video';

  // Prefer the channel from signaling / caller so both sides join the same room.
  const channelName =
    (channelParam && String(channelParam).trim()) ||
    createSafeChannelName('call', user?.id ?? '', peerUserId);

  const [status, setStatus] = useState<Status>('connecting');
  const [remoteUid, setRemoteUid] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [joined, setJoined] = useState(false);

  const engineRef = useRef<IRtcEngine | null>(null);
  const handlerRef = useRef<any>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef(0);
  const endedRef = useRef(false);
  const refreshRef = useRef(refreshMe);
  refreshRef.current = refreshMe;

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startTimer = () => {
    if (timerRef.current) return;
    timerRef.current = setInterval(() => {
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);
    }, 1000);
  };

  const teardownEngine = () => {
    const engine = engineRef.current;
    engineRef.current = null;
    if (!engine) return;
    try {
      if (handlerRef.current) engine.unregisterEventHandler(handlerRef.current);
    } catch {
      /* ignore */
    }
    try {
      engine.leaveChannel();
    } catch {
      /* ignore */
    }
    try {
      engine.release();
    } catch {
      /* ignore */
    }
    handlerRef.current = null;
  };

  /** Idempotent finish: stop media, optionally notify peer (Cap payload), refresh credits. */
  const finish = useCallback(
    async (notifyPeer: boolean) => {
      if (endedRef.current) return;
      endedRef.current = true;
      stopTimer();
      teardownEngine();
      setStatus('ended');

      if (notifyPeer && user?.id) {
        try {
          const s = await getAppSocket();
          s.emit('call-end', {
            userId: String(user.id),
            otherUserId: String(peerUserId),
            duration: elapsedRef.current,
          });
        } catch {
          /* ignore */
        }
      }
      setTimeout(() => {
        refreshRef.current().catch(() => {});
      }, 700);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [peerUserId, user?.id]
  );

  const endCall = useCallback(async () => {
    await finish(true);
    if (navigation.canGoBack()) navigation.goBack();
  }, [finish, navigation]);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;

    const onRemoteEnded = () => {
      if (cancelled) return;
      finish(false).then(() => {
        if (navigation.canGoBack()) navigation.goBack();
      });
    };

    (async () => {
      let socket: Awaited<ReturnType<typeof getAppSocket>> | null = null;
      try {
        socket = await getAppSocket();
        joinUserRoom(String(user.id));
        socket.on('call-ended', onRemoteEnded);
        socket.on('call-rejected', onRemoteEnded);
      } catch {
        /* signaling optional for media */
      }

      try {
        const { data } = await api.post('/api/agora/rtc-token', {
          channelName,
          uid: String(user.id),
        });
        if (cancelled) return;

        const token: string | undefined = data?.token;
        const appId: string | undefined = data?.appId;
        const uid = Number(data?.uid) || 0;
        if (!token || !appId) throw new Error('Call service did not return a token');

        if (!isAgoraNativeAvailable()) {
          setStatus('unavailable');
          return;
        }

        const agora = loadAgora();
        if (!agora) {
          setStatus('unavailable');
          return;
        }

        if (!(await ensureMediaPermissions(isVideo))) {
          Alert.alert('Permissions', 'Microphone/camera permission is required for calls.');
          await finish(true);
          if (navigation.canGoBack()) navigation.goBack();
          return;
        }
        if (cancelled) return;

        const { createAgoraRtcEngine, ChannelProfileType, ClientRoleType } = agora;
        const engine = createAgoraRtcEngine();
        engineRef.current = engine;

        const handler = {
          onJoinChannelSuccess: () => {
            if (!cancelled) {
              setJoined(true);
              setStatus((s) => (s === 'connected' ? s : 'waiting'));
            }
          },
          onUserJoined: (_conn: unknown, uidJoined: number) => {
            if (cancelled) return;
            setRemoteUid(uidJoined);
            setStatus('connected');
            startTimer(); // Cap parity: clock starts when the remote user joins
          },
          onUserOffline: (_conn: unknown, uidLeft: number) => {
            if (cancelled) return;
            setRemoteUid((cur) => (cur === uidLeft ? null : cur));
            endCall();
          },
          onError: (err: number, msg: string) => {
            console.warn('[Agora] error', err, msg);
          },
        };
        handlerRef.current = handler;

        engine.initialize({ appId });
        engine.registerEventHandler(handler);
        engine.setChannelProfile(ChannelProfileType.ChannelProfileCommunication);
        engine.setClientRole(ClientRoleType.ClientRoleBroadcaster);
        engine.enableAudio();
        if (isVideo) {
          engine.enableVideo();
          engine.startPreview();
        }
        engine.joinChannel(token, channelName, uid, {});
      } catch (e: any) {
        if (cancelled) return;
        Alert.alert('Call', e?.response?.data?.message || e?.message || 'Could not start call');
        await finish(true);
        if (navigation.canGoBack()) navigation.goBack();
      }
    })();

    return () => {
      cancelled = true;
      getAppSocket()
        .then((s) => {
          s.off('call-ended', onRemoteEnded);
          s.off('call-rejected', onRemoteEnded);
        })
        .catch(() => {});
      // Leaving the screen any other way (e.g. back gesture) still ends the call.
      finish(true).catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelName, user?.id]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.muteLocalAudioStream(next);
  };

  const flipCamera = () => {
    engineRef.current?.switchCamera();
  };

  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const clock = `${mins}:${secs.toString().padStart(2, '0')}`;

  const agora = status === 'waiting' || status === 'connected' ? loadAgora() : null;
  const SurfaceView = agora?.RtcSurfaceView;
  const showRemoteVideo = isVideo && SurfaceView && remoteUid != null;
  const showLocalVideo = isVideo && SurfaceView && joined;

  const subtitle =
    status === 'connecting'
      ? 'Connecting…'
      : status === 'waiting'
        ? 'Ringing… waiting for them to join'
        : status === 'connected'
          ? `${isVideo ? 'Video' : 'Voice'} · ${clock}`
          : status === 'unavailable'
            ? 'Live audio/video unavailable'
            : 'Ended';

  return (
    <View style={styles.root}>
      {showRemoteVideo && agora ? (
        <SurfaceView
          style={StyleSheet.absoluteFill}
          canvas={{
            uid: remoteUid as number,
            renderMode: agora.RenderModeType.RenderModeHidden,
          }}
        />
      ) : null}

      {showLocalVideo && agora ? (
        <View style={styles.pip}>
          <SurfaceView
            style={StyleSheet.absoluteFill}
            zOrderMediaOverlay
            canvas={{
              uid: 0,
              sourceType: agora.VideoSourceType.VideoSourceCamera,
              renderMode: agora.RenderModeType.RenderModeHidden,
            }}
          />
        </View>
      ) : null}

      <View style={[styles.center, showRemoteVideo ? styles.centerOverlay : null]} pointerEvents="none">
        {!showRemoteVideo ? (
          <AppIcon name={isVideo ? 'video-camera' : 'phone'} size={48} color="#fff" />
        ) : null}
        <Text style={styles.title}>{peerName || 'Call'}</Text>
        <Text style={styles.sub}>{subtitle}</Text>
        {status === 'connecting' || status === 'waiting' ? (
          <ActivityIndicator color="#fff" style={{ marginTop: 16 }} />
        ) : null}
        {status === 'unavailable' ? (
          <Text style={styles.hint}>
            Live audio/video needs the native Agora SDK, which isn't available in Expo Go.
            {'\n'}Build a development client with `npx expo run:ios` (or `npx expo run:android`)
            to make real calls. Signaling is still active so your match sees the call.
          </Text>
        ) : null}
      </View>

      <View style={styles.controls}>
        {status === 'waiting' || status === 'connected' ? (
          <Pressable style={[styles.round, muted && styles.roundActive]} onPress={toggleMute}>
            <AppIcon name={muted ? 'microphone-slash' : 'microphone'} size={22} color="#fff" />
          </Pressable>
        ) : null}
        <Pressable style={styles.end} onPress={endCall}>
          <AppIcon name="times" size={22} color="#fff" />
          <Text style={styles.endText}>End</Text>
        </Pressable>
        {isVideo && (status === 'waiting' || status === 'connected') ? (
          <Pressable style={styles.round} onPress={flipCamera}>
            <AppIcon name="refresh" size={22} color="#fff" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#111827' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  centerOverlay: { justifyContent: 'flex-start', paddingTop: 80 },
  title: { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 16 },
  sub: { color: '#9CA3AF', marginTop: 8, fontSize: 15 },
  hint: {
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 20,
    fontSize: 13,
    paddingHorizontal: 12,
  },
  pip: {
    position: 'absolute',
    top: 60,
    right: 16,
    width: 110,
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
    zIndex: 5,
  },
  controls: {
    position: 'absolute',
    bottom: 48,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    zIndex: 10,
  },
  round: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundActive: { backgroundColor: '#EF4444' },
  end: {
    backgroundColor: '#EF4444',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 28,
  },
  endText: { color: '#fff', fontWeight: '800', fontSize: 16 },
});
