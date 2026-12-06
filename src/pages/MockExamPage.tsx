import { ModuleTitle, type TitleSegment } from '../components/common/ModuleTitle';
import { SegmentedTabs } from '../components/common/SegmentedTabs';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  FileCheck2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { ChoiceQuestionCard, CodingQuestionCard } from '../components/quiz';
import { gradeChoiceQuestion, scoreCodingRubric } from '../engine';
import { useStudyStore } from '../store';
import type {
  ChoiceQuestion,
  CodingQuestion,
  MockExamAttempt,
  MockExamPaper,
  QuestionMasteryStatus,
  QuestionProgressRecord,
} from '../types';

const MOCK_TITLE_SEGMENTS: TitleSegment[] = [
  { text: '闭卷全真' },
  { text: '模拟卷大厅', em: true },
];

type ExamPhase = 'select' | 'taking' | 'grading' | 'summary';

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function scrollPageTop(): void {
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
}

export function MockExamPage({ bank }: { bank: typeof import('../data/questions') }) {
  const { getMockPaperById, getQuestionById, MOCK_PAPERS } = bank;
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    state,
    recordChoiceAnswer,
    saveCodingDraft,
    recordCodingEvaluation,
    setMistakeBook,
    setQuestionStatus,
    recordMockExamAttempt,
  } = useStudyStore();

  const [phase, setPhase] = useState<ExamPhase>('select');
  const [examNonce, setExamNonce] = useState(1);
  const [activePaper, setActivePaper] = useState<MockExamPaper | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(120 * 60);
  const [paused, setPaused] = useState(false);

  // Per-exam isolated state so historical quiz drafts/evaluations never leak into fresh mock exams.
  const [choiceSelections, setChoiceSelections] = useState<Record<string, number>>({});
  const [choiceOnlyWrong, setChoiceOnlyWrong] = useState(false);
  const [sessionDrafts, setSessionDrafts] = useState<Record<string, string>>({});
  const [sessionRubrics, setSessionRubrics] = useState<Record<string, string[]>>({});
  const [sessionChoiceOverrides, setSessionChoiceOverrides] = useState<
    Record<string, QuestionMasteryStatus>
  >({});
  const [sessionCodingOverrides, setSessionCodingOverrides] = useState<
    Record<string, Exclude<QuestionMasteryStatus, 'unseen'>>
  >({});
  const [gradedCodingIds, setGradedCodingIds] = useState<Set<string>>(new Set());
  const [summaryAttempt, setSummaryAttempt] = useState<MockExamAttempt | null>(null);

  const urlPaperParam = searchParams.get('paper');

  const activeChoices = useMemo(() => {
    if (!activePaper) return [];
    return activePaper.choiceIds
      .map((id) => getQuestionById(id))
      .filter((q): q is ChoiceQuestion => q?.type === 'choice');
  }, [activePaper, getQuestionById]);

  const activeCodings = useMemo(() => {
    if (!activePaper) return [];
    return activePaper.codingIds
      .map((id) => getQuestionById(id))
      .filter((q): q is CodingQuestion => q?.type === 'coding');
  }, [activePaper, getQuestionById]);

  useEffect(() => {
    if (phase !== 'taking' || paused) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((sec) => (sec <= 1 ? 0 : sec - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, paused]);

  const startExam = (paper: MockExamPaper) => {
    setExamNonce((n) => n + 1);
    setActivePaper(paper);
    setRemainingSeconds(paper.durationMinutes * 60);
    setPaused(false);
    setChoiceSelections({});
    setChoiceOnlyWrong(false);
    setSessionDrafts({});
    setSessionRubrics({});
    setSessionChoiceOverrides({});
    setSessionCodingOverrides({});
    setGradedCodingIds(new Set());
    setSummaryAttempt(null);
    setPhase('taking');
    scrollPageTop();
  };

  const submitToGrading = useCallback(() => {
    if (!activePaper) return;
    setPaused(true);
    setPhase('grading');
    scrollPageTop();
  }, [activePaper]);

  // Auto-submit if countdown hits zero while actively taking exam
  useEffect(() => {
    if (phase === 'taking' && remainingSeconds === 0 && activePaper) {
      submitToGrading();
    }
  }, [phase, remainingSeconds, activePaper, submitToGrading]);

  const choiceSummary = useMemo(() => {
    if (!activePaper) return { earned: 0, total: 30, correctCount: 0, wrongIds: [] as string[] };
    let correctCount = 0;
    const wrongIds: string[] = [];
    for (const q of activeChoices) {
      const chosen = choiceSelections[q.id];
      if (chosen !== undefined && gradeChoiceQuestion(q, chosen).correct) {
        correctCount++;
      } else {
        wrongIds.push(q.id);
      }
    }
    return {
      earned: correctCount * activePaper.choicePointsEach,
      total: activeChoices.length * activePaper.choicePointsEach,
      correctCount,
      wrongIds,
    };
  }, [activePaper, activeChoices, choiceSelections]);

  const codingSummary = useMemo(() => {
    let earned = 0;
    let total = 0;
    const nonMasteredIds: string[] = [];

    for (const q of activeCodings) {
      const checkedIds = sessionRubrics[q.id] ?? [];
      const res = scoreCodingRubric(q, checkedIds);
      earned += res.earnedPoints;
      total += res.totalPoints;
      const effectiveStatus = gradedCodingIds.has(q.id)
        ? (sessionCodingOverrides[q.id] ?? res.recommendedStatus)
        : 'mistake';
      if (effectiveStatus !== 'mastered') {
        nonMasteredIds.push(q.id);
      }
    }

    return { earned, total, nonMasteredIds };
  }, [activeCodings, sessionRubrics, gradedCodingIds, sessionCodingOverrides]);

  const buildSessionChoiceRecord = (q: ChoiceQuestion): QuestionProgressRecord | undefined => {
    const chosen = choiceSelections[q.id];
    const override = sessionChoiceOverrides[q.id];
    const status: QuestionMasteryStatus =
      override ??
      (chosen !== undefined
        ? gradeChoiceQuestion(q, chosen).recommendedStatus
        : 'mistake');
    return {
      status,
      wrongCount: status === 'mistake' ? 1 : 0,
      lastSelectedOption: chosen,
      lastAnsweredAt: new Date().toISOString(),
    };
  };

  const buildSessionCodingRecord = (q: CodingQuestion): QuestionProgressRecord => {
    const draft = sessionDrafts[q.id] ?? '';
    const checkedIds = sessionRubrics[q.id] ?? [];
    const res = scoreCodingRubric(q, checkedIds);
    const status: QuestionMasteryStatus = gradedCodingIds.has(q.id)
      ? (sessionCodingOverrides[q.id] ?? res.recommendedStatus)
      : 'unseen';
    return {
      status,
      wrongCount: status === 'mistake' ? 1 : 0,
      lastDraft: draft,
      checkedRubricIds: checkedIds,
      lastAnsweredAt: new Date().toISOString(),
    };
  };

  const handleArchiveAttempt = () => {
    if (!activePaper) return;
    const elapsedSeconds = Math.max(
      1,
      activePaper.durationMinutes * 60 - remainingSeconds
    );
    const mistakeQuestionIds: string[] = [];

    for (const q of activeChoices) {
      const chosen = choiceSelections[q.id];
      const override = sessionChoiceOverrides[q.id];
      let finalStatus: QuestionMasteryStatus;
      if (chosen !== undefined) {
        const res = recordChoiceAnswer(q, chosen, { silent: true });
        finalStatus = override ?? res.status;
        if (override && override !== res.status) {
          setQuestionStatus(q.id, override);
        }
      } else {
        finalStatus = override ?? 'mistake';
        setQuestionStatus(q.id, finalStatus);
      }
      if (finalStatus === 'mistake' || finalStatus === 'review') {
        setMistakeBook(q.id, true, { silent: true });
        mistakeQuestionIds.push(q.id);
      }
    }

    for (const q of activeCodings) {
      const draft = sessionDrafts[q.id] ?? '';
      if (draft.length > 0) {
        saveCodingDraft(q.id, draft);
      }
      const checkedIds = sessionRubrics[q.id] ?? [];
      const override = sessionCodingOverrides[q.id];
      const res = recordCodingEvaluation(q, checkedIds, override, { countAttempt: true, silent: true });
      const finalStatus = override ?? res.recommendedStatus;
      if (finalStatus === 'mistake' || finalStatus === 'review') {
        setMistakeBook(q.id, true, { silent: true });
        mistakeQuestionIds.push(q.id);
      }
    }

    const attempt = recordMockExamAttempt({
      paperId: activePaper.id,
      elapsedSeconds,
      choiceEarned: choiceSummary.earned,
      choiceTotal: choiceSummary.total,
      codingEarned: codingSummary.earned,
      codingTotal: codingSummary.total,
      totalEarned: choiceSummary.earned + codingSummary.earned,
      totalPoints: choiceSummary.total + codingSummary.total,
      mistakeQuestionIds: [...new Set(mistakeQuestionIds)],
    });

    setSummaryAttempt(attempt);
    setPhase('summary');
    scrollPageTop();
  };

  if (phase === 'select' || !activePaper) {
    return (
      <main className="page-wide">
        <div className="band-header">
          <div>
            <ModuleTitle
              variant="mock"
              style={{ fontSize: 34, lineHeight: 1.25 }}
              segments={MOCK_TITLE_SEGMENTS}
            />
            <p style={{ margin: '8px 0 0', color: 'var(--muted)', maxWidth: '64ch' }}>
              严格按期末题型结构组卷：15 道闭卷概念/读程序选择（30 分）+ 6 道手写 C++/SQL 大题（70 分），120 分钟计时。每场开考独立隔离草稿，交卷归档后将失分与未答题目同步写入错题本。
            </p>
          </div>
        </div>

        <SegmentedTabs role="group" aria-label="选择模拟卷">
          <button type="button" className={`lab-tab-btn ${!getMockPaperById(urlPaperParam ?? '') ? 'is-active' : ''}`} aria-pressed={!getMockPaperById(urlPaperParam ?? '')} onClick={() => setSearchParams({})}>全部试卷</button>
          {MOCK_PAPERS.map((paper) => (
            <button type="button" key={paper.id} className={`lab-tab-btn ${urlPaperParam === paper.id ? 'is-active' : ''}`} aria-pressed={urlPaperParam === paper.id} onClick={() => setSearchParams({ paper: paper.id })}>
              {paper.title}
            </button>
          ))}
        </SegmentedTabs>
        <div
          className="hub-selector-grid"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))' }}
        >
          {MOCK_PAPERS.filter((paper) => !getMockPaperById(urlPaperParam ?? '') || paper.id === urlPaperParam).map((paper) => {
            const isHighlighted = urlPaperParam === paper.id;
            return (
              <section
                key={paper.id}
                className={`quiz-card ${isHighlighted ? 'is-selected' : ''}`}
                style={{ marginBottom: 0, borderColor: isHighlighted ? 'var(--accent)' : undefined }}
              >
                <div className="quiz-card-head">
                  <span className="tag-pill is-accent mono-num">
                    {paper.durationMinutes} 分钟 · 满分 {paper.totalPoints} 分
                  </span>
                  <span className="tag-pill mono-num">
                    {paper.choiceIds.length} 选择 + {paper.codingIds.length} 大题
                  </span>
                </div>

                <h2 style={{ fontSize: 24, marginBottom: 6 }}>{paper.title}</h2>
                <p style={{ color: 'var(--muted)', fontSize: 14.5, marginBottom: 18 }}>
                  {paper.subtitle}
                </p>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => startExam(paper)}
                >
                  开始闭卷计时模考 <ArrowRight size={15} />
                </button>
              </section>
            );
          })}
        </div>

        {state.mockExamHistory.length > 0 && (
          <section style={{ marginTop: 32 }} aria-label="历史模拟成绩">
            <h2 style={{ fontSize: 22, marginBottom: 12 }}>历史模拟卷成绩记录</h2>
            <div className="table-wrap">
              <table className="study-table">
                <thead>
                  <tr>
                    <th>试卷</th>
                    <th>交卷时间</th>
                    <th>选择得分</th>
                    <th>大题自评</th>
                    <th>总分</th>
                    <th>用时</th>
                    <th>待复盘题数</th>
                  </tr>
                </thead>
                <tbody>
                  {state.mockExamHistory.map((item) => {
                    const paper = getMockPaperById(item.paperId);
                    return (
                      <tr key={item.id}>
                        <td>{paper?.title ?? item.paperId}</td>
                        <td className="mono-num">
                          {new Date(item.submittedAt).toLocaleString('zh-CN')}
                        </td>
                        <td className="mono-num">
                          {item.choiceEarned} / {item.choiceTotal}
                        </td>
                        <td className="mono-num">
                          {item.codingEarned} / {item.codingTotal}
                        </td>
                        <td className="mono-num" style={{ fontWeight: 500, color: 'var(--accent)' }}>
                          {item.totalEarned} / {item.totalPoints}
                        </td>
                        <td className="mono-num">
                          {Math.max(1, Math.round(item.elapsedSeconds / 60))} 分钟
                        </td>
                        <td className="mono-num">{item.mistakeQuestionIds.length} 题</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    );
  }

  if (phase === 'taking') {
    const answeredChoicesCount = activeChoices.filter(
      (q) => choiceSelections[q.id] !== undefined
    ).length;
    const draftedCodingsCount = activeCodings.filter(
      (q) => (sessionDrafts[q.id] ?? '').trim().length > 0
    ).length;
    const isLowTime = remainingSeconds <= 600;

    return (
      <main className="page-wide">
        <div className="mock-sticky-bar">
          <div>
            <strong style={{ fontFamily: 'var(--serif)', fontSize: 18 }}>
              {activePaper.title}
            </strong>
            <div style={{ fontSize: 13, color: 'var(--muted)' }}>
              选择题已选 <span className="mono-num">{answeredChoicesCount}/{activeChoices.length}</span> ·
              编程已写草稿 <span className="mono-num">{draftedCodingsCount}/{activeCodings.length}</span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className={`tag-pill mono-num ${isLowTime ? 'is-danger' : 'is-accent'}`}>
              <Clock size={13} /> {formatCountdown(remainingSeconds)}
            </span>

            <button
              type="button"
              className="btn-secondary"
              style={{ minHeight: 34, padding: '6px 12px', fontSize: 13 }}
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? <Play size={13} /> : <Pause size={13} />}
              {paused ? '继续计时' : '暂停'}
            </button>

            <button
              type="button"
              className="btn-primary"
              style={{ minHeight: 36, padding: '7px 16px', fontSize: 13.5 }}
              onClick={submitToGrading}
            >
              <FileCheck2 size={14} /> 交卷并核分
            </button>

            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 34, padding: '6px 10px', fontSize: 13 }}
              onClick={() => {
                setPhase('select');
                setSearchParams({});
              }}
            >
              退出本次模考
            </button>
          </div>
        </div>

        <section aria-label="第一部分：选择题">
          <h2 style={{ fontSize: 23, marginBottom: 14 }}>
            第一部分：闭卷选择题（共 {activeChoices.length} 题，每题{' '}
            {activePaper.choicePointsEach} 分，共{' '}
            {activeChoices.length * activePaper.choicePointsEach} 分）
          </h2>
          {activeChoices.map((q) => (
            <ChoiceQuestionCard
              key={`${examNonce}-${q.id}`}
              question={q}
              closedBookMode={true}
              mockMode={true}
              submitted={false}
              selectedOption={choiceSelections[q.id]}
              onAnswer={(idx) =>
                setChoiceSelections((prev) => ({ ...prev, [q.id]: idx }))
              }
            />
          ))}
        </section>

        <section aria-label="第二部分：手写编程实现大题" style={{ marginTop: 32 }}>
          <h2 style={{ fontSize: 23, marginBottom: 14 }}>
            第二部分：闭卷手写程序实现（共 {activeCodings.length} 题，共 70 分）
          </h2>
          {activeCodings.map((q) => (
            <CodingQuestionCard
              key={`${examNonce}-${q.id}`}
              question={q}
              record={buildSessionCodingRecord(q)}
              closedBookMode={true}
              mockMode={true}
              onSaveDraft={(draft) =>
                setSessionDrafts((prev) => ({ ...prev, [q.id]: draft }))
              }
              onEvaluate={(checkedIds) => scoreCodingRubric(q, checkedIds)}
            />
          ))}
        </section>
      </main>
    );
  }

  if (phase === 'grading') {
    const displayedChoices = choiceOnlyWrong
      ? activeChoices.filter((q) => choiceSummary.wrongIds.includes(q.id))
      : activeChoices;

    return (
      <main className="page-wide">
        <div className="mock-sticky-bar">
          <div>
            <strong style={{ fontFamily: 'var(--serif)', fontSize: 18 }}>
              {activePaper.title} · 交卷核分与采分自评
            </strong>
            <div style={{ fontSize: 13, color: 'var(--muted)' }}>
              客观题 <span className="mono-num">{choiceSummary.earned}/{choiceSummary.total}</span> 分 ·
              大题自评 <span className="mono-num">{codingSummary.earned}/{codingSummary.total}</span> 分（已核 {gradedCodingIds.size}/{activeCodings.length} 题）
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="tag-pill is-accent mono-num">
              实时总分：{choiceSummary.earned + codingSummary.earned} /{' '}
              {choiceSummary.total + codingSummary.total}
            </span>
            <button
              type="button"
              className="btn-primary"
              style={{ minHeight: 36, padding: '7px 16px', fontSize: 13.5 }}
              onClick={handleArchiveAttempt}
            >
              <Award size={14} /> 归档本次模考成绩
            </button>
          </div>
        </div>

        <section aria-label="选择题判分结果">
          <div className="band-header">
            <h2 style={{ fontSize: 22 }}>
              一、选择题自动判分（对 {choiceSummary.correctCount}/{activeChoices.length}，得{' '}
              {choiceSummary.earned}/{choiceSummary.total} 分）
            </h2>
            <button
              type="button"
              className={`lab-tab-btn ${choiceOnlyWrong ? 'is-active' : ''}`}
              onClick={() => setChoiceOnlyWrong((v) => !v)}
            >
              {choiceOnlyWrong
                ? '显示全部 15 道选择题'
                : `仅看错题与未答 (${choiceSummary.wrongIds.length})`}
            </button>
          </div>

          {displayedChoices.map((q) => (
            <ChoiceQuestionCard
              key={`${examNonce}-grade-${q.id}`}
              question={q}
              record={buildSessionChoiceRecord(q)}
              closedBookMode={state.closedBookMode}
              mockMode={true}
              submitted={true}
              selectedOption={choiceSelections[q.id]}
              onAnswer={() => {}}
              onSetStatus={(st) =>
                setSessionChoiceOverrides((prev) => ({ ...prev, [q.id]: st }))
              }
            />
          ))}
        </section>

        <section aria-label="编程大题采分自评" style={{ marginTop: 32 }}>
          <h2 style={{ fontSize: 22, marginBottom: 8 }}>
            二、编程大题逐条采分点自评（当前 {codingSummary.earned} /{' '}
            {codingSummary.total} 分）
          </h2>
          <p style={{ color: 'var(--muted)', fontSize: 14, marginBottom: 16 }}>
            展开每道大题的「对照答案与逐条采分自评」，勾选写对的步骤后点击“保存自评得分并自动归类”，最后点「归档本次模考成绩」一键入本。
          </p>

          {activeCodings.map((q) => (
            <CodingQuestionCard
              key={`${examNonce}-grade-${q.id}`}
              question={q}
              record={buildSessionCodingRecord(q)}
              closedBookMode={state.closedBookMode}
              mockMode={false}
              onSaveDraft={(draft) =>
                setSessionDrafts((prev) => ({ ...prev, [q.id]: draft }))
              }
              onEvaluate={(checkedIds, override) => {
                const res = scoreCodingRubric(q, checkedIds);
                setSessionRubrics((prev) => ({ ...prev, [q.id]: checkedIds }));
                setGradedCodingIds((prev) => new Set(prev).add(q.id));
                if (override) {
                  setSessionCodingOverrides((prev) => ({ ...prev, [q.id]: override }));
                }
                return res;
              }}
              onSetStatus={(st) => {
                if (st !== 'unseen') {
                  setSessionCodingOverrides((prev) => ({ ...prev, [q.id]: st }));
                  setGradedCodingIds((prev) => new Set(prev).add(q.id));
                }
              }}
            />
          ))}

          <div style={{ textAlign: 'center', marginTop: 24 }}>
            <button type="button" className="btn-primary" onClick={handleArchiveAttempt}>
              <Award size={15} /> 完成核分并归档本次成绩
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="page-measure">
      <section className="quiz-card" aria-label="模拟考成绩单">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <CheckCircle2 size={24} style={{ color: 'var(--success)' }} />
          <h1 style={{ fontSize: 30 }}>{activePaper.title} · 成绩已归档</h1>
        </div>
        <p style={{ color: 'var(--muted)', marginBottom: 18 }}>
          失分、未答与非完全掌握的题目已同步写入错题本与待复习队列，可直接前往二刷清零。
        </p>

        {summaryAttempt && (
          <div className="score-summary-grid">
            <div className="score-stat-card">
              <div className="metric-num tabular-num" style={{ color: 'var(--accent)' }}>
                {summaryAttempt.totalEarned}
                <span className="metric-unit">/ {summaryAttempt.totalPoints}</span>
              </div>
              <div className="metric-label">本卷总成绩</div>
            </div>
            <div className="score-stat-card">
              <div className="metric-num tabular-num">
                {summaryAttempt.choiceEarned}
                <span className="metric-unit">/ {summaryAttempt.choiceTotal}</span>
              </div>
              <div className="metric-label">选择题得分</div>
            </div>
            <div className="score-stat-card">
              <div className="metric-num tabular-num">
                {summaryAttempt.codingEarned}
                <span className="metric-unit">/ {summaryAttempt.codingTotal}</span>
              </div>
              <div className="metric-label">手写大题自评</div>
            </div>
            <div className="score-stat-card">
              <div className="metric-num tabular-num">
                {Math.max(1, Math.round(summaryAttempt.elapsedSeconds / 60))}
                <span className="metric-unit">分钟</span>
              </div>
              <div className="metric-label">实际答卷用时</div>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <Link
            to={
              summaryAttempt
                ? `/mistakes?attempt=${encodeURIComponent(summaryAttempt.id)}`
                : '/mistakes'
            }
            className="btn-primary"
          >
            前往错题本复盘 ({summaryAttempt?.mistakeQuestionIds.length ?? 0} 题){' '}
            <ArrowRight size={14} />
          </Link>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setPhase('select');
              setSearchParams({});
            }}
          >
            <RotateCcw size={14} /> 返回模拟卷大厅
          </button>
        </div>
      </section>
    </main>
  );
}
