import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../api/client';
import { useAuth } from './AuthContext';
import en from '../locales/en.json';
import enUk from '../locales/en-uk.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import de from '../locales/de.json';

export const SUPPORTED_LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
  { value: 'zh', label: '中文' },
  { value: 'it', label: 'Italiano' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'ja', label: '日本語' },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['value'];

type Translations = Record<string, any>;

const STORAGE_KEY = 'app_language';
const LOCALE_CACHE_PREFIX = 'app_locale_';

/** Locales bundled in the app (no network needed). */
const BUNDLED: Record<string, Translations> = {
  en,
  'en-uk': enUk,
  es,
  fr,
  de,
};

const isEnglish = (lang: string) => lang === 'en' || lang === 'en-uk';
const isKnown = (lang: string) =>
  lang === 'en-uk' || SUPPORTED_LANGUAGES.some((l) => l.value === lang);

/** Get nested value by dot path, e.g. 'nav.inbox'. Returns undefined when missing. */
function lookup(obj: Translations | undefined, path: string): string | undefined {
  if (!obj || !path) return undefined;
  const v = path.split('.').reduce<any>((o, k) => (o != null ? o[k] : undefined), obj);
  return typeof v === 'string' && v.length ? v : undefined;
}

type LanguageContextValue = {
  language: string;
  languages: typeof SUPPORTED_LANGUAGES;
  loadingLang: boolean;
  /** Nested lookup; falls back to English, then `fallback`, then the key itself. */
  t: (key: string, fallback?: string) => string;
  changeLanguage: (lang: string) => Promise<void>;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [language, setLanguageState] = useState<string>('en');
  const [loadingLang, setLoadingLang] = useState(false);
  const [cache, setCache] = useState<Record<string, Translations>>(() => ({ ...BUNDLED }));
  const cacheRef = useRef(cache);
  cacheRef.current = cache;
  const languageRef = useRef(language);
  languageRef.current = language;

  const translations = cache[language] ?? cache.en ?? en;

  const t = useCallback(
    (key: string, fallback?: string) =>
      lookup(translations, key) ?? lookup(cache.en ?? en, key) ?? fallback ?? key,
    [translations, cache.en]
  );

  /** Ensure a locale is in the cache (bundled → AsyncStorage → server). Returns true if usable. */
  const ensureLocale = useCallback(async (lang: string): Promise<boolean> => {
    if (cacheRef.current[lang]) return true;
    try {
      const stored = await AsyncStorage.getItem(`${LOCALE_CACHE_PREFIX}${lang}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        setCache((prev) => ({ ...prev, [lang]: parsed }));
        // Refresh in background but use stored copy right away.
        api
          .get('/api/translate/locale', { params: { target: lang } })
          .then(({ data }) => {
            if (data && typeof data === 'object') {
              setCache((prev) => ({ ...prev, [lang]: data }));
              AsyncStorage.setItem(`${LOCALE_CACHE_PREFIX}${lang}`, JSON.stringify(data)).catch(
                () => {}
              );
            }
          })
          .catch(() => {});
        return true;
      }
    } catch {
      /* fall through to network */
    }
    setLoadingLang(true);
    try {
      const { data } = await api.get('/api/translate/locale', { params: { target: lang } });
      if (!data || typeof data !== 'object') return false;
      setCache((prev) => ({ ...prev, [lang]: data }));
      AsyncStorage.setItem(`${LOCALE_CACHE_PREFIX}${lang}`, JSON.stringify(data)).catch(() => {});
      return true;
    } catch (e: any) {
      console.warn('Could not load locale', lang, e?.message);
      return false;
    } finally {
      setLoadingLang(false);
    }
  }, []);

  // Restore saved language on app start.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        if (!saved || !isKnown(saved) || cancelled) return;
        if (await ensureLocale(saved)) {
          if (!cancelled) setLanguageState(saved);
        }
      } catch {
        /* keep default */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ensureLocale]);

  const changeLanguage = useCallback(
    async (lang: string) => {
      if (!isKnown(lang)) return;
      try {
        await AsyncStorage.setItem(STORAGE_KEY, lang);
      } catch {
        /* ignore */
      }
      if (user) {
        try {
          await api.put('/api/settings', { language: lang });
        } catch (err: any) {
          console.warn('Could not save language to server:', err?.message);
        }
      }
      if (!isEnglish(lang) && !cacheRef.current[lang]) {
        await ensureLocale(lang);
      }
      // If the locale could not be loaded, t() falls back to English keys.
      setLanguageState(lang);
    },
    [user, ensureLocale]
  );

  // On login: apply server-saved language.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get('/api/settings');
        const saved: string | undefined = data?.language;
        if (!saved || cancelled || !isKnown(saved) || saved === languageRef.current) return;

        const currentStored = (await AsyncStorage.getItem(STORAGE_KEY)) || '';
        // Don't overwrite a local non-English choice with the server default 'en'.
        const serverIsDefaultEn = isEnglish(saved);
        const hasNonEnglishStored = !!currentStored && !isEnglish(currentStored);
        if (serverIsDefaultEn && hasNonEnglishStored) return;

        const ok = await ensureLocale(saved);
        if (!ok || cancelled) return;
        setLanguageState(saved);
        AsyncStorage.setItem(STORAGE_KEY, saved).catch(() => {});
      } catch {
        /* keep local language */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      languages: SUPPORTED_LANGUAGES,
      loadingLang,
      t,
      changeLanguage,
    }),
    [language, loadingLang, t, changeLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
