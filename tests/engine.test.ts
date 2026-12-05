import { describe, expect, it } from 'vitest';
import { CHOICE_QUESTIONS, CODING_QUESTIONS, MOCK_PAPERS } from '../src/data/questions';
import {
  FIXED_EXAM_DATE, FIXED_EXAM_TARGET_ISO, filterQuestions, getChapterProgress, getDaysUntilExam,
  getExamCountdown, getMistakeQueue, gradeChoiceQuestion,
  mergeProgressStates, parseProgressBackup, scoreCodingRubric, searchAllContent,
  serializeProgressBackup, validateQuestionBank,
} from '../src/engine';
import type { Chapter } from '../src/types';
import { attempt, EARLIER, LATER, progress, record } from './fixtures';

const [first, second, third, fourth, fifth, sixth, nextChapter] = CHOICE_QUESTIONS;

const chapter: Chapter = {
  id: 'ch01', order: 1, title: '指针与引用', subtitle: '地址与间接访问', pptSources: ['2.2'],
  mode: 'core', examWeight: 5, estimatedMinutes: 45, coreQuestionTypes: ['指针追踪'], thesis: '地址决定访问路径。',
  sections: [{
    id: 's1', chapterId: 'ch01', order: 1, title: '只读访问', mode: 'core', estimatedMinutes: 15,
    analogy: '查看记录但不能改值。', labId: 'pointer-memory', microExercises: [],
    blocks: [{ type: 'code', language: 'cpp', code: 'int* const fixed = &a;' }],
  }, {
    id: 's2', chapterId: 'ch01', order: 2, title: '指针运算', mode: 'core', estimatedMinutes: 12,
    analogy: '从当前位置移动。', blocks: [], microExercises: [],
  }],
  checklist: [{ id: 'a1', statement: '能读写 const 声明', examTip: '先定位 *' }],
};

describe('题目与学习进度', () => {
  it('组合章节、题型、来源、星级、状态及多个搜索词', () => {
    expect(filterQuestions(CHOICE_QUESTIONS, {
      chapterId: 'ch01', type: 'choice', sourceTag: 'ppt-original',
      status: 'mastered', minStars: 5, search: ' ＰＰＴ 2.2 **P2 ',
    }, { [first.id]: record({ status: 'mastered' }) })).toEqual([first]);
    expect(filterQuestions([first, sixth, nextChapter], {
      chapterId: 'ch01', sourceTag: 'exam-variant', status: 'unseen',
    }, {})).toEqual([sixth]);
  });

  it('可按代码、题号和知识点过滤，空过滤保留题目', () => {
    const coding = CODING_QUESTIONS[1];
    expect(filterQuestions([coding, first], { search: 'template <typename T>' }, {})).toEqual([coding]);
    expect(filterQuestions([first, second], { search: second.id }, {})).toEqual([second]);
    expect(filterQuestions([coding, first], {
      chapterId: 'all', type: 'all', status: 'all', sourceTag: 'all', search: ' ',
    }, {})).toEqual([coding, first]);
  });

  it('选择题答对为已掌握，答错或索引越界为错题', () => {
    expect(gradeChoiceQuestion(first, first.answerIndex)).toEqual({ correct: true, recommendedStatus: 'mastered' });
    expect(gradeChoiceQuestion(first, 8)).toEqual({ correct: false, recommendedStatus: 'mistake' });
    expect(gradeChoiceQuestion(first, 0).correct).toBe(false);
  });

  it('采分不重复计入勾选，正确处理 85%、50% 和零分边界', () => {
    const coding = {
      ...CODING_QUESTIONS[0], rubric: [
        { id: 'a', text: '步骤 A', points: 50 }, { id: 'b', text: '步骤 B', points: 35 },
        { id: 'c', text: '步骤 C', points: 15 },
      ],
    };
    expect(scoreCodingRubric(coding, ['a', 'b', 'b', 'unknown'])).toEqual({
      earnedPoints: 85, totalPoints: 100, ratio: 0.85, recommendedStatus: 'mastered',
    });
    expect(scoreCodingRubric(coding, ['a']).recommendedStatus).toBe('review');
    expect(scoreCodingRubric(coding, ['b']).recommendedStatus).toBe('mistake');
    expect(scoreCodingRubric({ ...coding, rubric: [] }, [])).toEqual({
      earnedPoints: 0, totalPoints: 0, ratio: 0, recommendedStatus: 'mistake',
    });
  });

  it('错题队列依次比较状态、错次、星级和题号', () => {
    const questions = [sixth, second, first, fourth, third, fifth];
    const records = {
      [first.id]: record({ status: 'mistake', wrongCount: 3 }),
      [second.id]: record({ status: 'mistake', wrongCount: 3 }),
      [third.id]: record({ status: 'mistake', wrongCount: 3 }),
      [fourth.id]: record({ status: 'mistake', wrongCount: 4 }),
      [fifth.id]: record({ status: 'mastered', wrongCount: 10 }),
      [sixth.id]: record({ status: 'review', wrongCount: 12 }),
    };
    expect(getMistakeQueue(questions, records)).toEqual([fourth, first, third, second, sixth]);
  });

  it('跨端保留手动移出，不让较新的作答或旧版错题状态重新加入', () => {
    const local = progress({ questionRecords: {
      [first.id]: record({ status: 'mistake', lastAnsweredAt: EARLIER, mistakeBook: { checked: false, updatedAt: LATER } }),
    } });
    const remote = progress({ questionRecords: {
      [first.id]: record({ status: 'mistake', lastAnsweredAt: LATER, lastSelectedOption: 1, mistakeBook: { checked: true, updatedAt: EARLIER } }),
      [second.id]: record({ status: 'review', lastAnsweredAt: EARLIER }),
    } });
    const merged = mergeProgressStates(local, remote);
    expect(merged.questionRecords[first.id]).toMatchObject({ lastSelectedOption: 1, mistakeBook: { checked: false } });
    expect(getMistakeQueue([first, second], merged.questionRecords)).toEqual([second]);
    expect(filterQuestions([first, second], { status: 'mistake' }, merged.questionRecords)).toEqual([second]);
  });

  it('完成度按本章小节、自检项和已掌握题数计算', () => {
    const state = progress({
      completedSectionIds: ['s1', 's1', 'other'], checklistDoneIds: ['a1'],
      questionRecords: { [first.id]: record({ status: 'mastered' }), [nextChapter.id]: record({ status: 'mastered' }) },
    });
    expect(getChapterProgress(chapter, state, [first, second, nextChapter])).toEqual({
      completedSections: 1, totalSections: 2, completedChecklist: 1, totalChecklist: 1,
      masteredQuestions: 1, totalQuestions: 2, percent: 60,
    });
    expect(getChapterProgress({ ...chapter, sections: [], checklist: [] }, state, []).percent).toBe(0);
  });

  it('考试倒计时按本地日历，不按当天剩余小时取整', () => {
    expect(getDaysUntilExam('2026-03-09', new Date(2026, 2, 7, 23, 59))).toBe(2);
    expect(getDaysUntilExam('2026-02-28', new Date(2026, 2, 1))).toBe(0);
    expect(getDaysUntilExam('2026-02-29', new Date(2026, 1, 27))).toBe(0);
    expect(getDaysUntilExam('2028-02-29', new Date(2028, 1, 28))).toBe(1);
    expect(getDaysUntilExam('日期无效', new Date())).toBe(0);
  });
});

describe('全局搜索与题库校验', () => {
  it('按题号、PPT 编号、小节代码与实验室描述检索', () => {
    expect(searchAllContent(first.id.toUpperCase(), [chapter], [first, second])[0]).toMatchObject({
      kind: 'question', id: first.id, path: '/quiz?question=' + first.id,
    });
    expect(searchAllContent('PPT2.2', [chapter], [first]).map(({ kind }) => kind))
      .toEqual(expect.arrayContaining(['chapter', 'section', 'question']));
    expect(searchAllContent('fixed = &a', [chapter], [])[0]).toMatchObject({ kind: 'section', id: 's1' });
    expect(searchAllContent('指针 地址', [chapter], [], [{
      id: 'pointer-memory', title: '指针实验室', guideLine: '查看地址', chapterId: 'ch01',
    }])).toContainEqual(expect.objectContaining({ kind: 'lab', path: '/labs?lab=pointer-memory' }));
    expect(searchAllContent('  ', [chapter], [first])).toEqual([]);
  });

  it('报告重复 ID、坏索引、无效采分和模拟卷悬空引用', () => {
    const invalid = [
      { ...first, stem: 'a &lt; b' },
      { ...first, chapterId: 'ch99', answerIndex: 4 } as unknown as typeof first,
      { ...CODING_QUESTIONS[0], rubric: [{ id: 'x', text: 'x', points: 0 }] },
    ];
    expect(validateQuestionBank(invalid, [MOCK_PAPERS[0]])).toEqual(expect.arrayContaining([
      expect.stringContaining('重复'), expect.stringContaining('章节无效'), expect.stringContaining('HTML 转义'),
      expect.stringContaining('索引无效'), expect.stringContaining('采分点无效'), expect.stringContaining('引用无效'),
      expect.stringContaining('总分无效'),
    ]));
  });
});

describe('进度备份与同步合并', () => {
  it('往返备份时保留状态和草稿，并只导出共享进度字段', () => {
    const state = progress({
      theme: 'dark', completedDays: [1, 3], mockExamHistory: [attempt()],
      questionRecords: { [first.id]: record({ lastDraft: 'int* p = &a;', checkedRubricIds: ['step-1'] }) },
    });
    const raw = serializeProgressBackup({ ...state, syncPassphrase: 'test passphrase' } as typeof state);
    expect(JSON.parse(raw)).toMatchObject({ schema: 'cpp-study-web-backup', version: 1, exportedAt: expect.any(String) });
    expect(raw).not.toContain('test passphrase');
    expect(parseProgressBackup(raw)).toEqual(state);
  });

  const envelope = { schema: 'cpp-study-web-backup', version: 1, exportedAt: EARLIER };

  it('补齐旧备份缺省顶层数据，保留已有字段', () => {
    const state = parseProgressBackup(JSON.stringify({ ...envelope, state: { completedDays: [2], closedBookMode: true } }));
    expect(state).toMatchObject({ version: 1, theme: 'light', examDate: FIXED_EXAM_DATE,
      completedDays: [2], closedBookMode: true, completedSectionIds: [], questionRecords: {}, mockExamHistory: [] });
  });

  it.each([
    '{', 'null', '[]', '{}', JSON.stringify(envelope),
    JSON.stringify({ ...envelope, schema: 'foreign', state: {} }),
    JSON.stringify({ ...envelope, version: 2, state: {} }),
    JSON.stringify({ ...envelope, exportedAt: 'not-a-date', state: {} }),
    JSON.stringify({ ...envelope, state: { version: 2 } }),
    JSON.stringify({ ...envelope, state: { theme: 'sepia' } }),
    JSON.stringify({ ...envelope, state: { examDate: '2026-11-31' } }),
    JSON.stringify({ ...envelope, state: { completedDays: [0, 2] } }),
    JSON.stringify({ ...envelope, state: { questionRecords: { q: { status: 'review' } } } }),
    JSON.stringify({ ...envelope, state: { questionRecords: { q: record({ lastSelectedOption: 4 }) } } }),
    JSON.stringify({ ...envelope, state: { mockExamHistory: [attempt({ elapsedSeconds: -1 })] } }),
  ])('拒绝非法备份 %s', (raw) => expect(() => parseProgressBackup(raw)).toThrow());

  it('合并集合、逐题时间、错次、历史和全局设置', () => {
    const local = progress({
      completedSectionIds: ['a'], checklistDoneIds: ['x'], completedExerciseIds: ['local'], completedDays: [3, 1],
      lastVisitedPath: '/study/ch01', questionRecords: {
        q1: record({ status: 'mistake', wrongCount: 4, lastDraft: 'local' }),
        q2: record({ status: 'mastered', lastAnsweredAt: LATER }),
      },
      mockExamHistory: [attempt(), attempt({ id: 'local-attempt' })],
    });
    const remote = progress({
      updatedAt: LATER, examDate: '2026-12-24', theme: 'dark', closedBookMode: true,
      lastVisitedPath: '/study/ch02', completedSectionIds: ['a', 'b'], checklistDoneIds: ['x', 'y'],
      completedExerciseIds: ['remote'], completedDays: [2, 3],
      questionRecords: {
        q1: record({ status: 'review', lastAnsweredAt: LATER, lastDraft: 'remote', checkedRubricIds: ['r1'] }),
        q2: record({ status: 'mistake', wrongCount: 3 }),
        q3: record(),
      },
      mockExamHistory: [attempt({ submittedAt: LATER, totalEarned: 90 }), attempt({ id: 'remote-attempt' })],
    });
    const merged = mergeProgressStates(local, remote);
    expect(merged).toMatchObject({
      updatedAt: LATER, examDate: '2026-12-24', theme: 'dark', closedBookMode: true, lastVisitedPath: '/study/ch02',
      completedSectionIds: ['a', 'b'], checklistDoneIds: ['x', 'y'], completedExerciseIds: ['local', 'remote'],
      completedDays: [1, 2, 3],
    });
    expect(merged.questionRecords).toEqual({
      q1: { ...remote.questionRecords.q1, wrongCount: 4 },
      q2: { ...local.questionRecords.q2, wrongCount: 3 },
      q3: remote.questionRecords.q3,
    });
    expect(merged.mockExamHistory.map(({ id }) => id)).toEqual(['attempt-a', 'local-attempt', 'remote-attempt']);
    expect(merged.mockExamHistory[0].totalEarned).toBe(90);
    expect(local.questionRecords.q1.lastDraft).toBe('local');
  });

  it('按实际时间比较时区，等时保留本机设置，安全合并特殊题号', () => {
    const state = progress({ theme: 'dark', questionRecords: Object.fromEntries([['__proto__', record()]]) });
    const remote = progress({ updatedAt: '2026-11-01T09:00:00.000+01:00', theme: 'light' });
    const result = mergeProgressStates(state, remote);
    expect(result.theme).toBe('dark');
    expect(Object.hasOwn(result.questionRecords, '__proto__')).toBe(true);
    expect(result.questionRecords.__proto__).toEqual(record());
  });

  it('通过 toggleLog 时间戳收敛跨端取消打卡与重勾状态', () => {
    const remote = progress({
      completedDays: [1, 2],
      completedSectionIds: ['ch01-1'],
      toggleLog: {
        'day:2': { checked: true, updatedAt: EARLIER },
        'section:ch01-1': { checked: true, updatedAt: EARLIER },
      },
    });
    const local = progress({
      updatedAt: LATER,
      completedDays: [1],
      completedSectionIds: [],
      toggleLog: {
        'day:2': { checked: false, updatedAt: LATER },
        'section:ch01-1': { checked: false, updatedAt: LATER },
      },
    });
    const merged = mergeProgressStates(local, remote);
    expect(merged.completedDays).toEqual([1]);
    expect(merged.completedSectionIds).toEqual([]);
    const restored = parseProgressBackup(serializeProgressBackup(merged));
    expect(restored.completedDays).toEqual([1]);
    expect(restored.toggleLog?.['day:2']?.checked).toBe(false);
  });

  it('跨端离线错次独立累加且幂等、同毫秒冲突交换律一致、旧版错题合并保留', () => {
    const devA = progress({
      updatedAt: EARLIER,
      toggleLog: { 'section:s1': { checked: true, updatedAt: EARLIER } },
      questionRecords: {
        q1: record({ status: 'mistake', wrongCount: 1, wrongEventIds: ['e-a'], mistakeBook: { checked: true, updatedAt: EARLIER }, lastAnsweredAt: EARLIER }),
        qLegacy: record({ status: 'mistake', wrongCount: 2, lastAnsweredAt: EARLIER }),
      },
    });
    const devB = progress({
      updatedAt: EARLIER,
      toggleLog: { 'section:s1': { checked: false, updatedAt: EARLIER } },
      questionRecords: {
        q1: record({ status: 'mistake', wrongCount: 1, wrongEventIds: ['e-b'], mistakeBook: { checked: false, updatedAt: EARLIER }, lastAnsweredAt: EARLIER }),
        qLegacy: record({ status: 'mastered', wrongCount: 0, mistakeBook: { checked: false, updatedAt: '1970-01-01T00:00:00.000Z' }, lastAnsweredAt: LATER }),
      },
    });
    const ab = mergeProgressStates(devA, devB);
    const ba = mergeProgressStates(devB, devA);
    expect(ab.questionRecords.q1.wrongCount).toBe(2);
    expect(ab.questionRecords.q1.wrongEventIds).toEqual(['e-a', 'e-b']);
    expect(ab.questionRecords.q1.mistakeBook).toEqual(ba.questionRecords.q1.mistakeBook);
    expect(ab.toggleLog?.['section:s1']).toEqual(ba.toggleLog?.['section:s1']);
    expect(ab.questionRecords.qLegacy.mistakeBook?.checked).toBe(true);
    expect(ba.questionRecords.qLegacy.mistakeBook?.checked).toBe(true);
    expect(mergeProgressStates(ab, devA).questionRecords.q1.wrongCount).toBe(2);

    const explicitlyRemoved = progress({
      questionRecords: {
        qLegacy: record({ status: 'mastered', wrongCount: 0, mistakeBook: { checked: false, updatedAt: LATER }, lastAnsweredAt: LATER }),
      },
    });
    expect(mergeProgressStates(devA, explicitlyRemoved).questionRecords.qLegacy.mistakeBook?.checked).toBe(false);
  });
});


describe('fixed Beijing exam countdown', () => {
  it('represents the same instant in Beijing, UTC and California', () => {
    expect(FIXED_EXAM_TARGET_ISO).toBe('2026-12-22T19:00:00+08:00');
    expect(Date.parse(FIXED_EXAM_TARGET_ISO)).toBe(Date.parse('2026-12-22T11:00:00Z'));
    const fromCalifornia = getExamCountdown(new Date('2026-12-21T01:57:56-08:00'));
    expect(fromCalifornia).toMatchObject({days: 1, hours: 1, minutes: 2, seconds: 4, totalMs: 90_124_000, expired: false});
    expect(fromCalifornia).toEqual(getExamCountdown(new Date('2026-12-21T17:57:56+08:00')));
  });

  it('counts the final second and clamps the exact instant and later times', () => {
    expect(getExamCountdown(new Date('2026-12-22T10:59:59Z'))).toMatchObject({seconds: 1, totalMs: 1000, expired: false});
    expect(getExamCountdown(new Date('2026-12-22T10:59:59.999Z'))).toMatchObject({seconds: 1, totalMs: 1, expired: false});
    for (const now of ['2026-12-22T11:00:00Z', '2026-12-23T11:00:00Z']) {
      expect(getExamCountdown(new Date(now))).toMatchObject({days: 0, hours: 0, minutes: 0, seconds: 0, totalMs: 0, expired: true});
    }
  });
});
