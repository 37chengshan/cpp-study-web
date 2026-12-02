import type { ChapterId } from './course';

export type QuestionSourceTag = 'ppt-original' | 'exam-variant';

export type QuestionMasteryStatus = 'unseen' | 'mastered' | 'mistake' | 'review';

export type QuestionType = 'choice' | 'coding';

export interface ChoiceQuestion {
  id: string;
  type: 'choice';
  chapterId: ChapterId;
  title: string;
  stem: string;
  code?: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
  optionExplanations?: [string, string, string, string];
  pitfall?: string;
  sourceTag: QuestionSourceTag;
  pptRef?: string;
  stars: 1 | 2 | 3 | 4 | 5;
}

export interface RubricPoint {
  id: string;
  text: string;
  points: number;
}

export interface CodingQuestion {
  id: string;
  type: 'coding';
  chapterId: ChapterId;
  title: string;
  stem: string;
  starterCode?: string;
  hints: string[];
  modelAnswer: string;
  explanation: string;
  rubric: RubricPoint[];
  pitfalls: string[];
  sourceTag: QuestionSourceTag;
  pptRef?: string;
  stars: 1 | 2 | 3 | 4 | 5;
}

export type QuizQuestion = ChoiceQuestion | CodingQuestion;

export interface MockExamPaper {
  id: string;
  title: string;
  subtitle: string;
  durationMinutes: number;
  totalPoints: number;
  choicePointsEach: number;
  choiceIds: string[];
  codingIds: string[];
}

export interface QuestionFilter {
  chapterId?: ChapterId | 'all';
  type?: QuestionType | 'all';
  sourceTag?: QuestionSourceTag | 'all';
  status?: QuestionMasteryStatus | 'all';
  minStars?: 1 | 2 | 3 | 4 | 5;
  search?: string;
}

export interface RubricScoreResult {
  earnedPoints: number;
  totalPoints: number;
  ratio: number;
  recommendedStatus: Exclude<QuestionMasteryStatus, 'unseen'>;
}
