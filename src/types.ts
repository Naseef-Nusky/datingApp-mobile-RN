export type User = {
  id: string;
  email?: string;
  userType?: string;
  credits?: number;
  isAiCompanion?: boolean;
  isVerified?: boolean;
  isFreeUser?: boolean;
  registrationComplete?: boolean;
};

export type Profile = {
  id?: string;
  userId: string;
  firstName?: string;
  lastName?: string;
  age?: number;
  gender?: string;
  bio?: string;
  photos?: Array<string | { url?: string }>;
  isOnline?: boolean;
  isAiCompanion?: boolean;
  user?: User | null;
};

export function photoUrl(profile?: Profile | null) {
  const photos = profile?.photos;
  if (!Array.isArray(photos) || !photos.length) return null;
  const first = photos[0];
  return typeof first === 'string' ? first : first?.url || null;
}

export function isAiCompanion(profile?: Profile | null) {
  return Boolean(profile?.isAiCompanion || profile?.user?.isAiCompanion);
}
