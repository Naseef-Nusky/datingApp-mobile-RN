import { useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';
import { AppIcon } from './AppIcon';
import { colors } from '../theme';

const WAVEFORM = [4, 7, 5, 9, 6, 8, 4, 7, 5, 10, 6, 8, 5, 7, 4, 9, 6, 5, 8, 4, 7, 6, 9, 5];

function formatDuration(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

type Props = {
  src: string;
  isOwn?: boolean;
};

/** WhatsApp-style voice note bubble — play/pause + waveform. */
export function ChatVoiceMessageBubble({ src, isOwn = false }: Props) {
  const player = useAudioPlayer(src || undefined);
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    void setAudioModeAsync({
      playsInSilentMode: true,
      allowsRecording: false,
    });
  }, []);

  if (!src) {
    return <Text style={styles.error}>Missing voice message</Text>;
  }

  const playing = Boolean(status.playing);
  const duration = Number(status.duration) || 0;
  const current = Number(status.currentTime) || 0;
  const progress = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;

  const togglePlay = async () => {
    try {
      if (playing) {
        player.pause();
        return;
      }
      if (duration > 0 && current >= duration - 0.15) {
        await player.seekTo(0);
      }
      player.play();
    } catch {
      /* ignore */
    }
  };

  return (
    <View style={styles.row}>
      <Pressable
        style={[styles.playBtn, isOwn ? styles.playBtnOwn : styles.playBtnTheirs]}
        onPress={togglePlay}
      >
        <AppIcon
          name={playing ? 'pause' : 'play'}
          size={14}
          color={isOwn ? '#075E54' : '#128C7E'}
        />
      </Pressable>
      <View style={styles.waveWrap}>
        <View style={styles.wave}>
          {WAVEFORM.map((height, index) => {
            const barProgress = (index / WAVEFORM.length) * 100;
            const played = barProgress <= progress;
            return (
              <View
                key={index}
                style={[
                  styles.bar,
                  {
                    height: height + 6,
                    backgroundColor: played
                      ? isOwn
                        ? '#25D366'
                        : '#8696A0'
                      : isOwn
                        ? 'rgba(255,255,255,0.45)'
                        : '#C5CBD0',
                  },
                ]}
              />
            );
          })}
        </View>
        <Text style={[styles.time, isOwn && styles.timeOwn]}>
          {playing || current > 0 ? formatDuration(current) : formatDuration(duration)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 180, maxWidth: 260 },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtnOwn: { backgroundColor: 'rgba(255,255,255,0.85)' },
  playBtnTheirs: { backgroundColor: '#ECE5DD' },
  waveWrap: { flex: 1, minWidth: 0 },
  wave: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 28 },
  bar: { width: 2, borderRadius: 2 },
  time: { marginTop: 4, fontSize: 11, color: colors.muted, fontVariant: ['tabular-nums'] },
  timeOwn: { color: 'rgba(255,255,255,0.85)' },
  error: { fontSize: 12, color: colors.danger },
});
