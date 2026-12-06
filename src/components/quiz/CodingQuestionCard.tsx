import { memo, useEffect, useState, type KeyboardEvent } from 'react';
import {
  CheckSquare,
  Code2,
  Eye,
  EyeOff,
  HelpCircle,
  RotateCcw,
  Save,
  Square,
  Star,
} from 'lucide-react';
import type {
  CodingQuestion,
  QuestionMasteryStatus,
  QuestionProgressRecord,
  RubricScoreResult,
} from '../../types';
import { CodeBlock } from '../study';
import { QuestionStatusActions } from './QuestionStatusActions';

interface CodingQuestionCardProps {
  question: CodingQuestion;
  record?: QuestionProgressRecord;
  closedBookMode: boolean;
  onSaveDraft: (draft: string) => void;
  onEvaluate: (
    checkedRubricIds: string[],
    overrideStatus?: Exclude<QuestionMasteryStatus, 'unseen'>
  ) => RubricScoreResult;
  onSetStatus?: (status: QuestionMasteryStatus) => void;
  onSetMistakeBook?: (included: boolean) => void;
  onResetAttempt?: () => void;
  mockMode?: boolean;
}

const STATUS_LABEL_MAP: Record<Exclude<QuestionMasteryStatus, 'unseen'>, string> = {
  mastered: '已掌握',
  review: '待复习',
  mistake: '需再练',
};

function renderStatusPill(record?: QuestionProgressRecord, practiceMode = false) {
  const status = record?.status ?? 'unseen';
  switch (status) {
    case 'mastered':
      return <span className="tag-pill is-success">已掌握</span>;
    case 'mistake':
      return <span className="tag-pill is-danger">{practiceMode ? '需再练' : '错题本'}</span>;
    case 'review':
      return <span className="tag-pill is-accent">待复习</span>;
    default:
      return <span className="tag-pill">未手写</span>;
  }
}

export const CodingQuestionCard = memo(function CodingQuestionCard({
  question,
  record,
  closedBookMode,
  onSaveDraft,
  onEvaluate,
  onSetStatus,
  onSetMistakeBook,
  onResetAttempt,
  mockMode = false,
}: CodingQuestionCardProps) {
  const [sessionDraft, setSessionDraft] = useState<string | undefined>(undefined);
  const [hintLevel, setHintLevel] = useState<number>(0);
  const [showReference, setShowReference] = useState<boolean>(false);
  const [sessionRubricIds, setSessionRubricIds] = useState<string[] | undefined>(undefined);
  const [savedResult, setSavedResult] = useState<RubricScoreResult | null>(null);

  useEffect(() => {
    setSessionDraft(undefined);
    setSessionRubricIds(undefined);
    setHintLevel(0);
    setShowReference(false);
    setSavedResult(null);
  }, [question.id]);

  useEffect(() => {
    if (closedBookMode) {
      setShowReference(false);
      setHintLevel(0);
      setSessionDraft(undefined);
      setSessionRubricIds(undefined);
      setSavedResult(null);
    }
  }, [closedBookMode]);

  const draft = mockMode
    ? (sessionDraft ?? record?.lastDraft ?? '')
    : closedBookMode
      ? (sessionDraft ?? '')
      : (sessionDraft ?? record?.lastDraft ?? '');

  const checkedRubricIds = mockMode
    ? (sessionRubricIds ?? record?.checkedRubricIds ?? [])
    : closedBookMode
      ? (sessionRubricIds ?? [])
      : (sessionRubricIds ?? record?.checkedRubricIds ?? []);

  const totalPoints = question.rubric.reduce((sum, item) => sum + item.points, 0);
  const checkedSet = new Set(checkedRubricIds);
  const earnedPoints = question.rubric.reduce(
    (sum, item) => sum + (checkedSet.has(item.id) ? item.points : 0),
    0
  );

  const handleDraftChange = (nextDraft: string) => {
    setSessionDraft(nextDraft);
    onSaveDraft(nextDraft);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') {
      e.currentTarget.blur();
      return;
    }
    if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const target = e.currentTarget;
    const start = target.selectionStart;
    const end = target.selectionEnd;
    const nextValue = `${draft.slice(0, start)}    ${draft.slice(end)}`;
    handleDraftChange(nextValue);
    window.requestAnimationFrame(() => {
      target.selectionStart = start + 4;
      target.selectionEnd = start + 4;
    });
  };

  const toggleRubricPoint = (rubricId: string) => {
    const next = checkedRubricIds.includes(rubricId)
      ? checkedRubricIds.filter((id) => id !== rubricId)
      : [...checkedRubricIds, rubricId];
    setSessionRubricIds(next);
    setSavedResult(null);
  };

  const handleSaveEvaluation = (
    overrideStatus?: Exclude<QuestionMasteryStatus, 'unseen'>
  ) => {
    const res = onEvaluate(checkedRubricIds, overrideStatus);
    setSavedResult(res);
  };

  const resetAttempt = () => {
    if (draft && !window.confirm('重做本题会清空本题草稿和自评，不会移出错题本。继续吗？')) return;
    setSessionDraft('');
    setSessionRubricIds([]);
    setSavedResult(null);
    setHintLevel(0);
    setShowReference(false);
    onResetAttempt?.();
  };

  return (
    <article className="quiz-card">
      <div className="quiz-card-head">
        <div className="quiz-card-tags">
          <span
            className={`tag-pill ${question.sourceTag === 'ppt-original' ? 'is-accent' : ''}`}
          >
            {question.sourceTag === 'ppt-original' ? 'PPT 原题' : '高频变式'}
          </span>
          <span className="tag-pill">手写大题 · {totalPoints} 分</span>
          {question.pptRef && <span className="tag-pill">{question.pptRef}</span>}
          <span
            className="star-row"
            aria-label={`重要度 ${question.stars} 星`}
            title={`重要度 ${question.stars}/5 星`}
          >
            {Array.from({ length: 5 }, (_, idx) => {
              const filled = idx < question.stars;
              return (
                <Star
                  key={idx}
                  size={12}
                  fill={filled ? 'currentColor' : 'none'}
                  style={{ opacity: filled ? 1 : 0.28 }}
                />
              );
            })}
          </span>
        </div>

        <div className="quiz-card-tags">
          {!mockMode && renderStatusPill(record, !!onSetMistakeBook)}
        </div>
      </div>

      <h3 style={{ fontSize: 19, lineHeight: 1.45, marginBottom: 10 }}>
        {question.title}
      </h3>
      <p className="quiz-stem">{question.stem}</p>

      <div style={{ marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <span style={{ fontSize: 13, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Code2 size={15} style={{ color: 'var(--accent)' }} />
          <span>闭卷手写草稿区（支持 Tab 四格缩进，自动保存）</span>
        </span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {question.starterCode && !closedBookMode && (
            <button
              type="button"
              className="lab-ctrl-btn"
              onClick={() => handleDraftChange(question.starterCode ?? '')}
            >
              载入题干框架
            </button>
          )}
          {onResetAttempt && (draft.length > 0 || (!closedBookMode && record?.checkedRubricIds !== undefined) || checkedRubricIds.length > 0 || hintLevel > 0 || showReference) ? (
            <button type="button" className="lab-ctrl-btn" onClick={resetAttempt}>
              <RotateCcw size={13} /> 重做本题
            </button>
          ) : !onResetAttempt && draft.length > 0 && (
            <button
              type="button"
              className="lab-ctrl-btn"
              onClick={() => handleDraftChange('')}
            >
              <RotateCcw size={13} /> 清空草稿
            </button>
          )}
        </div>
      </div>

      <textarea
        className="code-draft-area"
        value={draft}
        placeholder={
          closedBookMode
            ? '闭卷作答区：先完整手写类定义/函数实现与关键边界判断，再展开对照采分点...'
            : '在这里手写完整 C++ 代码（支持 Tab 缩进）...'
        }
        aria-label={`${question.title} 手写代码草稿`}
        spellCheck={false}
        onChange={(e) => handleDraftChange(e.target.value)}
        onKeyDown={handleKeyDown}
      />

      {!mockMode ? (
        <>
          <div className="quiz-actions-row">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {question.hints.length > 0 && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ minHeight: 36, padding: '7px 14px', fontSize: 13.5 }}
                  onClick={() =>
                    setHintLevel((lvl) =>
                      lvl >= question.hints.length ? 0 : lvl + 1
                    )
                  }
                >
                  <HelpCircle size={14} />
                  {hintLevel >= question.hints.length
                    ? '收起全部提示'
                    : `逐级提示 (${hintLevel}/${question.hints.length})`}
                </button>
              )}

              <button
                type="button"
                className="btn-primary"
                style={{ minHeight: 36, padding: '7px 16px', fontSize: 13.5 }}
                onClick={() => setShowReference((prev) => !prev)}
              >
                {showReference ? <EyeOff size={14} /> : <Eye size={14} />}
                {showReference ? '收起参考答案与自评' : '对照答案与逐条采分自评'}
              </button>
            </div>

            {onSetStatus && <QuestionStatusActions record={record} onSetStatus={onSetStatus} onSetMistakeBook={onSetMistakeBook} />}
          </div>

          {hintLevel > 0 && (
            <div className="hint-list">
              {question.hints.slice(0, hintLevel).map((hint, idx) => (
                <div key={idx} style={{ marginBottom: idx < hintLevel - 1 ? 6 : 0 }}>
                  <strong>提示 {idx + 1}：</strong>
                  {hint}
                </div>
              ))}
            </div>
          )}

          {showReference && (
            <div style={{ marginTop: 18 }}>
              <CodeBlock
                code={question.modelAnswer}
                language={question.chapterId === 'ch12' ? 'sql' : 'cpp'}
                title="参考答案代码"
                pptRef={question.pptRef}
              />

              <div className="sync-section-card">
                <div style={{ fontSize: 14.5, lineHeight: 1.7, marginBottom: question.pitfalls.length > 0 ? 10 : 0 }}>
                  <strong>思路与考点拆解：</strong>
                  {question.explanation}
                </div>
                {question.pitfalls.length > 0 && (
                  <div className="hint-list" style={{ marginTop: 8 }}>
                    <strong>高频失分提醒：</strong>
                    <ul className="content-ul" style={{ marginTop: 6 }}>
                      {question.pitfalls.map((p, idx) => (
                        <li key={idx}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="checklist-card" style={{ margin: '14px 0 0' }}>
                <div className="checklist-head">
                  <div>
                    <h4 style={{ fontSize: 17 }}>逐条采分点勾选自评</h4>
                    <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--muted)' }}>
                      对照自己的手写草稿，写对了哪几步就勾选哪几条。
                    </p>
                  </div>
                  <span className="tag-pill is-accent mono-num">
                    自评 {earnedPoints} / {totalPoints} 分
                  </span>
                </div>

                <div className="checklist-items">
                  {question.rubric.map((point) => {
                    const isChecked = checkedSet.has(point.id);
                    return (
                      <button
                        key={point.id}
                        type="button"
                        className={`checklist-item ${isChecked ? 'is-checked' : ''}`}
                        aria-pressed={isChecked}
                        onClick={() => toggleRubricPoint(point.id)}
                      >
                        {isChecked ? (
                          <CheckSquare
                            size={17}
                            style={{ color: 'var(--success)', flexShrink: 0, marginTop: 2 }}
                          />
                        ) : (
                          <Square
                            size={17}
                            style={{ color: 'var(--muted)', flexShrink: 0, marginTop: 2 }}
                          />
                        )}
                        <div style={{ flex: 1, fontSize: 14.5, lineHeight: 1.55 }}>
                          <span>{point.text}</span>
                        </div>
                        <span className="tag-pill mono-num">+{point.points} 分</span>
                      </button>
                    );
                  })}
                </div>

                <div className="quiz-actions-row">
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ minHeight: 36, padding: '7px 16px', fontSize: 13.5 }}
                    onClick={() => handleSaveEvaluation()}
                  >
                    <Save size={14} /> {onSetMistakeBook ? '保存自评得分' : '保存自评得分并自动归类'}
                  </button>

                  {!onSetMistakeBook && <div className="quiz-status-group">
                    <button
                      type="button"
                      className="lab-ctrl-btn"
                      onClick={() => handleSaveEvaluation('mastered')}
                    >
                      定为已掌握
                    </button>
                    <button
                      type="button"
                      className="lab-ctrl-btn"
                      onClick={() => handleSaveEvaluation('review')}
                    >
                      定为待复习
                    </button>
                    <button
                      type="button"
                      className="lab-ctrl-btn"
                      onClick={() => handleSaveEvaluation('mistake')}
                    >
                      放入错题本
                    </button>
                  </div>}
                </div>

                {savedResult && (
                  <div
                    className={`feedback-banner ${
                      savedResult.recommendedStatus === 'mastered'
                        ? 'is-success'
                        : 'is-error'
                    }`}
                  >
                    已记录自评：<strong>{savedResult.earnedPoints}</strong> /{' '}
                    {savedResult.totalPoints} 分（{onSetMistakeBook ? '自评建议' : '当前状态'}：
                    <strong>
                      {STATUS_LABEL_MAP[savedResult.recommendedStatus]}
                    </strong>
                    ）。
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        <div
          style={{
            marginTop: 10,
            fontSize: 13,
            color: 'var(--muted)',
          }}
        >
          限时模拟作答中，提示与参考答案暂锁定；交卷后可在下方逐条勾选采分点核算总分。
        </div>
      )}
    </article>
  );
});
