/** Default: datingApp-backend mobile instance (PORT=5002, separate DB). Override via EXPO_PUBLIC_API_URL. */
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5002').replace(
  /\/$/,
  ''
);
/** Public website (Terms, Privacy, etc.) — same as frontend. */
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL || 'https://vantagedating.com').replace(
  /\/$/,
  ''
);
export const SUPPORT_EMAIL = 'support@vantagedating.com';
export const MOBILE_API_PREFIX = '/api/mobile';

export function toMobileApiPath(path: string) {
  if (!path) return path;
  if (path.startsWith(MOBILE_API_PREFIX)) return path;
  if (path.startsWith('/api/')) return path.replace(/^\/api\//, `${MOBILE_API_PREFIX}/`);
  return `${MOBILE_API_PREFIX}/${path.replace(/^\//, '')}`;
}
