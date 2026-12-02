import { formatSectionHeading } from './format';
import type { Chapter, ContentBlock, LabId, QuizQuestion, SearchHit } from '../types';
import { normalizeSearchText, questionSearchFields, searchTerms } from './quiz';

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

export function searchAllContent(
  query: string, chapters: readonly Chapter[], questions: readonly QuizQuestion[], labs: readonly SearchableLab[] = [],
): SearchHit[] {
  const terms = searchTerms(query);
  if (terms.length === 0) return [];
  const normalizedQuery = terms.join(' ');
  const matches: { hit: SearchHit; rank: number }[] = [];

  function add(hit: SearchHit, extra: string[]) {
    const title = normalizeSearchText(hit.title);
    const id = normalizeSearchText(hit.id);
    const reference = normalizeSearchText(hit.pptRef ?? '');
    const fields = [hit.id, hit.title, hit.subtitle, hit.snippet, hit.pptRef ?? '', ...extra].map(normalizeSearchText);
    if (!terms.every((term) => fields.some((field) => field.includes(term)))) return;

    const rank = Number(id === normalizedQuery) * 16 +
      Number(title === normalizedQuery) * 8 +
      Number(title.includes(normalizedQuery)) * 4 +
      Number(reference.includes(normalizedQuery)) * 2 +
      Number(id.includes(normalizedQuery));
    matches.push({ hit, rank });
  }

  for (const chapter of chapters) {
    const chapterPath = '/study/' + chapter.id;
    const pptRef = chapter.pptSources.map((source) => /^ppt\b/i.test(source) ? source : 'PPT ' + source).join('、');
    add({
      kind: 'chapter', id: chapter.id, title: chapter.title, subtitle: chapter.subtitle,
      snippet: chapter.thesis, chapterId: chapter.id,
      path: chapter.sections[0] ? chapterPath + '/' + encodeURIComponent(chapter.sections[0].id) : chapterPath,
      pptRef,
    }, [...chapter.coreQuestionTypes, ...chapter.checklist.map(({ statement }) => statement)]);

    for (const section of chapter.sections) {
      add({
        kind: 'section', id: section.id, title: formatSectionHeading(chapter.order, section.order, section.title), subtitle: chapter.title,
        snippet: section.problemContext ?? section.analogy, chapterId: chapter.id,
        path: chapterPath + '/' + encodeURIComponent(section.id), pptRef,
      }, [
        section.analogy, ...section.blocks.flatMap(blockFields),
        ...section.microExercises.flatMap(({ id, title, prompt, codeTemplate }) => [id, title, prompt, codeTemplate]),
      ]);
    }
  }

  for (const question of questions) {
    add({
      kind: 'question', id: question.id, title: question.title,
      subtitle: question.type === 'choice' ? '选择题' : '编程大题', snippet: question.stem,
      chapterId: question.chapterId, path: '/quiz?question=' + encodeURIComponent(question.id), pptRef: question.pptRef,
    }, questionSearchFields(question));
  }

  for (const lab of labs) {
    add({
      kind: 'lab', id: lab.id, title: lab.title, subtitle: lab.subtitle ?? '交互实验室',
      snippet: lab.description ?? lab.guideLine ?? lab.subtitle ?? '', chapterId: lab.chapterId,
      path: lab.path ?? '/labs?lab=' + lab.id, pptRef: lab.pptRef,
    }, [lab.examFocus ?? '']);
  }

  return matches.sort((a, b) => b.rank - a.rank || a.hit.id.localeCompare(b.hit.id)).map(({ hit }) => hit);
}
