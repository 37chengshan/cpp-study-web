import { ModuleTitle, type TitleSegment } from '../components/common/ModuleTitle';
import { SegmentedTabs } from '../components/common/SegmentedTabs';
import { useRevealBatch } from '../utils/motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Filter, RotateCcw } from 'lucide-react';
import { ChoiceQuestionCard, CodingQuestionCard } from '../components/quiz';
import { CHAPTER_CATALOG, getChapterCatalogEntry } from '../data/chapterCatalog';
import { filterQuestions, getMistakeBookStatus } from '../engine';
import { useStudyStore } from '../store';
import type {
  ChapterId,
  QuestionFilter,
  QuestionMasteryStatus,
  QuestionSourceTag,
  QuestionType,
} from '../types';

const PAGE_SIZE = 10;

const QUIZ_TITLE_SEGMENTS: TitleSegment[] = [
  { text: '闭卷题库与' },
  { text: '自测中心', em: true },
];

export function QuizHubPage({ bank }: { bank: typeof import('../data/questions') }) {
  const { ALL_QUESTIONS, CHOICE_QUESTIONS, CODING_QUESTIONS, getQuestionById } = bank;
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    state,
    recordChoiceAnswer,
    saveCodingDraft,
    recordCodingEvaluation,
    setQuestionStatus,
    resetQuestionAttempt,
    setMistakeBook,
  } = useStudyStore();

  const focusQuestionId = searchParams.get('question');
  const focusedQuestion = focusQuestionId
    ? getQuestionById(focusQuestionId)
    : undefined;

  const chapterParam = (searchParams.get('chapter') ?? 'all') as ChapterId | 'all';
  const typeParam = (searchParams.get('type') ?? 'all') as QuestionType | 'all';
  const sourceParam = (searchParams.get('source') ?? 'all') as QuestionSourceTag | 'all';
  const statusParam = (searchParams.get('status') ?? 'all') as QuestionMasteryStatus | 'all';
  const minStarsParam = Number(searchParams.get('stars') ?? 1) as 1 | 2 | 3 | 4 | 5;
  const searchQueryParam = searchParams.get('q') ?? '';

  const [page, setPage] = useState(1);

  const filter: QuestionFilter = useMemo(
    () => ({
      chapterId: chapterParam,
      type: typeParam,
      sourceTag: sourceParam,
      status: statusParam,
      minStars: [1, 2, 3, 4, 5].includes(minStarsParam) ? minStarsParam : 1,
      search: searchQueryParam,
    }),
    [chapterParam, typeParam, sourceParam, statusParam, minStarsParam, searchQueryParam]
  );

  const filteredQuestions = useMemo(
    () => filterQuestions(ALL_QUESTIONS, filter, state.questionRecords),
    [ALL_QUESTIONS, filter, state.questionRecords]
  );

  useEffect(() => {
    setPage(1);
  }, [chapterParam, typeParam, sourceParam, statusParam, minStarsParam, searchQueryParam]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageQuestions = filteredQuestions.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const stats = useMemo(() => {
    let mastered = 0;
    let mistake = 0;
    let review = 0;
    for (const q of ALL_QUESTIONS) {
      const s = state.questionRecords[q.id]?.status;
      if (s === 'mastered') mastered++;
      else if (s === 'review') review++;
      if (getMistakeBookStatus(state.questionRecords[q.id])) mistake++;
    }
    return { mastered, mistake, review };
  }, [ALL_QUESTIONS, state.questionRecords]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    next.delete('question');
    if (!value || value === 'all' || (key === 'stars' && value === '1')) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSearchParams({});
  };

  const pageRef = useRef<HTMLElement>(null);
  useRevealBatch(pageRef, ".quiz-card", [safePage, filter, focusedQuestion]);

  if (focusedQuestion) {
    const ch = getChapterCatalogEntry(focusedQuestion.chapterId);
    const firstSectionId = ch?.sections[0]?.id;
    return (
      <main className="page-measure">
        <div className="study-section-top">
          <button
            type="button"
            className="btn-secondary"
            style={{ minHeight: 34, padding: '6px 14px', fontSize: 13 }}
            onClick={() => {
              const next = new URLSearchParams(searchParams);
              next.delete('question');
              setSearchParams(next);
            }}
          >
            <ArrowLeft size={14} /> 返回全部题库列表
          </button>

          {ch && firstSectionId && (
            <Link
              to={`/study/${ch.id}/${firstSectionId}`}
              className="btn-ghost"
              style={{ minHeight: 34, padding: '6px 12px', fontSize: 13 }}
            >
              <BookOpen size={14} /> 回到第 {ch.order} 章精读
            </Link>
          )}
        </div>

        <div className="sync-section-card">
          <div style={{ fontSize: 14, color: 'var(--muted)' }}>
            精准定位题目 <code className="mono-num">{focusedQuestion.id}</code>（归属：第{' '}
            {ch?.order} 章 {ch?.title}）
          </div>
        </div>

        {focusedQuestion.type === 'choice' ? (
          <ChoiceQuestionCard
            key={focusedQuestion.id}
            question={focusedQuestion}
            record={state.questionRecords[focusedQuestion.id]}
            closedBookMode={state.closedBookMode}
            onAnswer={(idx) => recordChoiceAnswer(focusedQuestion, idx)}
            onSetStatus={(st) => setQuestionStatus(focusedQuestion.id, st)}
            onResetAttempt={() => resetQuestionAttempt(focusedQuestion.id)}
            onSetMistakeBook={(included) => setMistakeBook(focusedQuestion.id, included)}
          />
        ) : (
          <CodingQuestionCard
            key={focusedQuestion.id}
            question={focusedQuestion}
            record={state.questionRecords[focusedQuestion.id]}
            closedBookMode={state.closedBookMode}
            onSaveDraft={(draft) => saveCodingDraft(focusedQuestion.id, draft)}
            onEvaluate={(checkedIds, override) =>
              recordCodingEvaluation(focusedQuestion, checkedIds, override)
            }
            onSetStatus={(st) => setQuestionStatus(focusedQuestion.id, st)}
            onResetAttempt={() => resetQuestionAttempt(focusedQuestion.id)}
            onSetMistakeBook={(included) => setMistakeBook(focusedQuestion.id, included)}
          />
        )}
      </main>
    );
  }

  return (
    <main className="page-wide" ref={pageRef}>
      <div className="band-header">
        <div>
          <ModuleTitle
            variant="quiz"
            style={{ fontSize: 34, lineHeight: 1.25 }}
            segments={QUIZ_TITLE_SEGMENTS}
          />
          <p style={{ margin: '8px 0 0', color: 'var(--muted)', maxWidth: '66ch' }}>
            共收录 {ALL_QUESTIONS.length} 题（{CHOICE_QUESTIONS.length} 道选择 +{' '}
            {CODING_QUESTIONS.length} 道手写编程大题），所有课件原题均标明出处页码。配合顶栏「闭卷模式」先手写再拆盲盒。
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className="tag-pill is-success mono-num">已掌握 {stats.mastered}</span>
          <span className="tag-pill is-accent mono-num">待复习 {stats.review}</span>
          <span className="tag-pill is-danger mono-num">错题本 {stats.mistake}</span>
        </div>
      </div>

      <SegmentedTabs role="group" aria-label="按题型筛选">
        {(['all', 'choice', 'coding'] as const).map((type) => (
          <button type="button" key={type} className={`lab-tab-btn ${typeParam === type ? 'is-active' : ''}`} aria-pressed={typeParam === type} onClick={() => updateParam('type', type)}>
            {{ all: '全部题型', choice: '选择题', coding: '编程大题' }[type]}
          </button>
        ))}
      </SegmentedTabs>
      <section className="filter-bar" aria-label="多维题库筛选">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--muted)', fontSize: 13.5 }}>
          <Filter size={15} />
          <span>筛选：</span>
        </div>

        <select
          className="filter-select"
          value={chapterParam}
          aria-label="按章节筛选"
          onChange={(e) => updateParam('chapter', e.target.value)}
        >
          <option value="all">全部 12 章</option>
          {CHAPTER_CATALOG.map((ch) => (
            <option key={ch.id} value={ch.id}>
              第 {String(ch.order).padStart(2, '0')} 章 · {ch.title}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          value={sourceParam}
          aria-label="按题目来源筛选"
          onChange={(e) => updateParam('source', e.target.value)}
        >
          <option value="all">全部来源</option>
          <option value="ppt-original">仅 PPT 课件原题</option>
          <option value="exam-variant">仅期末高频变式</option>
        </select>

        <select
          className="filter-select"
          value={statusParam}
          aria-label="按掌握状态筛选"
          onChange={(e) => updateParam('status', e.target.value)}
        >
          <option value="all">全部掌握状态</option>
          <option value="unseen">仅未作答</option>
          <option value="mistake">错题本</option>
          <option value="review">待复习</option>
          <option value="mastered">已掌握</option>
        </select>

        <select
          className="filter-select"
          value={String(filter.minStars ?? 1)}
          aria-label="按重要度筛选"
          onChange={(e) => updateParam('stars', e.target.value)}
        >
          <option value="1">全部星级 (≥1★)</option>
          <option value="3">重点题目 (≥3★)</option>
          <option value="4">核心必背 (≥4★)</option>
          <option value="5">压轴必考 (5★)</option>
        </select>

        <input
          type="search"
          className="text-input"
          style={{ flex: '1 1 200px' }}
          value={searchQueryParam}
          placeholder="搜关键词 / 题号 / PPT 页码..."
          aria-label="题库关键词过滤"
          onChange={(e) => updateParam('q', e.target.value)}
        />

        <button
          type="button"
          className="btn-ghost"
          style={{ minHeight: 36, padding: '6px 12px', fontSize: 13 }}
          onClick={resetFilters}
        >
          <RotateCcw size={13} /> 重置筛选
        </button>
      </section>

      <div style={{ marginBottom: 14, fontSize: 13.5, color: 'var(--muted)' }}>
        当前命中 <strong className="mono-num">{filteredQuestions.length}</strong> 题
        {totalPages > 1 && (
          <span>
            （第 {safePage} / {totalPages} 页，每页 {PAGE_SIZE} 题）
          </span>
        )}
      </div>

      {pageQuestions.length === 0 ? (
        <div className="empty-state-card">
          <h2 style={{ fontSize: 22, marginBottom: 8 }}>当前筛选条件下没有匹配题目</h2>
          <p style={{ color: 'var(--muted)', marginBottom: 18 }}>
            尝试放宽章节、星级或关键词过滤，或者先重置全部条件查看完整 {ALL_QUESTIONS.length} 题。
          </p>
          <button type="button" className="btn-primary" onClick={resetFilters}>
            查看全部题库
          </button>
        </div>
      ) : (
        <>
          {pageQuestions.map((question) =>
            question.type === 'choice' ? (
              <ChoiceQuestionCard
                key={question.id}
                question={question}
                record={state.questionRecords[question.id]}
                closedBookMode={state.closedBookMode}
                onAnswer={(idx) => recordChoiceAnswer(question, idx)}
                onSetStatus={(st) => setQuestionStatus(question.id, st)}
                onResetAttempt={() => resetQuestionAttempt(question.id)}
                onSetMistakeBook={(included) => setMistakeBook(question.id, included)}
              />
            ) : (
              <CodingQuestionCard
                key={question.id}
                question={question}
                record={state.questionRecords[question.id]}
                closedBookMode={state.closedBookMode}
                onSaveDraft={(draft) => saveCodingDraft(question.id, draft)}
                onEvaluate={(checkedIds, override) =>
                  recordCodingEvaluation(question, checkedIds, override)
                }
                onSetStatus={(st) => setQuestionStatus(question.id, st)}
                onResetAttempt={() => resetQuestionAttempt(question.id)}
                onSetMistakeBook={(included) => setMistakeBook(question.id, included)}
              />
            )
          )}

          {totalPages > 1 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                marginTop: 24,
              }}
            >
              <button
                type="button"
                className="btn-secondary"
                disabled={safePage <= 1}
                onClick={() => {
                  const reduced =
                    typeof window !== 'undefined' &&
                    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
                }}
              >
                上一页
              </button>
              <span className="mono-num" style={{ fontSize: 14, color: 'var(--muted)' }}>
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                className="btn-secondary"
                disabled={safePage >= totalPages}
                onClick={() => {
                  const reduced =
                    typeof window !== 'undefined' &&
                    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                  setPage((p) => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
                }}
              >
                下一页
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
