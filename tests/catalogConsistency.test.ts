import { describe, expect, it } from 'vitest';
import {
  CHAPTER_CATALOG, getAdjacentCatalogSections, getCachedChapterById, getChapterCatalogEntry, loadChapterById,
} from '../src/data/chapterCatalog';
import { CHAPTERS, getAdjacentSections } from '../src/data/chapters';
import {
  countCurrentMistakes, PPT_ORIGINAL_QUESTION_COUNT, QUESTION_IDS_BY_CHAPTER,
  TOTAL_QUESTION_COUNT, VALID_QUESTION_ID_SET,
} from '../src/data/questionCatalog';
import { ALL_QUESTIONS, getQuestionsByChapter } from '../src/data/questions';
import { TRACER_IDS } from '../src/data/tracerCatalog';
import { CODE_TRACER_SCENES } from '../src/data/tracers';
import { getMistakeQueue } from '../src/engine/quiz';
import type { QuestionProgressRecord } from '../src/types';

describe('轻量目录与完整数据', () => {
  it('每章每节的全部目录字段与正文模块一致', () => {
    const projectedChapters = CHAPTERS.map(({ checklist, sections, ...chapter }) => ({
      ...chapter,
      sections: sections.map(({ analogy, problemContext, blocks, microExercises, ...section }) => ({
        ...section,
        microExerciseCount: microExercises.length,
      })),
    }));
    expect(CHAPTER_CATALOG).toStrictEqual(projectedChapters);

    for (const chapter of CHAPTER_CATALOG) {
      expect(getChapterCatalogEntry(chapter.id)).toBe(chapter);
      for (const section of chapter.sections) {
        const catalog = getAdjacentCatalogSections(section.id);
        const full = getAdjacentSections(section.id);
        expect(catalog.prev?.section.id).toBe(full.prev?.section.id);
        expect(catalog.next?.section.id).toBe(full.next?.section.id);
      }
    }
  });

  it('按章读取正文并缓存每次已完成的加载', async () => {
    for (const chapter of CHAPTERS) {
      const loading = loadChapterById(chapter.id);
      expect(loadChapterById(chapter.id)).toBe(loading);
      expect(await loading).toBe(chapter);
      expect(getCachedChapterById(chapter.id)).toBe(chapter);
      expect(await loadChapterById(chapter.id)).toBe(chapter);
    }
  });

  it('题号、章节分组与原题统计覆盖完整题库', () => {
    expect(VALID_QUESTION_ID_SET).toEqual(new Set(ALL_QUESTIONS.map((question) => question.id)));
    expect(Object.keys(QUESTION_IDS_BY_CHAPTER)).toEqual(CHAPTERS.map((chapter) => chapter.id));
    for (const { id } of CHAPTERS) {
      expect(QUESTION_IDS_BY_CHAPTER[id]).toEqual(getQuestionsByChapter(id).map((question) => question.id));
    }
    expect(TOTAL_QUESTION_COUNT).toBe(ALL_QUESTIONS.length);
    expect(PPT_ORIGINAL_QUESTION_COUNT).toBe(ALL_QUESTIONS.filter((item) => item.sourceTag === 'ppt-original').length);
  });

  it('导航的错题计数保留旧记录、手动成员状态与有效题号校验', () => {
    const time = '2026-12-06T00:00:00.000Z';
    const records: Record<string, QuestionProgressRecord> = {
      [ALL_QUESTIONS[0].id]: { status: 'mistake', wrongCount: 1, lastAnsweredAt: time },
      [ALL_QUESTIONS[1].id]: {
        status: 'review', wrongCount: 0, lastAnsweredAt: time, mistakeBook: { checked: false, updatedAt: time },
      },
      [ALL_QUESTIONS[2].id]: {
        status: 'mastered', wrongCount: 0, lastAnsweredAt: time, mistakeBook: { checked: true, updatedAt: time },
      },
      'retired-question': { status: 'mistake', wrongCount: 1, lastAnsweredAt: time },
    };
    expect(countCurrentMistakes(records)).toBe(getMistakeQueue(ALL_QUESTIONS, records).length);
    expect(countCurrentMistakes(records)).toBe(2);
  });

  it('追踪器索引保留全部八个场景及顺序', () => {
    expect(TRACER_IDS).toEqual(CODE_TRACER_SCENES.map((scene) => scene.id));
  });
});
