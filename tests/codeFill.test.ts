import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/data/chapters';
import {
  isBlankAnswerCorrect,
  normalizeCppSnippet,
} from '../src/components/study/CodeFillCard';

describe('CodeFillCard C++ 词法归一化校验', () => {
  it('忽略合法排版空格同时拒绝拆分多字符运算符或拼接标识符', () => {
    expect(isBlankAnswerCorrect('n <= 1', 'n <= 1')).toBe(true);
    expect(isBlankAnswerCorrect('  n<=1  ', 'n <= 1')).toBe(true);
    expect(isBlankAnswerCorrect('n < = 1', 'n <= 1')).toBe(false);

    expect(isBlankAnswerCorrect('s->next', 's->next')).toBe(true);
    expect(isBlankAnswerCorrect('s -> next', 's->next')).toBe(true);
    expect(isBlankAnswerCorrect('s - > next', 's->next')).toBe(false);

    expect(isBlankAnswerCorrect('std::cout', 'std::cout')).toBe(true);
    expect(isBlankAnswerCorrect('std : : cout', 'std::cout')).toBe(false);

    expect(isBlankAnswerCorrect('factorial( n - 1 )', 'factorial(n - 1)')).toBe(true);
    expect(normalizeCppSnippet('int a')).not.toBe(normalizeCppSnippet('inta'));
  });

  it('全部 12 章共 38 道微练习的参考答案均可通过词法检验', () => {
    const exercises = CHAPTERS.flatMap((ch) =>
      ch.sections.flatMap((sec) => sec.microExercises)
    );
    expect(exercises.length).toBeGreaterThanOrEqual(38);
    for (const ex of exercises) {
      for (const blank of ex.blanks) {
        expect(
          isBlankAnswerCorrect(blank.answer, blank.answer, blank.acceptableAnswers)
        ).toBe(true);
      }
    }
  });
});
