import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

export type ChatUploadFile = {
  uri: string;
  name: string;
  type: string;
};

export function inferChatMessageType(file: ChatUploadFile): 'image' | 'video' | 'voice' | 'text' {
  const mime = String(file.type || '').toLowerCase();
  const name = String(file.name || '').toLowerCase();
  if (mime.startsWith('image/') || /\.(jpe?g|png|gif|webp|heic)$/i.test(name)) return 'image';
  if (mime.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(name)) return 'video';
  if (
    mime.startsWith('audio/') ||
    /\.(m4a|mp3|aac|wav|ogg|caf|webm|3gp)$/i.test(name) ||
    mime === 'audio/mp4'
  ) {
    return 'voice';
  }
  return 'text';
}

export function voiceUploadMetaFromUri(uri: string): ChatUploadFile {
  const lower = uri.toLowerCase();
  const ext = lower.includes('.3gp')
    ? '3gp'
    : lower.includes('.webm')
      ? 'webm'
      : lower.includes('.wav')
        ? 'wav'
        : 'm4a';
  const type =
    ext === '3gp'
      ? 'audio/3gpp'
      : ext === 'webm'
        ? 'audio/webm'
        : ext === 'wav'
          ? 'audio/wav'
          : 'audio/mp4';
  return {
    uri,
    name: `voice-${Date.now()}.${ext}`,
    type,
  };
}

export function imageUploadMetaFromPicker(asset: {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
}): ChatUploadFile {
  const uri = asset.uri;
  const mime = asset.mimeType || 'image/jpeg';
  const ext =
    (asset.fileName && asset.fileName.includes('.') && asset.fileName.split('.').pop()) ||
    (mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg');
  return {
    uri,
    name: asset.fileName || `photo-${Date.now()}.${ext}`,
    type: mime,
  };
}

/** RN FormData file part — works with axios multipart on iOS/Android. */
export function appendChatFile(form: FormData, file: ChatUploadFile) {
  form.append('file', {
    uri: file.uri,
    name: file.name,
    type: file.type,
  } as any);
}

/** Gallery image picker (permission + alert handled). Resolves null when cancelled/denied. */
export async function pickLibraryImage(): Promise<ChatUploadFile | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert('Photos', 'Allow photo access to share images.');
    return null;
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.85,
    allowsMultipleSelection: false,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  return imageUploadMetaFromPicker(result.assets[0]);
}

/** Gallery video picker for chat / email attachments. */
export async function pickLibraryVideo(): Promise<ChatUploadFile | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert('Videos', 'Allow photo access to share videos.');
    return null;
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    quality: 0.8,
    allowsMultipleSelection: false,
    videoMaxDuration: 60,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const mime = asset.mimeType || 'video/mp4';
  const ext =
    (asset.fileName && asset.fileName.includes('.') && asset.fileName.split('.').pop()) ||
    (mime.includes('quicktime') ? 'mov' : 'mp4');
  return {
    uri: asset.uri,
    name: asset.fileName || `video-${Date.now()}.${ext}`,
    type: mime,
  };
}

/** Let the user choose photo or video from library / camera. */
export function chooseMediaSource(): Promise<ChatUploadFile | null> {
  return new Promise((resolve) => {
    const run = (fn: () => Promise<ChatUploadFile | null>) =>
      fn()
        .then(resolve)
        .catch((e: any) => {
          Alert.alert('Media', e?.message || 'Could not attach media');
          resolve(null);
        });
    Alert.alert('Add media', undefined, [
      { text: 'Take photo', onPress: () => run(captureCameraImage) },
      { text: 'Photo from library', onPress: () => run(pickLibraryImage) },
      { text: 'Video from library', onPress: () => run(pickLibraryVideo) },
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
    ], { cancelable: true, onDismiss: () => resolve(null) });
  });
}

/** Camera capture via expo-image-picker. Resolves null when cancelled/denied. */
export async function captureCameraImage(): Promise<ChatUploadFile | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    Alert.alert('Camera', 'Allow camera access in Settings to take a photo.');
    return null;
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.85,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  return imageUploadMetaFromPicker(result.assets[0]);
}

/** Let the user choose camera or gallery. */
export function chooseImageSource(): Promise<ChatUploadFile | null> {
  return new Promise((resolve) => {
    const run = (fn: () => Promise<ChatUploadFile | null>) =>
      fn()
        .then(resolve)
        .catch((e: any) => {
          Alert.alert('Photo', e?.message || 'Could not attach photo');
          resolve(null);
        });
    Alert.alert('Add photo', undefined, [
      { text: 'Take photo', onPress: () => run(captureCameraImage) },
      { text: 'Choose from library', onPress: () => run(pickLibraryImage) },
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
    ], { cancelable: true, onDismiss: () => resolve(null) });
  });
}
