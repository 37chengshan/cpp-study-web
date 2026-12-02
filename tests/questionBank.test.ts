import { describe, expect, it } from 'vitest';
import {
  ALL_QUESTIONS, CHOICE_QUESTIONS, CODING_QUESTIONS, getMockPaperById, getQuestionById,
  getQuestionsByChapter, MOCK_PAPERS,
} from '../src/data/questions';
import { ROADMAP_DAYS } from '../src/data/roadmap';
import { scoreCodingRubric, validateQuestionBank } from '../src/engine';
import type { ChapterId, LabId } from '../src/types';

const chapters: ChapterId[] = ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06',
  'ch07', 'ch08', 'ch09', 'ch10', 'ch11', 'ch12'];
const labs: LabId[] = ['pointer-memory', 'deep-shallow-copy', 'linked-list-josephus', 'recursion-stack',
  'inheritance-vtable', 'concurrency-pool', 'tcp-socket'];

describe('真实题库与冲刺计划', () => {
  it('题库达到数量要求，每章均有选择题和编码实战', () => {
    expect(CHOICE_QUESTIONS.length).toBeGreaterThanOrEqual(60);
    expect(CODING_QUESTIONS.length).toBeGreaterThanOrEqual(16);
    expect(ALL_QUESTIONS).toHaveLength(CHOICE_QUESTIONS.length + CODING_QUESTIONS.length);
    expect(validateQuestionBank(ALL_QUESTIONS, MOCK_PAPERS)).toEqual([]);
    for (const chapter of chapters) {
      const questions = getQuestionsByChapter(chapter);
      const choices = questions.filter(({ type }) => type === 'choice');
      expect(choices.length).toBeGreaterThanOrEqual(4);
      expect(choices.some(({ sourceTag }) => sourceTag === 'ppt-original')).toBe(true);
      expect(choices.some(({ sourceTag }) => sourceTag === 'exam-variant')).toBe(true);
      expect(questions.some(({ type }) => type === 'coding')).toBe(true);
    }
    for (const question of ALL_QUESTIONS) {
      expect(getQuestionById(question.id)).toBe(question);
      if (question.sourceTag === 'ppt-original') expect(question.pptRef).toMatch(/^PPT .+ · S\d+/);
    }
    for (const choice of CHOICE_QUESTIONS) {
      expect(choice.optionExplanations).toHaveLength(4);
      for (const note of choice.optionExplanations ?? []) {
        expect(note.trim().length).toBeGreaterThanOrEqual(4);
      }
    }
    expect(getQuestionById('ch01-q01')?.stem).toContain('p2 = &i');
    const q1 = getQuestionById('ch01-q01');
    if (q1?.type === 'choice') {
      expect(q1.optionExplanations?.[1]).toContain('p2 = &i 同样非法');
    }
    expect(getQuestionById('ch05-q04')?.sourceTag).toBe('exam-variant');
    expect(getQuestionById('ch08-q07')?.stem).toContain('compareCourtship');
    expect(getQuestionById('not-a-question')).toBeUndefined();
  });

  it('每道编程题有递进提示、可核对标答和整数采分点', () => {
    for (const question of CODING_QUESTIONS) {
      expect(question.hints.length).toBeGreaterThanOrEqual(2);
      expect(question.hints.length).toBeLessThanOrEqual(3);
      expect(question.modelAnswer.trim()).not.toBe('');
      expect(question.pitfalls.length).toBeGreaterThan(0);
      expect(question.rubric.length).toBeGreaterThanOrEqual(3);
      expect(question.rubric.length).toBeLessThanOrEqual(6);
      expect(question.modelAnswer).toMatch(question.chapterId === 'ch12' ? /\S[ \t]+-- \S/ : /\S[ \t]+\/\/ \S/);
    }
  });

  it('两套 100 分模拟卷的题目互异、引用有效并严格按 30/70 分配置', () => {
    expect(MOCK_PAPERS.map(({ id }) => id)).toEqual(['mock-1', 'mock-2']);
    expect(getMockPaperById('mock-3')).toBeUndefined();
    const seen = new Set<string>();
    for (const paper of MOCK_PAPERS) {
      expect(getMockPaperById(paper.id)).toBe(paper);
      expect(paper.choiceIds).toHaveLength(15);
      expect(paper.choicePointsEach * paper.choiceIds.length).toBe(30);
      expect(paper.codingIds).toHaveLength(6);
      for (const id of [...paper.choiceIds, ...paper.codingIds]) {
        expect(seen.has(id)).toBe(false);
        seen.add(id);
      }
      expect(paper.choiceIds.map((id) => getQuestionById(id)?.type)).toEqual(Array(15).fill('choice'));
      const codingTotal = paper.codingIds.reduce((total, id) => {
        const question = getQuestionById(id);
        if (question?.type !== 'coding') throw new Error('非法编程题 ID ' + id);
        return total + scoreCodingRubric(question, []).totalPoints;
      }, 0);
      expect(codingTotal).toBe(70);
      expect(paper.totalPoints).toBe(100);
    }
  });

  it('路线共 20 天，首 12 天按章学习，实验室与模拟卷引用合法', () => {
    expect(ROADMAP_DAYS.map(({ day }) => day)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(ROADMAP_DAYS.slice(0, 12).map(({ chapterIds }) => chapterIds)).toEqual(chapters.map((id) => [id]));
    expect(ROADMAP_DAYS.flatMap(({ mockPaperId }) => mockPaperId ? [mockPaperId] : [])).toEqual(['mock-1', 'mock-2']);
    for (const day of ROADMAP_DAYS) {
      expect(day.chapterIds.length).toBeGreaterThan(0);
      expect(day.chapterIds.every((id) => chapters.includes(id))).toBe(true);
      if (day.recommendedLabId) expect(labs).toContain(day.recommendedLabId);
      if (day.mockPaperId) expect(getMockPaperById(day.mockPaperId)).toBeDefined();
      expect(day.tasks.length).toBeGreaterThan(0);
    }
  });

  it('没有课件 HTML 转义残留及禁用套话', () => {
    const corpus = JSON.stringify([ALL_QUESTIONS, MOCK_PAPERS, ROADMAP_DAYS]);
    expect(corpus).not.toMatch(/&(?:lt|gt|amp|quot|apos|#x?[0-9a-f]+);/i);
    const banned = ['值得注意的是', '一般来说', '通常情况下', '某种程度上',
      '从严格意义上讲', '并非绝对', '视具体情况而定'];
    for (const phrase of banned) expect(corpus).not.toContain(phrase);
  });
});
