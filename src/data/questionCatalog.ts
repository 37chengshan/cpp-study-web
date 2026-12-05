import { getMistakeBookStatus } from '../engine/quiz';
import type { ChapterId, QuestionProgressRecord } from '../types';

// Keep this index in sync with the full question bank. See tests/catalogConsistency.test.ts.
export const QUESTION_IDS_BY_CHAPTER: Record<ChapterId, readonly string[]> = {
  ch01: ['ch01-q01', 'ch01-q02', 'ch01-q03', 'ch01-q04', 'ch01-q05', 'ch01-q06', 'ch01-c01'],
  ch02: ['ch02-q01', 'ch02-q02', 'ch02-q03', 'ch02-q04', 'ch02-q05', 'ch02-q06', 'ch02-c01'],
  ch03: ['ch03-q01', 'ch03-q02', 'ch03-q03', 'ch03-q04', 'ch03-q05', 'ch03-q06', 'ch03-c01'],
  ch04: ['ch04-q01', 'ch04-q02', 'ch04-q03', 'ch04-q04', 'ch04-q05', 'ch04-q06', 'ch04-c01', 'ch04-c02'],
  ch05: ['ch05-q01', 'ch05-q02', 'ch05-q03', 'ch05-q04', 'ch05-q05', 'ch05-q06', 'ch05-c01', 'ch05-c02'],
  ch06: ['ch06-q01', 'ch06-q02', 'ch06-q03', 'ch06-q04', 'ch06-q05', 'ch06-q06', 'ch06-c01'],
  ch07: ['ch07-q01', 'ch07-q02', 'ch07-q03', 'ch07-q04', 'ch07-q05', 'ch07-q06', 'ch07-c01', 'ch07-c02'],
  ch08: ['ch08-q01', 'ch08-q02', 'ch08-q03', 'ch08-q04', 'ch08-q05', 'ch08-q06', 'ch08-q07', 'ch08-c01', 'ch08-c02'],
  ch09: ['ch09-q01', 'ch09-q02', 'ch09-q03', 'ch09-q04', 'ch09-q05', 'ch09-q06', 'ch09-c01'],
  ch10: ['ch10-q01', 'ch10-q02', 'ch10-q03', 'ch10-q04', 'ch10-q05', 'ch10-q06', 'ch10-c01'],
  ch11: ['ch11-q01', 'ch11-q02', 'ch11-q03', 'ch11-q04', 'ch11-q05', 'ch11-q06', 'ch11-c01'],
  ch12: ['ch12-q01', 'ch12-q02', 'ch12-q03', 'ch12-q04', 'ch12-q05', 'ch12-q06', 'ch12-c01'],
};

export const VALID_QUESTION_ID_SET: ReadonlySet<string> = new Set(Object.values(QUESTION_IDS_BY_CHAPTER).flat());
export const TOTAL_QUESTION_COUNT = VALID_QUESTION_ID_SET.size;
export const PPT_ORIGINAL_QUESTION_COUNT = 62;

export function countCurrentMistakes(records: Record<string, QuestionProgressRecord>) {
  let count = 0;
  for (const [id, record] of Object.entries(records)) {
    if (VALID_QUESTION_ID_SET.has(id) && getMistakeBookStatus(record)) count++;
  }
  return count;
}
