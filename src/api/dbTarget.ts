import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import {
  MOBILE_API_URL,
  WEBSITE_API_URL,
  getApiBaseUrl,
  setApiBaseUrl,
} from '../config';

const MODE_KEY = 'vantage_mobile_db_mode';

export type MobileDbMode = 'common' | 'separate';

export function modeToBaseUrl(mode: MobileDbMode) {
  return mode === 'separate' ? MOBILE_API_URL : WEBSITE_API_URL;
}

async function readStoredMode(): Promise<MobileDbMode | null> {
  try {
    const v = await SecureStore.getItemAsync(MODE_KEY);
    if (v === 'common' || v === 'separate') return v;
  } catch {
    /* ignore */
  }
  return null;
}

async function writeStoredMode(mode: MobileDbMode) {
  try {
    await SecureStore.setItemAsync(MODE_KEY, mode);
  } catch {
    /* ignore */
  }
}

/**
 * Ask website `/api/health` for CRM mobile DB mode, then point axios/socket
 * at website (common) or mobile worker (separate).
 * `changed` is true when mode flipped vs last run (caller should clear auth).
 */
export async function syncMobileDbTarget(): Promise<{
  mode: MobileDbMode;
  baseUrl: string;
  changed: boolean;
}> {
  const previousMode = await readStoredMode();
  let mode: MobileDbMode = previousMode || 'separate';

  try {
    const res = await axios.get(`${WEBSITE_API_URL}/api/health`, {
      timeout: 8000,
      validateStatus: () => true,
    });
    const raw = String(res.data?.mobileDbMode || '').toLowerCase();
    if (res.status === 200 && (raw === 'common' || raw === 'separate')) {
      mode = raw;
    } else {
      const w = await axios.get(`${WEBSITE_API_URL}/api/health/mobile-worker`, {
        timeout: 8000,
        validateStatus: () => true,
      });
      const m = String(w.data?.mode || '').toLowerCase();
      if (m === 'common' || m === 'separate') mode = m;
    }
  } catch {
    /* keep previous / default */
  }

  const nextBase = modeToBaseUrl(mode);
  const prevBase = getApiBaseUrl();
  setApiBaseUrl(nextBase);
  await writeStoredMode(mode);

  const changed = previousMode != null && previousMode !== mode;

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.info(
      `[RN API] mode=${mode} baseURL=${nextBase}` +
        (prevBase !== nextBase ? ` (was ${prevBase})` : '')
    );
  }

  return { mode, baseUrl: nextBase, changed };
}
