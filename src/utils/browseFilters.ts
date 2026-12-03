/** Browse filters for GET /api/profiles — ported from Cap SearchFilterModal + Dashboard.fetchProfiles. */

export type BrowseFilters = {
  lookingFor: string;
  ageMin: string;
  ageMax: string;
  location: string;
  availableForVideoChat: boolean;
  compatibleZodiacOnly: boolean;
  zodiacSigns: string[];
  interests: string[];
  education: string;
  languages: string[];
  relationship: string;
  kids: string;
  smoke: string;
  drink: string;
  heightMin: string;
  heightMax: string;
  bodyType: string;
  eyes: string;
  hair: string;
};

/** Empty Discover state before the user opens Filters (matches Cap Dashboard boot). */
export const EMPTY_BROWSE_FILTERS: BrowseFilters = {
  lookingFor: '',
  ageMin: '',
  ageMax: '',
  location: '',
  availableForVideoChat: false,
  compatibleZodiacOnly: false,
  zodiacSigns: [],
  interests: [],
  education: '',
  languages: [],
  relationship: '',
  kids: '',
  smoke: '',
  drink: '',
  heightMin: '',
  heightMax: '',
  bodyType: '',
  eyes: '',
  hair: '',
};

/**
 * Cap SearchFilterModal defaults / “Set to default”:
 * lookingFor man → browse women, ages 20–35.
 */
export const DEFAULT_BROWSE_FILTERS: BrowseFilters = {
  ...EMPTY_BROWSE_FILTERS,
  lookingFor: 'man',
  ageMin: '20',
  ageMax: '35',
};

export function cloneBrowseFilters(f: BrowseFilters): BrowseFilters {
  return {
    ...f,
    zodiacSigns: [...f.zodiacSigns],
    interests: [...f.interests],
    languages: [...f.languages],
  };
}

export function isBrowseFiltersEmpty(f: BrowseFilters): boolean {
  return countActiveFilters(f) === 0;
}

/** Port of Cap `lookingForToBrowseGenderParam`. */
export function lookingForToBrowseGender(lookingFor?: string): string | undefined {
  if (!lookingFor) return undefined;
  const v = String(lookingFor).trim().toLowerCase();
  if (v === 'both' || v === 'all') return 'all';
  if (v === 'male' || v === 'female' || v === 'other') return v;
  if (v === 'man') return 'female';
  if (v === 'woman') return 'male';
  if (v === 'man-man') return 'male';
  if (v === 'woman-woman') return 'female';
  if (v === 'man-both' || v === 'woman-both') return 'all';
  return undefined;
}

/** Builds axios `params` exactly like Cap's URLSearchParams logic. */
export function buildBrowseParams(
  filters: BrowseFilters,
  base: Record<string, string | number> = {}
): Record<string, string | number> {
  const p: Record<string, string | number> = { ...base };
  const gender = lookingForToBrowseGender(filters.lookingFor);
  if (gender) p.gender = gender;

  if (filters.ageMin) p.minAge = filters.ageMin;
  if (filters.ageMax) p.maxAge = filters.ageMax;

  const loc = filters.location.trim().replace(/\s+/g, ' ');
  if (loc) {
    if (loc.includes(',')) {
      const parts = loc.split(',').map((x) => x.trim()).filter(Boolean);
      if (parts[0]) p.city = parts[0];
      if (parts[1]) p.country = parts[1];
    } else {
      p.location = loc;
    }
  }

  if (filters.availableForVideoChat) p.videoChat = 'true';
  if (filters.zodiacSigns.length) p.zodiacSigns = filters.zodiacSigns.join(',');
  if (filters.interests.length) p.interests = filters.interests.join(',');
  if (filters.education) p.education = filters.education;
  if (filters.languages.length) p.languages = filters.languages.join(',');
  if (filters.relationship) p.relationship = filters.relationship;
  if (filters.kids) p.kids = filters.kids;
  if (filters.smoke) p.smoke = filters.smoke;
  if (filters.drink) p.drink = filters.drink;
  if (filters.heightMin) p.minHeight = filters.heightMin;
  if (filters.heightMax) p.maxHeight = filters.heightMax;
  if (filters.bodyType) p.bodyType = filters.bodyType;
  if (filters.eyes) p.eyes = filters.eyes;
  if (filters.hair) p.hair = filters.hair;
  if (filters.compatibleZodiacOnly) p.compatibleZodiacOnly = 'true';
  return p;
}

export function countActiveFilters(f: BrowseFilters): number {
  let n = 0;
  if (f.lookingFor) n++;
  if (f.ageMin || f.ageMax) n++;
  if (f.location.trim()) n++;
  if (f.availableForVideoChat) n++;
  if (f.compatibleZodiacOnly) n++;
  if (f.zodiacSigns.length) n++;
  if (f.interests.length) n++;
  if (f.languages.length) n++;
  for (const k of [
    'education',
    'relationship',
    'kids',
    'smoke',
    'drink',
    'heightMin',
    'heightMax',
    'bodyType',
    'eyes',
    'hair',
  ] as const) {
    if (f[k]) n++;
  }
  return n;
}

// ---- Option lists (from Cap SearchFilterModal) ----

/** Cap SearchFilterModal options — no empty “Any” row (defaults to man). */
export const LOOKING_FOR_OPTIONS = [
  { label: 'Man looking for a Woman', value: 'man' },
  { label: 'Woman looking for a Man', value: 'woman' },
  { label: 'Man looking for a Man', value: 'man-man' },
  { label: 'Woman looking for a Woman', value: 'woman-woman' },
  { label: 'Man looking for a Man or Woman', value: 'man-both' },
  { label: 'Woman looking for a Man or Woman', value: 'woman-both' },
];

export const ZODIAC_SIGNS = [
  { id: 'aries', name: 'Aries', symbol: '♈' },
  { id: 'taurus', name: 'Taurus', symbol: '♉' },
  { id: 'gemini', name: 'Gemini', symbol: '♊' },
  { id: 'cancer', name: 'Cancer', symbol: '♋' },
  { id: 'leo', name: 'Leo', symbol: '♌' },
  { id: 'virgo', name: 'Virgo', symbol: '♍' },
  { id: 'libra', name: 'Libra', symbol: '♎' },
  { id: 'scorpio', name: 'Scorpio', symbol: '♏' },
  { id: 'sagittarius', name: 'Sagittarius', symbol: '♐' },
  { id: 'capricorn', name: 'Capricorn', symbol: '♑' },
  { id: 'aquarius', name: 'Aquarius', symbol: '♒' },
  { id: 'pisces', name: 'Pisces', symbol: '♓' },
];

export const INTEREST_OPTIONS = [
  'Lying on the beach',
  'Camping',
  'Dancing',
  'Fishing & Hunting',
  'Hockey',
  'Music & Concerts',
  'Sailing',
  'Travelling',
  'Biking',
  'Cars',
  'Diving',
  'Games',
  'Movies',
  'Nature',
  'Shopping',
  'Watching TV',
  'Reading books',
  'Cooking',
  'Fashion',
  'Hobbies & Crafts',
  'Museums & Art',
  'Party & Night Clubs',
  'Sports',
  'Meditation & Yoga',
];

// Keep "Collage" spelling to match Cap / existing profile data values.
export const EDUCATION_OPTIONS = ['High School', 'Collage', "Bachelor's Degree", "Master's Degree", 'PhD', 'Doctorate'];
export const LANGUAGE_OPTIONS = [
  'English',
  'Spanish',
  'French',
  'German',
  'Italian',
  'Portuguese',
  'Chinese',
  'Japanese',
  'Russian',
  'Arabic',
];
export const RELATIONSHIP_OPTIONS = ['Single', 'Divorced', 'Widowed', 'Separated'];
export const KIDS_OPTIONS = ['No kids', 'Have kids'];
export const YES_NO_SOMETIMES = ['Yes', 'No', 'Sometimes'];
export const BODY_TYPE_OPTIONS = ['Slim', 'Athletic', 'Average', 'Curvy', 'Plus Size'];
export const EYES_OPTIONS = ['Brown', 'Blue', 'Green', 'Hazel', 'Gray', 'Other'];
export const HAIR_OPTIONS = ['Black', 'Brown', 'Blonde', 'Red', 'Gray', 'White', 'Other'];

/** 4'0" … 7'0" with cm, same strings Cap sends. */
export const HEIGHT_OPTIONS: string[] = Array.from({ length: 37 }, (_, i) => {
  const feet = Math.floor((i + 48) / 12);
  const inches = (i + 48) % 12;
  const cm = Math.round(feet * 30.48 + inches * 2.54);
  return `${feet}'${inches}" (${cm}cm)`;
});

export const AGE_OPTIONS: number[] = Array.from({ length: 50 }, (_, i) => i + 18);

export function toOptions(list: string[], anyLabel = 'Any') {
  return [{ label: anyLabel, value: '' }, ...list.map((v) => ({ label: v, value: v }))];
}
