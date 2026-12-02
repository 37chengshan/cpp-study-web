import type { ChapterId, MockExamPaper, QuizQuestion } from '../../types';
import { CHOICE_QUESTIONS } from './choice';
import { CODING_QUESTIONS } from './coding';

export { CHOICE_QUESTIONS, CODING_QUESTIONS };

export const ALL_QUESTIONS: QuizQuestion[] = [...CHOICE_QUESTIONS, ...CODING_QUESTIONS];

export const MOCK_PAPERS: MockExamPaper[] = [
  {
    id: 'mock-1', title: '全真模拟卷一', subtitle: '从指针和链表到拷贝、巡检与文件流',
    durationMinutes: 120, totalPoints: 100, choicePointsEach: 2,
    choiceIds: [
      'ch01-q02', 'ch01-q05', 'ch02-q01', 'ch02-q03', 'ch03-q01', 'ch04-q02', 'ch04-q05', 'ch05-q02',
      'ch06-q03', 'ch07-q02', 'ch08-q03', 'ch09-q03', 'ch10-q01', 'ch11-q02', 'ch12-q03',
    ],
    codingIds: ['ch01-c01', 'ch02-c01', 'ch04-c01', 'ch05-c02', 'ch08-c01', 'ch09-c01'],
  },
  {
    id: 'mock-2', title: '全真模拟卷二', subtitle: '从对象封装和运算符到线程池、网络与数据库',
    durationMinutes: 120, totalPoints: 100, choicePointsEach: 2,
    choiceIds: [
      'ch01-q06', 'ch02-q06', 'ch03-q03', 'ch03-q06', 'ch04-q06', 'ch05-q04', 'ch06-q05', 'ch07-q04',
      'ch08-q06', 'ch09-q05', 'ch10-q02', 'ch10-q05', 'ch11-q04', 'ch12-q01', 'ch12-q05',
    ],
    codingIds: ['ch05-c01', 'ch06-c01', 'ch07-c02', 'ch10-c01', 'ch11-c01', 'ch12-c01'],
  },
];

const questionsById = new Map(ALL_QUESTIONS.map((question) => [question.id, question]));
const papersById = new Map(MOCK_PAPERS.map((paper) => [paper.id, paper]));

export function getQuestionById(id: string): QuizQuestion | undefined {
  return questionsById.get(id);
}

export function getQuestionsByChapter(chapterId: ChapterId): QuizQuestion[] {
  return ALL_QUESTIONS.filter((question) => question.chapterId === chapterId);
}

export function getMockPaperById(id: string): MockExamPaper | undefined {
  return papersById.get(id);
}
