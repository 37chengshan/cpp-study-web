import type { ChapterId, LabId } from './course';
import type { QuestionMasteryStatus } from './quiz';

export type ThemeMode = 'light' | 'dark';

export interface QuestionProgressRecord {
  status: QuestionMasteryStatus;
  wrongCount: number;
  wrongEventIds?: string[];
  lastSelectedOption?: number;
  lastDraft?: string;
  checkedRubricIds?: string[];
  mistakeBook?: ToggleTombstoneEntry;
  lastAnsweredAt: string;
}

export interface MockExamAttempt {
  id: string;
  paperId: string;
  submittedAt: string;
  elapsedSeconds: number;
  choiceEarned: number;
  choiceTotal: number;
  codingEarned: number;
  codingTotal: number;
  totalEarned: number;
  totalPoints: number;
  mistakeQuestionIds: string[];
}

export interface ToggleTombstoneEntry {
  checked: boolean;
  updatedAt: string;
}

export interface StudyProgressState {
  version: number;
  updatedAt: string;
  examDate: string;
  theme: ThemeMode;
  closedBookMode: boolean;
  lastVisitedPath?: string;
  completedSectionIds: string[];
  checklistDoneIds: string[];
  completedExerciseIds: string[];
  completedDays: number[];
  toggleLog?: Record<string, ToggleTombstoneEntry>;
  questionRecords: Record<string, QuestionProgressRecord>;
  mockExamHistory: MockExamAttempt[];
}

export interface RoadmapDay {
  day: number;
  phase: 'foundation' | 'oop-core' | 'engineering' | 'sprint';
  phaseLabel: string;
  title: string;
  focus: string;
  chapterIds: ChapterId[];
  sectionIds?: string[];
  recommendedLabId?: LabId;
  mockPaperId?: string;
  estimatedMinutes: number;
  tasks: string[];
}

export type CloudSyncState =
  | 'unconfigured'
  | 'disconnected'
  | 'syncing'
  | 'synced'
  | 'error';

export interface CloudSyncStatus {
  configured: boolean;
  connected: boolean;
  state: CloudSyncState;
  lastSyncedAt?: string;
  message?: string;
}

export interface ExportEnvelope {
  schema: 'cpp-study-web-backup';
  version: number;
  exportedAt: string;
  state: StudyProgressState;
}
