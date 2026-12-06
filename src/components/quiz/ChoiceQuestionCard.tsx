import { memo, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  RotateCcw,
  Star,
  XCircle,
} from 'lucide-react';
import type {
  ChoiceQuestion,
  QuestionMasteryStatus,
  QuestionProgressRecord,
} from '../../types';
import { CodeBlock } from '../study';
import { QuestionStatusActions } from './QuestionStatusActions';

interface ChoiceQuestionCardProps {
  question: ChoiceQuestion;
  record?: QuestionProgressRecord;
  closedBookMode: boolean;
  onAnswer: (selectedIndex: number) => void;
  onSetStatus?: (status: QuestionMasteryStatus) => void;
  onSetMistakeBook?: (included: boolean) => void;
  onResetAttempt?: () => void;
  mockMode?: boolean;
  selectedOption?: number;
  submitted?: boolean;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

function renderStatusPill(record?: QuestionProgressRecord, mockMode = false) {
  const status = record?.status ?? 'unseen';
  switch (status) {
    case 'mastered':
      return <span className="tag-pill is-success">已掌握</span>;
    case 'mistake':
      return (
        <span className="tag-pill is-danger">
          {mockMode ? '错题本' : '答错'}
          {record && record.wrongCount > 0 ? ` · 错 ${record.wrongCount} 次` : ''}
        </span>
      );
    case 'review':
      return <span className="tag-pill is-accent">待复习</span>;
    default:
      return <span className="tag-pill">未作答</span>;
  }
}

export const ChoiceQuestionCard = memo(function ChoiceQuestionCard({
  question,
  record,
  closedBookMode,
  onAnswer,
  onSetStatus,
  onSetMistakeBook,
  onResetAttempt,
  mockMode = false,
  selectedOption,
  submitted = false,
}: ChoiceQuestionCardProps) {
  const [sessionSelected, setSessionSelected] = useState<number | undefined>(
    undefined
  );
  const [showExplanation, setShowExplanation] = useState<boolean>(false);
  const [pendingOption, setPendingOption] = useState<number>();

  useEffect(() => {
    setSessionSelected(undefined);
    setPendingOption(undefined);
    setShowExplanation(false);
  }, [question.id]);

  useEffect(() => {
    if (closedBookMode) {
      setShowExplanation(false);
    }
  }, [closedBookMode]);

  // In closed-book mode, avoid spoiling with stored previous choices until the user answers fresh.
  const effectiveSelected = mockMode
    ? selectedOption
    : closedBookMode
      ? sessionSelected
      : record?.lastSelectedOption;

  const hasAnswered = effectiveSelected !== undefined;
  const revealCorrectness = mockMode ? submitted : hasAnswered;
  const isCorrect =
    hasAnswered && effectiveSelected === question.answerIndex;

  const canShowExplanation = mockMode
    ? submitted && (!closedBookMode || showExplanation)
    : hasAnswered && (!closedBookMode || showExplanation);
  const canRevealAnswerKey = !closedBookMode || showExplanation;

  const handleSelectOption = (idx: number) => {
    if (mockMode) {
      if (!submitted) onAnswer(idx);
    } else if (!hasAnswered) {
      setPendingOption(idx);
    }
  };

  const submitAnswer = () => {
    if (pendingOption === undefined || hasAnswered) return;
    setSessionSelected(pendingOption);
    setPendingOption(undefined);
    onAnswer(pendingOption);
  };

  const resetAttempt = () => {
    setPendingOption(undefined);
    setSessionSelected(undefined);
    setShowExplanation(false);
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
          {(!mockMode || submitted) && renderStatusPill(record, mockMode)}
        </div>
      </div>

      <h3 style={{ fontSize: 18, lineHeight: 1.45, marginBottom: 10 }}>
        {question.title}
      </h3>
      <p className="quiz-stem">{question.stem}</p>

      {question.code && (
        <CodeBlock code={question.code} language="cpp" title="题目代码片段" />
      )}

      <div className="quiz-options-list" role="group" aria-label="选项列表">
        {question.options.map((optText, idx) => {
          const isChosen = (effectiveSelected ?? pendingOption) === idx;
          const isAnswer = idx === question.answerIndex;

          let stateClass = '';
          if (revealCorrectness) {
            if (canRevealAnswerKey && isAnswer) stateClass = 'is-correct';
            else if (isChosen && isAnswer) stateClass = 'is-correct';
            else if (isChosen && !isAnswer) stateClass = 'is-wrong';
          } else if (isChosen) {
            stateClass = 'is-selected';
          }

          return (
            <button
              key={idx}
              type="button"
              className={`quiz-option-btn ${stateClass}`}
              disabled={mockMode ? submitted : hasAnswered}
              aria-pressed={isChosen}
              onClick={() => handleSelectOption(idx)}
            >
              <span className="quiz-option-key">{OPTION_LABELS[idx]}.</span>
              <span style={{ flex: 1 }}>{optText}</span>
              {revealCorrectness && ((canRevealAnswerKey && isAnswer) || (isChosen && isAnswer)) && (
                <CheckCircle2
                  size={17}
                  style={{ color: 'var(--success)', flexShrink: 0, marginTop: 3 }}
                />
              )}
              {revealCorrectness && isChosen && !isAnswer && (
                <XCircle
                  size={17}
                  style={{ color: 'var(--danger)', flexShrink: 0, marginTop: 3 }}
                />
              )}
            </button>
          );
        })}
      </div>

      {!mockMode && !hasAnswered && (
        <div className="quiz-actions-row">
          <div className="quiz-status-group">
            <button type="button" className="btn-primary" disabled={pendingOption === undefined} onClick={submitAnswer}>
              提交答案
            </button>
            {pendingOption !== undefined && (
              <button type="button" className="btn-ghost" onClick={() => setPendingOption(undefined)}>撤销选择</button>
            )}
          </div>
        </div>
      )}

      {revealCorrectness && (
        <div
          className={`feedback-banner ${isCorrect ? 'is-success' : 'is-error'}`}
        >
          {hasAnswered ? (
            isCorrect ? (
              <span>
                <strong>回答正确（{OPTION_LABELS[question.answerIndex]}）。</strong>
              </span>
            ) : canRevealAnswerKey ? (
              <span>
                <strong>
                  待纠正：你的选择是 {OPTION_LABELS[effectiveSelected]}，正确答案为{' '}
                  {OPTION_LABELS[question.answerIndex]}。
                </strong>
              </span>
            ) : (
              <span>
                <strong>
                  待纠正：选项 {OPTION_LABELS[effectiveSelected]} 有误。可重做本题或查看解析。
                </strong>
              </span>
            )
          ) : canRevealAnswerKey ? (
            <span>
              <strong>
                未作答：本题正确答案为 {OPTION_LABELS[question.answerIndex]}。
              </strong>
            </span>
          ) : (
            <span>
              <strong>未作答：闭卷模式下暂不显示答案，可先补思再点击「展开答案与逐项解析」。</strong>
            </span>
          )}
        </div>
      )}

      {revealCorrectness && closedBookMode && (
        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="btn-secondary"
            style={{ minHeight: 34, padding: '6px 14px', fontSize: 13 }}
            onClick={() => setShowExplanation((prev) => !prev)}
          >
            {showExplanation ? <EyeOff size={14} /> : <Eye size={14} />}
            {showExplanation ? '收起答案与逐项解析' : '展开答案与逐项解析'}
          </button>
        </div>
      )}

      {canShowExplanation && (
        <div className="sync-section-card" style={{ marginTop: 12, marginBottom: 0 }}>
          <div style={{ fontSize: 14.5, lineHeight: 1.7, color: 'var(--ink)', marginBottom: 10 }}>
            <strong>总解析（正解 {OPTION_LABELS[question.answerIndex]}）：</strong>
            {question.explanation}
          </div>

          {question.optionExplanations && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--muted)' }}>
                逐项解析：
              </div>
              {question.optionExplanations.map((optNote, idx) => {
                const isAnswer = idx === question.answerIndex;
                const isChosen = effectiveSelected === idx;
                return (
                  <div
                    key={idx}
                    style={{
                      fontSize: 13.5,
                      lineHeight: 1.6,
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-sm)',
                      border: `1px solid ${
                        isAnswer ? 'var(--success)' : isChosen ? 'var(--danger)' : 'var(--line)'
                      }`,
                      backgroundColor: isAnswer
                        ? 'var(--success-bg)'
                        : isChosen
                          ? 'var(--danger-bg)'
                          : 'var(--bg-elevated)',
                    }}
                  >
                    <strong className="mono-num" style={{ marginRight: 6 }}>
                      {OPTION_LABELS[idx]}
                    </strong>
                    <span>{optNote}</span>
                  </div>
                );
              })}
            </div>
          )}

          {question.pitfall && (
            <div className="hint-list" style={{ marginTop: 10 }}>
              <strong>闭卷易错点：</strong>
              {question.pitfall}
            </div>
          )}
        </div>
      )}

      {(!mockMode || submitted) && (onSetStatus || onResetAttempt) && (
        <div className="quiz-actions-row">
          {!mockMode && hasAnswered && onResetAttempt ? (
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 32, padding: '4px 10px', fontSize: 13 }}
              onClick={resetAttempt}
            >
              <RotateCcw size={13} /> 重做本题
            </button>
          ) : (
            <span />
          )}

          {onSetStatus && <QuestionStatusActions record={record} onSetStatus={onSetStatus} onSetMistakeBook={onSetMistakeBook} />}
        </div>
      )}
    </article>
  );
});
