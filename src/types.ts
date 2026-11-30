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

export type ProfileLocation = {
  city?: string;
  country?: string;
  state?: string;
};

export type ProfileLifestyle = {
  zodiac?: string;
  work?: string;
  education?: string;
  languages?: string[];
  relationship?: string;
  haveKids?: boolean;
  smoke?: string;
  drink?: string;
  height?: string;
  bodyType?: string;
  eyes?: string;
  hair?: string;
};

export type ProfilePreferences = {
  lookingFor?: string | 'male' | 'female' | 'both';
  ageRange?: { min?: number; max?: number };
  description?: string;
};

export type AiPersonaPublic = {
  displayLabel?: string | null;
  characterBrief?: string | null;
  humourStyle?: string | null;
  messageLength?: string | null;
  emojiUse?: string | null;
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
  coverPhoto?: string | { url?: string } | null;
  location?: ProfileLocation | null;
  interests?: string[];
  lifestyle?: ProfileLifestyle | null;
  preferences?: ProfilePreferences | null;
  wishlist?: any[];
  todayStatus?: string | null;
  profileViews?: number;
  isOnline?: boolean;
  isAiCompanion?: boolean;
  aiPersona?: AiPersonaPublic | null;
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

export function lookingForLabel(lookingFor?: string) {
  const v = String(lookingFor || '').toLowerCase();
  if (v === 'male' || v === 'man') return 'Man';
  if (v === 'female' || v === 'woman') return 'Woman';
  if (v === 'both') return 'Both';
  return lookingFor || 'No answer';
}

export function displayOrDash(value?: string | number | null) {
  if (value === undefined || value === null || value === '') return 'No answer';
  return String(value);
}
