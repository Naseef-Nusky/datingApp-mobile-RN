import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { AppIcon } from './AppIcon';
import { BrandButton } from './BrandButton';
import { colors, radii } from '../theme';
import type { Story } from '../types';

const MAX_BYTES = 50 * 1024 * 1024; // Cap / backend limit

type Picked = {
  uri: string;
  name: string;
  type: string;
  isVideo: boolean;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  onStoryAdded?: (story: Story) => void;
};

function toPicked(asset: ImagePicker.ImagePickerAsset): Picked {
  const isVideo = asset.type === 'video' || String(asset.mimeType || '').startsWith('video/');
  const mime = asset.mimeType || (isVideo ? 'video/mp4' : 'image/jpeg');
  const ext =
    (asset.fileName && asset.fileName.includes('.') && asset.fileName.split('.').pop()) ||
    (isVideo ? 'mp4' : mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg');
  return {
    uri: asset.uri,
    name: asset.fileName || `story-${Date.now()}.${ext}`,
    type: mime,
    isVideo,
  };
}

/** Port of Cap AddStoryModal — POST /api/stories multipart, field name `media`. */
export function AddStoryModal({ visible, onClose, onStoryAdded }: Props) {
  const insets = useSafeAreaInsets();
  const [file, setFile] = useState<Picked | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) {
      setFile(null);
      setError('');
      setUploading(false);
    }
  }, [visible]);

  const accept = (asset?: ImagePicker.ImagePickerAsset) => {
    if (!asset) return;
    if (asset.fileSize && asset.fileSize > MAX_BYTES) {
      setError('File size must be less than 50MB');
      return;
    }
    setError('');
    setFile(toPicked(asset));
  };

  const fromLibrary = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError('Allow photo access to choose a story.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        quality: 0.85,
        allowsMultipleSelection: false,
      });
      if (!result.canceled) accept(result.assets?.[0]);
    } catch (e: any) {
      setError(e?.message || 'Could not open library');
    }
  };

  const fromCamera = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setError('Allow camera access in Settings to take a photo.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
      if (!result.canceled) accept(result.assets?.[0]);
    } catch (e: any) {
      setError(e?.message || 'Could not open camera');
    }
  };

  const upload = async () => {
    if (!file) {
      setError('Please select a file');
      return;
    }
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('media', { uri: file.uri, name: file.name, type: file.type } as any);
      const { data } = await api.post('/api/stories', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
      });
      onStoryAdded?.(data as Story);
      onClose();
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Failed to upload story');
    } finally {
      setUploading(false);
    }
  };

  const close = () => {
    if (!uploading) onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 14) + 6 }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Add story</Text>
            <Pressable onPress={close} hitSlop={8} style={styles.closeBtn} disabled={uploading}>
              <AppIcon name="times" size={18} color={colors.muted} />
            </Pressable>
          </View>

          <View style={styles.body}>
            {!file ? (
              <View style={{ gap: 10 }}>
                <Pressable style={styles.optionBtn} onPress={fromLibrary} disabled={uploading}>
                  <AppIcon name="picture-o" size={16} color={colors.brand} />
                  <Text style={styles.optionText}>Choose from library</Text>
                </Pressable>
                <Pressable style={styles.optionBtn} onPress={fromCamera} disabled={uploading}>
                  <AppIcon name="camera" size={16} color={colors.brand} />
                  <Text style={styles.optionText}>Take photo</Text>
                </Pressable>
              </View>
            ) : (
              <View>
                {file.isVideo ? (
                  <View style={[styles.preview, styles.videoPreview]}>
                    <AppIcon name="video-camera" size={36} color={colors.white} />
                    <Text style={styles.videoText} numberOfLines={1}>
                      {file.name}
                    </Text>
                  </View>
                ) : (
                  <Image source={{ uri: file.uri }} style={styles.preview} contentFit="cover" />
                )}
                <Pressable onPress={() => setFile(null)} disabled={uploading} style={styles.changeBtn}>
                  <Text style={styles.changeText}>Change</Text>
                </Pressable>
              </View>
            )}

            {!!error && <Text style={styles.error}>{error}</Text>}

            <BrandButton
              title={uploading ? 'Uploading...' : 'Add story'}
              icon="camera"
              onPress={upload}
              busy={uploading}
              disabled={!file || uploading}
              style={{ marginTop: 14 }}
            />
            <Text style={styles.info}>Your story will be visible for 24 hours</Text>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    overflow: 'hidden',
  },
  header: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  closeBtn: { position: 'absolute', right: 16, top: 16 },
  body: { padding: 16 },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  optionText: { color: colors.brand, fontWeight: '700', fontSize: 15 },
  preview: { width: '100%', height: 260, borderRadius: radii.md, backgroundColor: colors.brandSoft },
  videoPreview: { backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 16 },
  videoText: { color: colors.headerMuted, fontSize: 12 },
  changeBtn: { alignSelf: 'flex-start', paddingVertical: 8 },
  changeText: { color: colors.muted, fontWeight: '600', fontSize: 13 },
  error: {
    color: colors.danger,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: radii.sm,
    padding: 10,
    marginTop: 12,
    fontSize: 13,
  },
  info: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 12 },
});
