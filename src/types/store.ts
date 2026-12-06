import type {
  CloudSyncStatus,
  MockExamAttempt,
  StudyProgressState,
  ThemeMode,
} from './progress';
import type {
  ChoiceQuestion,
  CodingQuestion,
  QuestionMasteryStatus,
  RubricScoreResult,
} from './quiz';

export interface StudyStoreContextValue {
  state: StudyProgressState;
  syncStatus: CloudSyncStatus;
  passphraseSet: boolean;
  setTheme(theme: ThemeMode): void;
  toggleTheme(): void;
  setClosedBookMode(enabled: boolean): void;
  toggleClosedBookMode(): void;
  setExamDate(isoDate: string): void;
  setLastVisitedPath(path: string): void;
  toggleSectionComplete(sectionId: string): void;
  markSectionComplete(sectionId: string): void;
  toggleChecklistItem(itemId: string): void;
  markExerciseComplete(exerciseId: string): void;
  toggleRoadmapDay(day: number): void;
  recordChoiceAnswer(
    question: ChoiceQuestion,
    selectedIndex: number,
    options?: { silent?: boolean }
  ): { correct: boolean; status: QuestionMasteryStatus };
  saveCodingDraft(questionId: string, draft: string): void;
  recordCodingEvaluation(
    question: CodingQuestion,
    checkedRubricIds: string[],
    overrideStatus?: Exclude<QuestionMasteryStatus, 'unseen'>,
    options?: { countAttempt?: boolean; silent?: boolean }
  ): RubricScoreResult;
  setQuestionStatus(questionId: string, status: QuestionMasteryStatus): void;
  resetQuestionAttempt(questionId: string): void;
  setMistakeBook(
    questionId: string,
    included: boolean,
    options?: { silent?: boolean }
  ): void;
  recordMockExamAttempt(
    attempt: Omit<MockExamAttempt, 'id' | 'submittedAt'>
  ): MockExamAttempt;
  exportBackupJson(): string;
  importBackupJson(raw: string): { ok: true } | { ok: false; error: string };
  resetProgress(): void;
  connectCloudSync(passphrase: string): Promise<{ ok: boolean; message: string }>;
  disconnectCloudSync(): void;
  syncNow(): Promise<{ ok: boolean; message: string }>;
}
