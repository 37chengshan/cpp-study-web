import type { MockExamAttempt, QuestionProgressRecord, StudyProgressState } from '../src/types';
import { DEFAULT_PROGRESS_STATE } from '../src/store';

export const EARLIER = '2026-11-01T08:00:00.000Z';
export const LATER = '2026-11-02T08:00:00.000Z';

export function progress(overrides: Partial<StudyProgressState> = {}): StudyProgressState {
  return { ...DEFAULT_PROGRESS_STATE, updatedAt: EARLIER, examDate: '2026-12-22', ...overrides };
}

export function record(overrides: Partial<QuestionProgressRecord> = {}): QuestionProgressRecord {
  return { status: 'review', wrongCount: 1, lastAnsweredAt: EARLIER, ...overrides };
}

export function attempt(overrides: Partial<MockExamAttempt> = {}): MockExamAttempt {
  return {
    id: 'attempt-a', paperId: 'mock-1', submittedAt: EARLIER, elapsedSeconds: 5_400,
    choiceEarned: 26, choiceTotal: 30, codingEarned: 60, codingTotal: 70, totalEarned: 86,
    totalPoints: 100, mistakeQuestionIds: ['ch01-q02'], ...overrides,
  };
}
