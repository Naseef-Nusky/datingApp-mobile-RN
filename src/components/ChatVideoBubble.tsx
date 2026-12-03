import { StyleSheet, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { radii } from '../theme';

/** Compact inline video player for chat message bubbles. */
export function ChatVideoBubble({ src }: { src: string }) {
  const player = useVideoPlayer({ uri: src }, (p) => {
    p.loop = false;
    p.muted = false;
  });

  return (
    <View style={styles.wrap}>
      <VideoView player={player} style={styles.video} contentFit="cover" nativeControls />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 220,
    height: 160,
    borderRadius: radii.md,
    overflow: 'hidden',
    marginBottom: 6,
    backgroundColor: '#111',
  },
  video: { width: '100%', height: '100%' },
});
