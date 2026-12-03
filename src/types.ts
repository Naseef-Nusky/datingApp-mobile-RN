export type User = {
  id: string;
  email?: string;
  userType?: string;
  credits?: number;
  subscriptionPlan?: string | null;
  subscriptionExpires?: string | null;
  subscriptionEndsAt?: string | null;
  todayStatus?: string | null;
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
  userType?: string;
  aiPersona?: AiPersonaPublic | null;
  user?: User | null;
};

export function photoUrl(profile?: Profile | null) {
  if (!profile) return null;
  const photos = profile.photos;
  if (Array.isArray(photos) && photos.length) {
    const first = photos[0];
    const url = typeof first === 'string' ? first : first?.url || null;
    if (url) return url;
  }
  return (profile as { profileImage?: string | null }).profileImage || null;
}

export function isAiCompanion(
  profile?: Profile | null | { isAiCompanion?: boolean; userType?: string; user?: User | null }
) {
  if (!profile) return false;
  if (profile.isAiCompanion || profile.user?.isAiCompanion) return true;
  const ut = profile.userType || profile.user?.userType;
  return ut === 'ai_companion';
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

/** Row from GET /api/stories (Cap StoriesCarousel / StoryViewer contract). */
export type Story = {
  id: string;
  userId?: string;
  mediaType?: 'photo' | 'video' | string;
  mediaUrl: string;
  createdAt?: string;
  expiresAt?: string;
  views?: Array<string | { userId?: string }>;
  user?: {
    id?: string;
    email?: string;
    profile?: {
      firstName?: string;
      lastName?: string;
      photos?: Array<string | { url?: string }>;
    } | null;
  } | null;
};

/** Stories grouped by author (one avatar bubble in the carousel). */
export type StoryGroup = {
  userId: string;
  name: string;
  avatar: string | null;
  isViewed: boolean;
  stories: Story[];
};
