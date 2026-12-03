/**
 * Website API (DB_* + CRM mode file). RN asks this host which DB mode is active.
 *
 * Production (recommended):
 *   EXPO_PUBLIC_API_URL=https://api.vantagedating.com
 *   EXPO_PUBLIC_MOBILE_API_URL=https://mobile-api.vantagedating.com  (nginx → MOBILE_PORT)
 *
 * If MOBILE URL is omitted, RN keeps using the website URL for both modes and
 * relies on the server `/api/mobile` proxy when mode=separate.
 */
function stripSlash(url: string) {
  return String(url || '').replace(/\/$/, '');
}

/** Website process — owns mobileDbMode + /api/mobile proxy when mode=separate. */
export const WEBSITE_API_URL = stripSlash(
  process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5001'
);

function deriveMobileApiUrl(websiteUrl: string) {
  // Local default: website :5001 → mobile worker :5002
  if (/:5001\b/.test(websiteUrl)) {
    return websiteUrl.replace(/:5001\b/, ':5002');
  }
  // Production HTTPS with no separate mobile host → same origin (proxy handles DB)
  return websiteUrl;
}

/**
 * Mobile worker (MOBILE_DB_*). Used when CRM sets Mobile DB (RN) = separate.
 */
export const MOBILE_API_URL = stripSlash(
  process.env.EXPO_PUBLIC_MOBILE_API_URL || deriveMobileApiUrl(WEBSITE_API_URL) || 'http://localhost:5002'
);

/** @deprecated Use getApiBaseUrl() — value follows CRM mobile DB mode. */
export let API_BASE_URL = WEBSITE_API_URL;

export function setApiBaseUrl(url: string) {
  API_BASE_URL = stripSlash(url) || WEBSITE_API_URL;
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}

/** Public website (Terms, Privacy, etc.) — same as frontend. */
export const SITE_URL = stripSlash(
  process.env.EXPO_PUBLIC_SITE_URL || 'https://vantagedating.com'
);
export const SUPPORT_EMAIL = 'support@vantagedating.com';
export const MOBILE_API_PREFIX = '/api/mobile';

export function toMobileApiPath(path: string) {
  if (!path) return path;
  if (path.startsWith(MOBILE_API_PREFIX)) return path;
  if (path.startsWith('/api/')) return path.replace(/^\/api\//, `${MOBILE_API_PREFIX}/`);
  return `${MOBILE_API_PREFIX}/${path.replace(/^\//, '')}`;
}
