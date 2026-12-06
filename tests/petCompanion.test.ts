import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHAPTER_CATALOG } from '../src/data/chapterCatalog';
import { CHOICE_QUESTIONS, CODING_QUESTIONS } from '../src/data/questions';
import { StudyStoreProvider, useStudyStore } from '../src/store';
import type { StudyStoreContextValue } from '../src/types';
import {
  getPetCheerText, getUnlockedPetBadges, isLateNightHour, PET_MISTAKE_TEXT,
  PET_REACTION_EVENT, resolveEffectivePetBadge, type PetReactionDetail,
} from '../src/utils/petCompanion';
import * as soundModule from '../src/utils/sound';
import { resetSoundEngineForTest } from '../src/utils/sound';
import { applyTweaks, DEFAULT_TWEAKS, TWEAKS_STORAGE_KEY } from '../src/utils/tweaks';

describe('pet companion helpers', () => {
  it('unlocks chapter badges only when all sections of that chapter are completed', () => {
    const ch01Ids = CHAPTER_CATALOG.find((c) => c.id === 'ch01')!.sections.map((s) => s.id);
    const ch08Ids = CHAPTER_CATALOG.find((c) => c.id === 'ch08')!.sections.map((s) => s.id);
    const ch10Ids = CHAPTER_CATALOG.find((c) => c.id === 'ch10')!.sections.map((s) => s.id);

    expect(getUnlockedPetBadges(ch01Ids.slice(0, -1)).size).toBe(0);
    expect([...getUnlockedPetBadges(ch01Ids)]).toEqual(['pointer']);
    expect([...getUnlockedPetBadges([...ch01Ids, ...ch08Ids, ...ch10Ids])]).toEqual(['pointer', 'vptr', 'mutex']);
    expect(resolveEffectivePetBadge('vptr', getUnlockedPetBadges(ch01Ids))).toBe('none');
    expect(resolveEffectivePetBadge('pointer', getUnlockedPetBadges(ch01Ids))).toBe('pointer');
  });

  it('detects late night window 22:00-05:00 cleanly at boundaries', () => {
    expect(isLateNightHour(new Date(2026, 11, 6, 21, 59, 59))).toBe(false);
    expect(isLateNightHour(new Date(2026, 11, 6, 22, 0, 0))).toBe(true);
    expect(isLateNightHour(new Date(2026, 11, 7, 4, 59, 59))).toBe(true);
    expect(isLateNightHour(new Date(2026, 11, 7, 5, 0, 0))).toBe(false);
  });

  it('returns distinct species cheer bubbles including whale eat-free text', () => {
    expect(getPetCheerText('crab')).toBe('return 0;');
    expect(getPetCheerText('cat')).toBe('++mastery;');
    expect(getPetCheerText('dragon')).toBe('0 leaks!');
    expect(getPetCheerText('whale')).toBe('吃白饭 +1');
  });
});

describe('StudyStoreProvider companion reactions', () => {
  let root: Root | undefined;
  let store: StudyStoreContextValue;
  let reactions: PetReactionDetail[];
  let onReaction: (e: Event) => void;

  function mountStore() {
    const node = document.createElement('div');
    root = createRoot(node);
    function Probe() {
      store = useStudyStore();
      return null;
    }
    act(() => root?.render(createElement(StudyStoreProvider, null, createElement(Probe))));
  }

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    localStorage.clear();
    applyTweaks({ ...DEFAULT_TWEAKS, pet: 'whale' });
    resetSoundEngineForTest();
    reactions = [];
    onReaction = (e: Event) => reactions.push((e as CustomEvent<PetReactionDetail>).detail);
    window.addEventListener(PET_REACTION_EVENT, onReaction);
  });

  afterEach(() => {
    window.removeEventListener(PET_REACTION_EVENT, onReaction);
    act(() => root?.unmount());
    root = undefined;
    localStorage.removeItem(TWEAKS_STORAGE_KEY);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('emits cheer on 3-streak, mistake conquer, and chapter badge unlock; emits nullptr? on wrong answer', () => {
    mountStore();
    const [q1, q2, q3, q4] = CHOICE_QUESTIONS;

    act(() => {
      store.recordChoiceAnswer(q1, q1.answerIndex);
      store.recordChoiceAnswer(q2, q2.answerIndex);
    });
    expect(reactions).toEqual([]);

    act(() => {
      store.recordChoiceAnswer(q3, q3.answerIndex);
    });
    expect(reactions).toEqual([{ mood: 'cheer', text: '吃白饭 +1' }]);

    const wrongIdx = (q4.answerIndex + 1) % 4;
    act(() => {
      store.recordChoiceAnswer(q4, wrongIdx);
    });
    expect(reactions.at(-1)).toEqual({ mood: 'mistake', text: PET_MISTAKE_TEXT });

    act(() => {
      store.recordChoiceAnswer(q4, q4.answerIndex);
    });
    expect(reactions.at(-1)).toEqual({ mood: 'cheer', text: '吃白饭 +1' });

    const coding = CODING_QUESTIONS[0];
    act(() => {
      store.recordCodingEvaluation(coding, [], 'mistake');
    });
    expect(reactions.at(-1)).toEqual({ mood: 'mistake', text: PET_MISTAKE_TEXT });

    act(() => {
      store.setMistakeBook(coding.id, true);
      store.setMistakeBook(coding.id, false);
    });
    expect(reactions.at(-1)).toEqual({ mood: 'cheer', text: '吃白饭 +1' });

    const countBeforeSilent = reactions.length;
    act(() => {
      store.recordChoiceAnswer(q1, wrongIdx, { silent: true });
      store.setMistakeBook(q1.id, true, { silent: true });
    });
    expect(reactions).toHaveLength(countBeforeSilent);

    const ch01Sections = CHAPTER_CATALOG.find((c) => c.id === 'ch01')!.sections.map((s) => s.id);
    for (const secId of ch01Sections) {
      act(() => store.markSectionComplete(secId));
    }
    expect(reactions.at(-1)).toEqual({ mood: 'cheer', text: '解锁 *p 徽章!' });
  });

  it('retains mistake-conquer cheer across wrong -> reset -> correct outside mistake book and ignores unchanged coding rubric saves', () => {
    mountStore();
    const [qChoice] = CHOICE_QUESTIONS;
    const coding = CODING_QUESTIONS[0];
    const wrongIdx = (qChoice.answerIndex + 1) % 4;

    // 1. Choice question outside mistake book: wrong -> resetQuestionAttempt -> correct => cheer
    act(() => {
      store.recordChoiceAnswer(qChoice, wrongIdx);
    });
    expect(reactions.at(-1)).toEqual({ mood: 'mistake', text: PET_MISTAKE_TEXT });

    act(() => {
      store.resetQuestionAttempt(qChoice.id);
    });
    act(() => {
      store.recordChoiceAnswer(qChoice, qChoice.answerIndex);
    });
    expect(reactions.at(-1)).toEqual({ mood: 'cheer', text: '吃白饭 +1' });

    // 2. Coding question outside mistake book: mistake -> resetQuestionAttempt -> mastered => cheer
    act(() => {
      store.recordCodingEvaluation(coding, [], 'mistake');
    });
    expect(reactions.at(-1)).toEqual({ mood: 'mistake', text: PET_MISTAKE_TEXT });

    act(() => {
      store.resetQuestionAttempt(coding.id);
    });
    act(() => {
      store.recordCodingEvaluation(
        coding,
        coding.rubric.map((r) => r.id),
        'mastered',
      );
    });
    expect(reactions.at(-1)).toEqual({ mood: 'cheer', text: '吃白饭 +1' });

    // 3. Saving an unchanged mastered coding rubric 3 times emits 0 cheers (never farms streak)
    const countAfterConquer = reactions.length;
    const allRubricIds = coding.rubric.map((r) => r.id);
    act(() => {
      store.recordCodingEvaluation(coding, allRubricIds, 'mastered');
      store.recordCodingEvaluation(coding, allRubricIds, 'mastered');
      store.recordCodingEvaluation(coding, allRubricIds, 'mastered');
    });
    expect(reactions).toHaveLength(countAfterConquer);
  });

  it('preserves pending mistake-redo cheer across simulated browser reload outside mistake book', () => {
    mountStore();
    const targetQ = CHOICE_QUESTIONS[1];
    const wrongIdx = (targetQ.answerIndex + 1) % 4;

    act(() => {
      store.recordChoiceAnswer(targetQ, wrongIdx);
    });
    expect(reactions.at(-1)).toEqual({ mood: 'mistake', text: PET_MISTAKE_TEXT });

    act(() => {
      store.resetQuestionAttempt(targetQ.id);
    });
    expect(JSON.parse(localStorage.getItem('cpp-study-web:pending-mistake-redo')!)).toContain(targetQ.id);

    // Simulate page reload by unmounting and remounting StudyStoreProvider from scratch.
    act(() => root?.unmount());
    root = undefined;
    mountStore();

    act(() => {
      store.recordChoiceAnswer(targetQ, targetQ.answerIndex);
    });
    expect(reactions.at(-1)).toEqual({ mood: 'cheer', text: '吃白饭 +1' });
    expect(localStorage.getItem('cpp-study-web:pending-mistake-redo')).toBeNull();
  });

  it('steps correct answer cues through three ascending tiers, holds Tier 3 on continued streak, and resets on error', () => {
    const playSpy = vi.spyOn(soundModule, 'playSound');
    mountStore();
    const qs = CHOICE_QUESTIONS.slice(0, 7);

    act(() => store.recordChoiceAnswer(qs[0], qs[0].answerIndex));
    act(() => store.recordChoiceAnswer(qs[1], qs[1].answerIndex));
    act(() => store.recordChoiceAnswer(qs[2], qs[2].answerIndex));
    act(() => store.recordChoiceAnswer(qs[3], qs[3].answerIndex));
    act(() => store.recordChoiceAnswer(qs[4], qs[4].answerIndex));
    act(() => store.recordChoiceAnswer(qs[5], (qs[5].answerIndex + 1) % 4));
    act(() => store.recordChoiceAnswer(qs[6], qs[6].answerIndex));

    expect(playSpy.mock.calls).toEqual([
      ['correct', { stepIndex: 0 }],
      ['correct', { stepIndex: 1 }],
      ['streak'],
      ['streak'],
      ['streak'],
      ['error'],
      ['correct', { stepIndex: 0 }],
    ]);
  });
});
