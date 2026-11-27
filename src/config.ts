export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5001').replace(
  /\/$/,
  ''
);
export const MOBILE_API_PREFIX = '/api/mobile';

export function toMobileApiPath(path: string) {
  if (!path) return path;
  if (path.startsWith(MOBILE_API_PREFIX)) return path;
  if (path.startsWith('/api/')) return path.replace(/^\/api\//, `${MOBILE_API_PREFIX}/`);
  return `${MOBILE_API_PREFIX}/${path.replace(/^\//, '')}`;
}
