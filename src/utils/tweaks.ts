export type AccentId = 'vermilion' | 'indigo' | 'pine' | 'amber';
export type MotionPref = 'on' | 'off';
export type ParticleDensity = 0.7 | 1 | 1.4;
export type PetKind = 'off' | 'crab' | 'cat' | 'dragon' | 'whale';
export type SoundPref = 'off' | 'on';
export type PetBadgeId = 'none' | 'pointer' | 'vptr' | 'mutex';

export interface TweaksState {
  accent: AccentId;
  motion: MotionPref;
  density: ParticleDensity;
  pet: PetKind;
  sound: SoundPref;
  petBadge: PetBadgeId;
}

export const TWEAKS_STORAGE_KEY = 'cpp-study-web:tweaks';
export const TWEAKS_EVENT = 'cpp-tweaks-change';
export const TWEAKS_OPEN_EVENT = 'cpp-tweaks-open-change';

export const DEFAULT_TWEAKS: TweaksState = {
  accent: 'vermilion',
  motion: 'on',
  density: 1,
  pet: 'crab',
  sound: 'off',
  petBadge: 'none',
};

const VALID_ACCENTS = new Set<AccentId>(['vermilion', 'indigo', 'pine', 'amber']);
const VALID_DENSITIES = new Set<ParticleDensity>([0.7, 1, 1.4]);
const VALID_PETS = new Set<PetKind>(['off', 'crab', 'cat', 'dragon', 'whale']);
const VALID_BADGES = new Set<PetBadgeId>(['none', 'pointer', 'vptr', 'mutex']);

export function parseTweaks(raw: unknown): TweaksState {
  if (typeof raw !== 'object' || raw === null) return { ...DEFAULT_TWEAKS };
  const obj = raw as Record<string, unknown>;
  const accent = VALID_ACCENTS.has(obj.accent as AccentId) ? (obj.accent as AccentId) : DEFAULT_TWEAKS.accent;
  const motion: MotionPref = obj.motion === 'off' ? 'off' : 'on';
  const densityNum = Number(obj.density) as ParticleDensity;
  const density = VALID_DENSITIES.has(densityNum) ? densityNum : DEFAULT_TWEAKS.density;
  const pet = VALID_PETS.has(obj.pet as PetKind) ? (obj.pet as PetKind) : DEFAULT_TWEAKS.pet;
  const sound: SoundPref = obj.sound === 'on' ? 'on' : 'off';
  const petBadge = VALID_BADGES.has(obj.petBadge as PetBadgeId)
    ? (obj.petBadge as PetBadgeId)
    : DEFAULT_TWEAKS.petBadge;
  return { accent, motion, density, pet, sound, petBadge };
}

export function loadTweaks(): TweaksState {
  try {
    const raw = globalThis.localStorage?.getItem(TWEAKS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TWEAKS };
    return parseTweaks(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_TWEAKS };
  }
}

export function applyTweaks(next: TweaksState, persist = true): TweaksState {
  const clean = parseTweaks(next);
  if (persist) {
    try {
      globalThis.localStorage?.setItem(TWEAKS_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota / private mode failures.
    }
  }
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    if (clean.accent === 'vermilion') {
      root.removeAttribute('data-accent');
    } else {
      root.dataset.accent = clean.accent;
    }
    root.dataset.motion = clean.motion === 'off' ? 'reduced' : 'full';
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<TweaksState>(TWEAKS_EVENT, { detail: clean }));
  }
  return clean;
}
