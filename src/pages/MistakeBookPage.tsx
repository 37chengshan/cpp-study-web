import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2 } from 'lucide-react';
import { ChoiceQuestionCard, CodingQuestionCard } from '../components/quiz';
import { CHAPTERS, getChapterById } from '../data/chapters';
import { ALL_QUESTIONS, getMockPaperById, getQuestionById } from '../data/questions';
import { getMistakeQueue } from '../engine';
import { useStudyStore } from '../store';
import type { ChapterId, QuizQuestion } from '../types';

type MistakeScope = 'all' | 'mistake' | 'review';

export function MistakeBookPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    state,
    recordChoiceAnswer,
    saveCodingDraft,
    recordCodingEvaluation,
    setQuestionStatus,
  } = useStudyStore();

  const [scope, setScope] = useState<MistakeScope>('all');
  const [chapterFilter, setChapterFilter] = useState<ChapterId | 'all'>('all');

  const attemptId = searchParams.get('attempt');
  const scopedAttempt = useMemo(
    () =>
      attemptId
        ? state.mockExamHistory.find((item) => item.id === attemptId)
        : undefined,
    [attemptId, state.mockExamHistory]
  );

  const fullQueue = useMemo(
    () => getMistakeQueue(ALL_QUESTIONS, state.questionRecords),
    [state.questionRecords]
  );

  const baseQueue = useMemo(() => {
    if (!scopedAttempt) return fullQueue;
    const scopedIds = new Set(scopedAttempt.mistakeQuestionIds);
    const orderedIds = new Set<string>();
    const list: QuizQuestion[] = [];
    for (const q of fullQueue) {
      if (scopedIds.has(q.id)) {
        list.push(q);
        orderedIds.add(q.id);
      }
    }
    for (const id of scopedAttempt.mistakeQuestionIds) {
      if (!orderedIds.has(id)) {
        const q = getQuestionById(id);
        if (q) list.push(q);
      }
    }
    return list;
  }, [scopedAttempt, fullQueue]);

  const mistakeCount = baseQueue.filter(
    (q) => state.questionRecords[q.id]?.status === 'mistake'
  ).length;
  const reviewCount = baseQueue.filter(
    (q) => state.questionRecords[q.id]?.status === 'review'
  ).length;

  const visibleQueue = useMemo(
    () =>
      baseQueue.filter((q) => {
        const st = state.questionRecords[q.id]?.status;
        if (scope !== 'all' && st !== scope) return false;
        if (chapterFilter !== 'all' && q.chapterId !== chapterFilter) return false;
        return true;
      }),
    [baseQueue, scope, chapterFilter, state.questionRecords]
  );

  const scopedPaper = scopedAttempt
    ? getMockPaperById(scopedAttempt.paperId)
    : undefined;

  return (
    <main className="page-wide">
      <div className="band-header">
        <div>
          <h1 style={{ fontSize: 34, lineHeight: 1.25 }}>错题本与二刷队列</h1>
          <p style={{ margin: '8px 0 0', color: 'var(--muted)', maxWidth: '64ch' }}>
            按「错题状态 → 错误次数 → 考频星级」自动排序，优先把闭卷高危失分点二刷清零；重新做对或自评高分后可点击标为“已掌握”移出队列。
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className="tag-pill is-accent mono-num">
            {scopedAttempt ? `本卷待复盘 ${baseQueue.length} 题` : `队列共 ${baseQueue.length} 题`}
          </span>
          <span className="tag-pill is-danger mono-num">错题 {mistakeCount}</span>
          <span className="tag-pill mono-num">待复习 {reviewCount}</span>
        </div>
      </div>

      {scopedAttempt && (
        <div
          className="sync-section-card"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: 14, color: 'var(--ink)' }}>
            正在复盘「{scopedPaper?.title ?? scopedAttempt.paperId}」本次模考的{' '}
            <strong className="mono-num">{scopedAttempt.mistakeQuestionIds.length}</strong>{' '}
            道失分与待巩固题目（全站错题队列共{' '}
            <span className="mono-num">{fullQueue.length}</span> 题）。
          </span>
          <button
            type="button"
            className="btn-secondary"
            style={{ minHeight: 34, padding: '6px 14px', fontSize: 13 }}
            onClick={() => setSearchParams({})}
          >
            查看全部历史错题 ({fullQueue.length})
          </button>
        </div>
      )}

      {baseQueue.length === 0 ? (
        <div className="empty-state-card">
          <CheckCircle2
            size={34}
            style={{ color: 'var(--success)', marginBottom: 10 }}
          />
          <h2 style={{ fontSize: 24, marginBottom: 8 }}>当前错题本为空</h2>
          <p style={{ color: 'var(--muted)', maxWidth: '52ch', margin: '0 auto 20px' }}>
            做错的选择题、采分点自评未达标的编程题，以及你在模拟卷或刷题时主动标为「错题本 / 待复习」的题目都会自动汇总到这里。
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/quiz" className="btn-primary">
              去题库自测 <ArrowRight size={14} />
            </Link>
            <Link to="/mock" className="btn-secondary">
              挑战 100 分模拟卷
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="filter-bar">
            <button
              type="button"
              className={`lab-tab-btn ${scope === 'all' ? 'is-active' : ''}`}
              onClick={() => setScope('all')}
            >
              全部待清零 ({baseQueue.length})
            </button>
            <button
              type="button"
              className={`lab-tab-btn ${scope === 'mistake' ? 'is-active' : ''}`}
              onClick={() => setScope('mistake')}
            >
              仅看错题 ({mistakeCount})
            </button>
            <button
              type="button"
              className={`lab-tab-btn ${scope === 'review' ? 'is-active' : ''}`}
              onClick={() => setScope('review')}
            >
              仅看待二刷 ({reviewCount})
            </button>

            <select
              className="filter-select"
              value={chapterFilter}
              aria-label="按章节筛选错题"
              onChange={(e) => setChapterFilter(e.target.value as ChapterId | 'all')}
            >
              <option value="all">全部章节</option>
              {CHAPTERS.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  第 {String(ch.order).padStart(2, '0')} 章 · {ch.title}
                </option>
              ))}
            </select>
          </div>

          {visibleQueue.length === 0 ? (
            <div className="empty-state-card">
              <p style={{ margin: '0 0 12px', color: 'var(--muted)' }}>
                当前筛选下没有待处理的错题。
              </p>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setScope('all');
                  setChapterFilter('all');
                }}
              >
                显示当前列表全部 {baseQueue.length} 题
              </button>
            </div>
          ) : (
            visibleQueue.map((question) => {
              const ch = getChapterById(question.chapterId);
              const firstSecId = ch?.sections[0]?.id;
              return (
                <div key={question.id} style={{ marginBottom: 22 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      marginBottom: 8,
                    }}
                  >
                    <span className="tag-pill">
                      第 {String(ch?.order ?? '').padStart(2, '0')} 章 · {ch?.title}
                    </span>
                    {ch && firstSecId && (
                      <Link
                        to={`/study/${ch.id}/${firstSecId}`}
                        style={{
                          fontSize: 13,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <BookOpen size={13} /> 回到第 {ch.order} 章复盘
                      </Link>
                    )}
                  </div>

                  {question.type === 'choice' ? (
                    <ChoiceQuestionCard
                      question={question}
                      record={state.questionRecords[question.id]}
                      closedBookMode={state.closedBookMode}
                      onAnswer={(idx) => recordChoiceAnswer(question, idx)}
                      onSetStatus={(st) => setQuestionStatus(question.id, st)}
                    />
                  ) : (
                    <CodingQuestionCard
                      question={question}
                      record={state.questionRecords[question.id]}
                      closedBookMode={state.closedBookMode}
                      onSaveDraft={(draft) => saveCodingDraft(question.id, draft)}
                      onEvaluate={(checkedIds, override) =>
                        recordCodingEvaluation(question, checkedIds, override)
                      }
                      onSetStatus={(st) => setQuestionStatus(question.id, st)}
                    />
                  )}
                </div>
              );
            })
          )}
        </>
      )}
    </main>
  );
}
