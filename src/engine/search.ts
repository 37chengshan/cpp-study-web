import { formatSectionHeading } from './format';
import type { Chapter, ContentBlock, LabId, QuizQuestion, SearchHit } from '../types';
import { getNormalizedQuestionFields, normalizeSearchText, searchTerms } from './quiz';

export interface SearchableLab {
  id: LabId;
  title: string;
  subtitle?: string;
  description?: string;
  examFocus?: string;
  guideLine?: string;
  chapterId?: SearchHit['chapterId'];
  pptRef?: string;
  path?: string;
}

interface IndexedSearchDoc {
  hit: SearchHit;
  idNorm: string;
  titleNorm: string;
  refNorm: string;
  fields: readonly string[];
}

const EMPTY_LABS: readonly SearchableLab[] = [];

const searchIndexCache = new WeakMap<
  readonly Chapter[],
  WeakMap<readonly QuizQuestion[], WeakMap<readonly SearchableLab[], readonly IndexedSearchDoc[]>>
>();

function blockFields(block: ContentBlock): string[] {
  switch (block.type) {
    case 'paragraph': return [block.text];
    case 'code': return [block.title ?? '', block.code, block.pptRef ?? ''];
    case 'list': return [block.title ?? '', ...block.items];
    case 'table': return [block.title ?? '', ...block.headers, ...block.rows.flat()];
    case 'trap': return [block.title, block.body, block.wrongCode ?? '', block.rightCode ?? ''];
    case 'flow': return [block.title, ...block.steps.flatMap(({ label, detail }) => [label, detail])];
  }
}

function buildSearchIndex(
  chapters: readonly Chapter[],
  questions: readonly QuizQuestion[],
  labs: readonly SearchableLab[],
): readonly IndexedSearchDoc[] {
  const docs: IndexedSearchDoc[] = [];

  function register(hit: SearchHit, extraNormalized: readonly string[], extraRaw?: readonly string[]) {
    const idNorm = normalizeSearchText(hit.id);
    const titleNorm = normalizeSearchText(hit.title);
    const refNorm = normalizeSearchText(hit.pptRef ?? '');
    const baseFields = [
      idNorm,
      titleNorm,
      normalizeSearchText(hit.subtitle),
      normalizeSearchText(hit.snippet),
      refNorm,
    ];
    const normalizedExtras = extraRaw ? extraRaw.map(normalizeSearchText) : extraNormalized;
    docs.push({
      hit,
      idNorm,
      titleNorm,
      refNorm,
      fields: [...baseFields, ...normalizedExtras].filter(Boolean),
    });
  }

  for (const chapter of chapters) {
    const chapterPath = '/study/' + chapter.id;
    const pptRef = chapter.pptSources.map((source) => /^ppt\b/i.test(source) ? source : 'PPT ' + source).join('、');
    register(
      {
        kind: 'chapter', id: chapter.id, title: chapter.title, subtitle: chapter.subtitle,
        snippet: chapter.thesis, chapterId: chapter.id,
        path: chapter.sections[0] ? chapterPath + '/' + encodeURIComponent(chapter.sections[0].id) : chapterPath,
        pptRef,
      },
      [],
      [...chapter.coreQuestionTypes, ...chapter.checklist.map(({ statement }) => statement)],
    );

    for (const section of chapter.sections) {
      register(
        {
          kind: 'section', id: section.id, title: formatSectionHeading(chapter.order, section.order, section.title), subtitle: chapter.title,
          snippet: section.problemContext ?? section.analogy, chapterId: chapter.id,
          path: chapterPath + '/' + encodeURIComponent(section.id), pptRef,
        },
        [],
        [
          section.analogy, ...section.blocks.flatMap(blockFields),
          ...section.microExercises.flatMap(({ id, title, prompt, codeTemplate }) => [id, title, prompt, codeTemplate]),
        ],
      );
    }
  }

  for (const question of questions) {
    register(
      {
        kind: 'question', id: question.id, title: question.title,
        subtitle: question.type === 'choice' ? '选择题' : '编程大题', snippet: question.stem,
        chapterId: question.chapterId, path: '/quiz?question=' + encodeURIComponent(question.id), pptRef: question.pptRef,
      },
      getNormalizedQuestionFields(question),
    );
  }

  for (const lab of labs) {
    register(
      {
        kind: 'lab', id: lab.id, title: lab.title, subtitle: lab.subtitle ?? '交互实验室',
        snippet: lab.description ?? lab.guideLine ?? lab.subtitle ?? '', chapterId: lab.chapterId,
        path: lab.path ?? '/labs?lab=' + lab.id, pptRef: lab.pptRef,
      },
      [],
      [lab.examFocus ?? ''],
    );
  }

  return docs;
}

function getSearchIndex(
  chapters: readonly Chapter[],
  questions: readonly QuizQuestion[],
  labs: readonly SearchableLab[],
): readonly IndexedSearchDoc[] {
  let byQuestions = searchIndexCache.get(chapters);
  if (!byQuestions) {
    byQuestions = new WeakMap();
    searchIndexCache.set(chapters, byQuestions);
  }
  let byLabs = byQuestions.get(questions);
  if (!byLabs) {
    byLabs = new WeakMap();
    byQuestions.set(questions, byLabs);
  }
  let docs = byLabs.get(labs);
  if (!docs) {
    docs = buildSearchIndex(chapters, questions, labs);
    byLabs.set(labs, docs);
  }
  return docs;
}

export function searchAllContent(
  query: string,
  chapters: readonly Chapter[],
  questions: readonly QuizQuestion[],
  labs: readonly SearchableLab[] = EMPTY_LABS,
): SearchHit[] {
  const terms = searchTerms(query);
  if (terms.length === 0) return [];
  const normalizedQuery = terms.join(' ');
  const docs = getSearchIndex(chapters, questions, labs);
  const matches: { hit: SearchHit; rank: number }[] = [];

  for (let d = 0; d < docs.length; d++) {
    const doc = docs[d];
    const { fields } = doc;
    let allMatched = true;
    for (let t = 0; t < terms.length; t++) {
      const term = terms[t];
      let found = false;
      for (let f = 0; f < fields.length; f++) {
        if (fields[f].includes(term)) {
          found = true;
          break;
        }
      }
      if (!found) {
        allMatched = false;
        break;
      }
    }
    if (!allMatched) continue;

    const rank =
      Number(doc.idNorm === normalizedQuery) * 16 +
      Number(doc.titleNorm === normalizedQuery) * 8 +
      Number(doc.titleNorm.includes(normalizedQuery)) * 4 +
      Number(doc.refNorm.includes(normalizedQuery)) * 2 +
      Number(doc.idNorm.includes(normalizedQuery));
    matches.push({ hit: doc.hit, rank });
  }

  return matches
    .sort((a, b) => b.rank - a.rank || a.hit.id.localeCompare(b.hit.id))
    .map(({ hit }) => hit);
}
