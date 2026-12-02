import { estimateDisplayWidth } from '../../engine/format';
import { Fragment, useEffect, useRef, useState } from 'react';
import { CheckCircle2, HelpCircle, RotateCcw, Sparkles, TerminalSquare } from 'lucide-react';
import type { CodeFillExercise } from '../../types';

interface CodeFillCardProps {
  exercise: CodeFillExercise;
  completed?: boolean;
  closedBookMode?: boolean;
  onComplete?: (exerciseId: string) => void;
}

const CPP_TOKEN_RE =
  /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|->\*|::|->|<=|>=|==|!=|&&|\|\||<<|>>|\+\+|--|\+=|-=|\*=|\/=|%=|\.\*|[A-Za-z_]\w*|\d+(?:\.\d+)?[uUlLfF]*|[^\s]/g;

/** Tokenize C++/SQL snippets so formatting whitespace is ignored while split multi-char operators are rejected. */
export function normalizeCppSnippet(input: string): string {
  const tokens = input.trim().match(CPP_TOKEN_RE);
  return tokens ? tokens.join('\u001F') : '';
}

export function isBlankAnswerCorrect(
  value: string,
  answer: string,
  acceptable?: string[]
): boolean {
  const norm = normalizeCppSnippet(value);
  if (!norm) return false;
  const candidates = [answer, ...(acceptable ?? [])];
  return candidates.some((candidate) => normalizeCppSnippet(candidate) === norm);
}

export function CodeFillCard({
  exercise,
  completed = false,
  closedBookMode = false,
  onComplete,
}: CodeFillCardProps) {
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [autoFilled, setAutoFilled] = useState(false);
  const prevClosedBook = useRef(closedBookMode);

  useEffect(() => {
    setInputs({});
    setChecked(false);
    setShowHint(false);
    setRevealed(false);
    setAutoFilled(false);
  }, [exercise.id]);

  useEffect(() => {
    const justEnabled = !prevClosedBook.current && closedBookMode;
    prevClosedBook.current = closedBookMode;
    if (justEnabled) {
      setShowHint(false);
      setRevealed(false);
      if (autoFilled) {
        setInputs({});
        setChecked(false);
        setAutoFilled(false);
      }
    }
  }, [closedBookMode, autoFilled]);

  const blankMap = new Map(exercise.blanks.map((b) => [b.id, b]));
  const segments = exercise.codeTemplate.split(/(\{\{\w+\}\})/g);

  const allCorrect = exercise.blanks.every((b) =>
    isBlankAnswerCorrect(inputs[b.id] ?? '', b.answer, b.acceptableAnswers)
  );

  const handleCheck = () => {
    setChecked(true);
    if (allCorrect) {
      if (!closedBookMode) {
        setRevealed(true);
      }
      onComplete?.(exercise.id);
    }
  };

  const handleAutoFill = () => {
    const filled: Record<string, string> = {};
    for (const b of exercise.blanks) {
      filled[b.id] = b.answer;
    }
    setInputs(filled);
    setChecked(true);
    setRevealed(true);
    setAutoFilled(true);
    onComplete?.(exercise.id);
  };

  const handleReset = () => {
    setInputs({});
    setChecked(false);
    setRevealed(false);
    setShowHint(false);
    setAutoFilled(false);
  };

  return (
    <div className="code-fill-card">
      <div className="code-fill-head">
        <div className="code-fill-title">
          <TerminalSquare size={17} strokeWidth={1.6} color="var(--accent)" />
          <span>{exercise.title}</span>
        </div>
        {(completed || (checked && allCorrect)) && (
          <span className="tag-pill is-success">
            <CheckCircle2 size={13} /> 已过关
          </span>
        )}
      </div>

      <p className="code-fill-prompt">{exercise.prompt}</p>

      <div className="code-fill-pre">
        {segments.map((seg, idx) => {
          const m = seg.match(/^\{\{(\w+)\}\}$/);
          if (!m) return <Fragment key={idx}>{seg}</Fragment>;
          const blankId = m[1];
          const blank = blankMap.get(blankId);
          if (!blank) return <Fragment key={idx}>{seg}</Fragment>;

          const val = inputs[blankId] ?? '';
          const ok = checked
            ? isBlankAnswerCorrect(val, blank.answer, blank.acceptableAnswers)
            : false;
          const statusClass = checked ? (ok ? 'is-correct' : 'is-wrong') : '';
          const placeholderText = closedBookMode
            ? `空 ${blankId}`
            : (blank.placeholder ?? blankId);
          const charWidth = Math.max(
            estimateDisplayWidth(blank.answer) + 3,
            estimateDisplayWidth(placeholderText) + 3,
            10
          );

          return (
            <input
              key={`${blankId}-${idx}`}
              type="text"
              className={`blank-input ${statusClass}`}
              style={{ width: `calc(${Math.min(charWidth, 44)}ch + 5px)` }}
              value={val}
              placeholder={placeholderText}
              aria-label={placeholderText}
              onChange={(e) => {
                const nextVal = e.target.value;
                setInputs((prev) => ({ ...prev, [blankId]: nextVal }));
                if (autoFilled) setAutoFilled(false);
                if (checked) setChecked(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleCheck();
                }
              }}
            />
          );
        })}
      </div>

      <div className="code-fill-actions">
        <button
          type="button"
          className="btn-primary"
          style={{ minHeight: 36, padding: '7px 16px', fontSize: 13.5 }}
          onClick={handleCheck}
        >
          检验答案
        </button>
        <button
          type="button"
          className="btn-secondary"
          style={{ minHeight: 36, padding: '7px 14px', fontSize: 13.5 }}
          onClick={() => setShowHint((h) => !h)}
        >
          <HelpCircle size={14} /> {showHint ? '收起提示' : '看提示'}
        </button>
        {!closedBookMode || (checked && !allCorrect) ? (
          <button
            type="button"
            className="btn-secondary"
            style={{ minHeight: 36, padding: '7px 14px', fontSize: 13.5 }}
            onClick={handleAutoFill}
          >
            <Sparkles size={14} /> 一键填充答案
          </button>
        ) : (
          <button
            type="button"
            className="btn-secondary"
            style={{ minHeight: 36, padding: '7px 14px', fontSize: 13.5 }}
            onClick={handleAutoFill}
          >
            <Sparkles size={14} /> 揭晓并填充答案
          </button>
        )}
        <button
          type="button"
          className="btn-ghost"
          style={{ minHeight: 36, padding: '7px 12px', fontSize: 13.5 }}
          onClick={handleReset}
        >
          <RotateCcw size={14} /> 重置
        </button>
      </div>

      {showHint && (
        <div className="hint-list">
          {exercise.blanks.map((b, idx) => (
            <div key={b.id}>
              <strong>空 {idx + 1}：</strong>
              {b.hint}
            </div>
          ))}
        </div>
      )}

      {checked && !allCorrect && (
        <div className="feedback-banner is-error">
          标红空位还需微调（请注意多字符运算符如 <code>&lt;=</code>、<code>-&gt;</code>、<code>::</code> 之间不可拆开空格；可点击“看提示”或填充答案核对解析）。
        </div>
      )}

      {checked && allCorrect && closedBookMode && !revealed && (
        <div className="feedback-banner is-success">
          <span>检验通过！闭卷模式下默认折起文字解析。</span>
          <button
            type="button"
            className="btn-ghost"
            style={{ minHeight: 28, padding: '2px 10px', marginLeft: 8, fontSize: 13 }}
            onClick={() => setRevealed(true)}
          >
            展开解析
          </button>
        </div>
      )}

      {revealed && (
        <div className="feedback-banner is-success">
          <strong>解析：</strong>
          {exercise.explanation}
        </div>
      )}
    </div>
  );
}
