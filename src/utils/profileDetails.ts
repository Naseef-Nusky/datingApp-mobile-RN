import type { Profile, ProfileLifestyle, ProfilePreferences } from '../types';

/** Parse lifestyle whether API sends object, JSON string, or snake_case keys. */
export function normalizeLifestyle(raw: any): ProfileLifestyle {
  let ls = raw;
  if (typeof ls === 'string') {
    try {
      ls = JSON.parse(ls);
    } catch {
      ls = {};
    }
  }
  if (!ls || typeof ls !== 'object' || Array.isArray(ls)) return {};

  const languages = ls.languages || ls.language || [];
  return {
    zodiac: ls.zodiac || ls.zodiacSign || ls.zodiac_sign || undefined,
    work: ls.work || ls.occupation || ls.job || undefined,
    education: ls.education || undefined,
    languages: Array.isArray(languages) ? languages : languages ? [String(languages)] : [],
    relationship: ls.relationship || ls.relationshipStatus || ls.relationship_status || undefined,
    haveKids:
      ls.haveKids ??
      ls.have_kids ??
      (typeof ls.kids === 'boolean' ? ls.kids : undefined),
    smoke: ls.smoke || ls.smoking || undefined,
    drink: ls.drink || ls.drinking || undefined,
    height: ls.height || undefined,
    bodyType: ls.bodyType || ls.body_type || undefined,
    eyes: ls.eyes || ls.eyeColor || ls.eye_color || undefined,
    hair: ls.hair || ls.hairColor || ls.hair_color || undefined,
  };
}

/** AI companions often store seeking instead of lookingFor. */
export function normalizePreferences(raw: any): ProfilePreferences {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {};
  const lookingFor = p.lookingFor || p.seeking || p.looking_for;
  const ageRange = p.ageRange || p.age_range || {};
  return {
    lookingFor,
    ageRange: {
      min: ageRange.min ?? ageRange.from ?? undefined,
      max: ageRange.max ?? ageRange.to ?? undefined,
    },
    description: p.description || p.aboutLookingFor || undefined,
  };
}

export function normalizeProfile(profile: any): Profile | null {
  if (!profile) return null;
  const lifestyle = normalizeLifestyle(profile.lifestyle);
  const preferences = normalizePreferences(profile.preferences);
  const location =
    profile.location && typeof profile.location === 'object'
      ? profile.location
      : typeof profile.location === 'string'
        ? { city: profile.location }
        : {};

  // AI persona public fields (when API includes them)
  const aiPersona = profile.aiPersona || profile.persona || null;
  if (aiPersona && !lifestyle.work && aiPersona.humourStyle) {
    // Keep lifestyle pure; UI reads aiPersona separately
  }

  return {
    ...profile,
    location,
    lifestyle,
    preferences,
    interests: Array.isArray(profile.interests) ? profile.interests : [],
    aiPersona: aiPersona
      ? {
          displayLabel: aiPersona.displayLabel,
          characterBrief: aiPersona.characterBrief,
          humourStyle: aiPersona.humourStyle,
          messageLength: aiPersona.messageLength,
          emojiUse: aiPersona.emojiUse,
        }
      : null,
  };
}

export function lifestyleHasAny(ls?: ProfileLifestyle | null) {
  if (!ls) return false;
  return Boolean(
    ls.zodiac ||
      ls.work ||
      ls.education ||
      (ls.languages && ls.languages.length) ||
      ls.relationship ||
      ls.haveKids !== undefined ||
      ls.smoke ||
      ls.drink ||
      ls.height ||
      ls.bodyType ||
      ls.eyes ||
      ls.hair
  );
}
