import type { Chapter, Section } from '../../types';
import { ch01 } from './ch01';
import { ch02 } from './ch02';
import { ch03 } from './ch03';
import { ch04 } from './ch04';
import { ch05 } from './ch05';
import { ch06 } from './ch06';
import { ch07 } from './ch07';
import { ch08 } from './ch08';
import { ch09 } from './ch09';
import { ch10 } from './ch10';
import { ch11 } from './ch11';
import { ch12 } from './ch12';

export const CHAPTERS: Chapter[] = [
  ch01,
  ch02,
  ch03,
  ch04,
  ch05,
  ch06,
  ch07,
  ch08,
  ch09,
  ch10,
  ch11,
  ch12,
];

export function getChapterById(id: string): Chapter | undefined {
  return CHAPTERS.find((c) => c.id === id);
}

export function getSectionById(
  sectionId: string
): { chapter: Chapter; section: Section } | undefined {
  for (const chapter of CHAPTERS) {
    const section = chapter.sections.find((s) => s.id === sectionId);
    if (section) {
      return { chapter, section };
    }
  }
  return undefined;
}

export function getAdjacentSections(sectionId: string): {
  prev?: { chapter: Chapter; section: Section };
  next?: { chapter: Chapter; section: Section };
} {
  const flat: { chapter: Chapter; section: Section }[] = [];
  for (const chapter of CHAPTERS) {
    for (const section of chapter.sections) {
      flat.push({ chapter, section });
    }
  }
  const idx = flat.findIndex((item) => item.section.id === sectionId);
  if (idx === -1) {
    return {};
  }
  return {
    prev: idx > 0 ? flat[idx - 1] : undefined,
    next: idx < flat.length - 1 ? flat[idx + 1] : undefined,
  };
}

export {
  ch01,
  ch02,
  ch03,
  ch04,
  ch05,
  ch06,
  ch07,
  ch08,
  ch09,
  ch10,
  ch11,
  ch12,
};
