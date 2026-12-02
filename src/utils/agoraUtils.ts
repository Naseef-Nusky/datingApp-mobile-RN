/**
 * Cap agoraUtils.createSafeChannelName — keep channels ≤ 64 bytes and Cap-compatible.
 */
export function createSafeChannelName(
  prefix: string,
  userId1: string | number,
  userId2?: string | number | null
) {
  const sanitizeId = (id: string | number | null | undefined) => {
    if (!id) return '';
    const cleaned = String(id).replace(/-/g, '').replace(/[^a-zA-Z0-9]/g, '');
    return cleaned.substring(0, 12);
  };

  const id1 = sanitizeId(userId1);
  const id2 = userId2 != null ? sanitizeId(userId2) : '';

  let channelName: string;
  if (id2) {
    const ids = [id1, id2].sort();
    channelName = `${prefix}_${ids[0]}_${ids[1]}`;
  } else {
    channelName = `${prefix}_${id1}`;
  }

  const byteLength = new TextEncoder().encode(channelName).length;
  if (byteLength > 64) {
    return channelName.substring(0, 64);
  }

  return channelName.replace(/[^a-zA-Z0-9\s!#$%&()+-\:;<=.>?@\[\]^_{}|~,]/g, '');
}

export function isAgoraNativeAvailable() {
  try {
    // Expo Go has no Agora native module; development builds do.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Constants = require('expo-constants').default;
    if (Constants?.appOwnership === 'expo') return false;
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    require('react-native-agora');
    return true;
  } catch {
    return false;
  }
}
