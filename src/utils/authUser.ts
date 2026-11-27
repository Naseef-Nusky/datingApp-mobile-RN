import type { User } from '../types';

/** Merge API auth payloads so registrationComplete is always on the user object. */
export function normalizeAuthUser(data: any, fallbackUser?: User | null): User | null {
  if (!data && !fallbackUser) return null;
  const raw = data?.user ?? (data?.id || data?.email ? data : null) ?? fallbackUser;
  if (!raw) return null;

  const registrationComplete =
    raw.registrationComplete ??
    data?.registrationComplete ??
    (data?.needsProfileCompletion === true ? false : undefined) ??
    fallbackUser?.registrationComplete;

  return {
    ...raw,
    ...(registrationComplete !== undefined ? { registrationComplete } : {}),
  } as User;
}
