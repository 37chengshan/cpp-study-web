import { CHAPTER_CATALOG } from '../data/chapterCatalog';
import type { ActivePetKind } from '../pets/sprites';
import type { ChapterId } from '../types';
import type { PetBadgeId } from './tweaks';

export const PET_REACTION_EVENT = 'cpp-pet-reaction';
export const NIGHT_GREET_STORAGE_KEY = 'cpp-study-web:night-greeted';
export const PET_MISTAKE_TEXT = 'nullptr?';
export const PET_NIGHT_TEXT = 'sleep(8h); // 明天再战';

export type PetReactionMood = 'cheer' | 'mistake' | 'night';

export interface PetReactionDetail {
  mood: PetReactionMood;
  text: string;
  durationMs?: number;
}

export interface PetBadgeMeta {
  id: Exclude<PetBadgeId, 'none'>;
  chapterId: ChapterId;
  label: string;
  shortLabel: string;
  unlockHint: string;
}

export const PET_BADGE_META: readonly PetBadgeMeta[] = [
  {
    id: 'pointer',
    chapterId: 'ch01',
    label: '指针 *p',
    shortLabel: '*p',
    unlockHint: '学完第 1 章全部小节解锁',
  },
  {
    id: 'vptr',
    chapterId: 'ch08',
    label: '多态 vptr 皇冠',
    shortLabel: 'vptr',
    unlockHint: '学完第 8 章全部小节解锁',
  },
  {
    id: 'mutex',
    chapterId: 'ch10',
    label: '并发 mutex 锁',
    shortLabel: 'mutex',
    unlockHint: '学完第 10 章全部小节解锁',
  },
];

const CHAPTER_SECTION_IDS = new Map<ChapterId, string[]>(
  CHAPTER_CATALOG.map((chapter) => [
    chapter.id,
    chapter.sections.map((section) => section.id),
  ]),
);

export function getUnlockedPetBadges(
  completedSectionIds: readonly string[],
): Set<Exclude<PetBadgeId, 'none'>> {
  const done = new Set(completedSectionIds);
  const unlocked = new Set<Exclude<PetBadgeId, 'none'>>();
  for (const badge of PET_BADGE_META) {
    const sections = CHAPTER_SECTION_IDS.get(badge.chapterId) ?? [];
    if (sections.length > 0 && sections.every((id) => done.has(id))) {
      unlocked.add(badge.id);
    }
  }
  return unlocked;
}

export function resolveEffectivePetBadge(
  selected: PetBadgeId,
  unlocked: ReadonlySet<Exclude<PetBadgeId, 'none'>>,
): PetBadgeId {
  if (selected === 'none') return 'none';
  return unlocked.has(selected) ? selected : 'none';
}

export function isLateNightHour(date: Date = new Date()): boolean {
  const hour = date.getHours();
  return hour >= 22 || hour < 5;
}

const PET_CHEER_TEXTS: Record<ActivePetKind, string> = {
  crab: 'return 0;',
  cat: '++mastery;',
  dragon: '0 leaks!',
  whale: '吃白饭 +1',
};

export function getPetCheerText(kind: ActivePetKind): string {
  return PET_CHEER_TEXTS[kind];
}

export function emitPetReaction(detail: PetReactionDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<PetReactionDetail>(PET_REACTION_EVENT, { detail }));
}
