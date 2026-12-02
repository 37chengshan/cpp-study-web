import { SegmentedTabs } from '../components/common/SegmentedTabs';
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, ChevronsDownUp, ChevronsUpDown, FileSpreadsheet } from 'lucide-react';
import { ChapterAccordionCard } from '../components/study';
import { ExamCountdown } from '../components/common/ExamCountdown';
import { CHAPTERS } from '../data/chapters';
import { ALL_QUESTIONS } from '../data/questions';
import { ROADMAP_DAYS } from '../data/roadmap';
import { getMistakeQueue } from '../engine';
import { useStudyStore } from '../store';
import { useRevealBatch } from '../utils/motion';
import type { ChapterId } from '../types';

type ChapterFilterMode = 'all' | 'core' | 'compact';

const RESUMABLE_PREFIXES = ['/study', '/labs', '/quiz', '/mistakes', '/mock', '/roadmap'];
const FIRST_STUDY_PATH = `/study/${CHAPTERS[0].id}/${CHAPTERS[0].sections[0].id}`;

export function HomePage() {
  const { state } = useStudyStore();
  const navigate = useNavigate();

  const [expandedIds, setExpandedIds] = useState<ChapterId[]>(['ch01']);
  const [filterMode, setFilterMode] = useState<ChapterFilterMode>('all');

  const totalSections = useMemo(
    () => CHAPTERS.reduce((sum, ch) => sum + ch.sections.length, 0),
    []
  );

  const validSectionIds = useMemo(
    () => new Set(CHAPTERS.flatMap((ch) => ch.sections.map((s) => s.id))),
    []
  );

  const completedSectionCount = state.completedSectionIds.filter((id) =>
    validSectionIds.has(id)
  ).length;

  const masteredCount = useMemo(
    () =>
      ALL_QUESTIONS.filter(
        (q) => state.questionRecords[q.id]?.status === 'mastered'
      ).length,
    [state.questionRecords]
  );

  const mistakeCount = useMemo(
    () => getMistakeQueue(ALL_QUESTIONS, state.questionRecords).length,
    [state.questionRecords]
  );

  const resumePath =
    state.lastVisitedPath &&
    RESUMABLE_PREFIXES.some((prefix) => state.lastVisitedPath?.startsWith(prefix))
      ? state.lastVisitedPath
      : FIRST_STUDY_PATH;

  const hasVisitedBefore = resumePath !== FIRST_STUDY_PATH || completedSectionCount > 0;

  const filteredChapters = useMemo(() => {
    if (filterMode === 'core') {
      return CHAPTERS.filter((ch) => ch.mode === 'core' || ch.mode === 'mixed');
    }
    if (filterMode === 'compact') {
      return CHAPTERS.filter((ch) => ch.mode === 'compact' || ch.mode === 'mixed');
    }
    return CHAPTERS;
  }, [filterMode]);

  const allExpanded =
    filteredChapters.length > 0 &&
    filteredChapters.every((ch) => expandedIds.includes(ch.id));

  const toggleChapter = (id: ChapterId) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAllVisible = () => {
    if (allExpanded) {
      const hiddenSet = new Set(filteredChapters.map((c) => c.id));
      setExpandedIds((prev) => prev.filter((id) => !hiddenSet.has(id)));
    } else {
      setExpandedIds((prev) => [
        ...new Set([...prev, ...filteredChapters.map((c) => c.id)]),
      ]);
    }
  };

  const completedDaysSet = useMemo(
    () => new Set(state.completedDays),
    [state.completedDays]
  );

  const pageRef = useRef<HTMLElement>(null);
  useRevealBatch(pageRef, ".chapter-card, .roadmap-tile", [filterMode]);

  return (
    <main className="page-wide" ref={pageRef}>
      {/* First-Fold Hero */}
      <section className="home-hero" aria-label="备考工作台概览">
        <div className="hero-layout">
          <div>
            <p className="hero-intro">测控软件设计基础 / C++ 闭卷复习</p>

            <h1 className="hero-title">
              <span className="keep-together">读懂机制，</span><span className="keep-together">写对 C++ 大题</span>
              <span className="hero-title-sub">
                从测控场景出发，沿着<span className="keep-together">机制、代码</span>与<span className="keep-together">采分点</span>练习
              </span>
            </h1>

            <p className="hero-desc">
              精读 12 章讲义，用代码微填空和 7 个交互实验拆懂难点，再用闭卷模拟卷检验手写能力。
            </p>

            <div className="hero-actions">
              <Link to={resumePath} className="btn-primary">
                {hasVisitedBefore ? '继续上次进度' : '开始第 1 章精读'}
                <ArrowRight size={15} />
              </Link>
              <Link to="/roadmap" className="btn-secondary">
                <CalendarDays size={15} /> 20 天复习路线
              </Link>
              <Link to="/mock" className="btn-ghost">
                <FileSpreadsheet size={15} /> 全真模拟卷
              </Link>
            </div>
          </div>

          <div className="hero-metrics is-home-metrics" aria-label="关键备考指标">
            <ExamCountdown compact />

            <div className="metric-item">
              <div className="metric-num tabular-num">
                {completedSectionCount}
                <span className="metric-unit">/ {totalSections}</span>
              </div>
              <div className="metric-label">小节精读完成</div>
            </div>

            <div className="metric-item">
              <div className="metric-num tabular-num">
                {masteredCount}
                <span className="metric-unit">/ {ALL_QUESTIONS.length}</span>
              </div>
              <div className="metric-label">题库掌握（含 62 原题）</div>
            </div>

            <div className="metric-item">
              <div className="metric-num tabular-num">
                {mistakeCount}
                <span className="metric-unit">题</span>
              </div>
              <div className="metric-label">错题与待复习</div>
            </div>
          </div>
        </div>
      </section>

      {/* 20-Day Roadmap Strip */}
      <section className="section-band" aria-label="20 天复习进度条">
        <div className="band-header">
          <div>
            <h2 className="band-title">20 天分阶段备考路线</h2>
            <p className="band-meta" style={{ margin: '4px 0 0' }}>
              前 12 天逐章过关，第 13–16 天专题攻坚手写大题，第 17–20 天限时模考与错题清零（已完成 {state.completedDays.length}/20 天）
            </p>
          </div>
          <Link to="/roadmap" className="btn-secondary" style={{ minHeight: 36, padding: '7px 14px', fontSize: 13.5 }}>
            查看 20 天冲刺详情 <ArrowRight size={14} />
          </Link>
        </div>

        <div className="roadmap-strip">
          {ROADMAP_DAYS.map((item) => {
            const done = completedDaysSet.has(item.day);
            return (
              <button
                key={item.day}
                type="button"
                className={`roadmap-tile ${done ? 'is-done' : ''}`}
                onClick={() => navigate(`/roadmap?day=${item.day}`)}
              >
                <span className="roadmap-day-tag">
                  Day {String(item.day).padStart(2, '0')} · {item.phaseLabel}
                </span>
                <span className="roadmap-tile-title">{item.title}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Unified Chapter -> Section Accordion List */}
      <section className="section-band" aria-label="12 章课程大纲">
        <div className="band-header">
          <div>
            <h2 className="band-title">12 章课程目录（章 → 节展开直达）</h2>
            <p className="band-meta" style={{ margin: '4px 0 0' }}>
              已按期末题型拆分「核心深学」与「高频精简速记」，点击任意章卡片展开对应小节。
            </p>
          </div>

          <SegmentedTabs style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <button
              type="button"
              className={`lab-tab-btn ${filterMode === 'all' ? 'is-active' : ''}`}
              onClick={() => setFilterMode('all')}
            >
              全部 12 章
            </button>
            <button
              type="button"
              className={`lab-tab-btn ${filterMode === 'core' ? 'is-active' : ''}`}
              onClick={() => setFilterMode('core')}
            >
              含核心深学
            </button>
            <button
              type="button"
              className={`lab-tab-btn ${filterMode === 'compact' ? 'is-active' : ''}`}
              onClick={() => setFilterMode('compact')}
            >
              含高频精简
            </button>
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 34, padding: '6px 12px', fontSize: 13 }}
              onClick={toggleAllVisible}
            >
              {allExpanded ? <ChevronsDownUp size={14} /> : <ChevronsUpDown size={14} />}
              {allExpanded ? '收起全部' : '展开全部'}
            </button>
          </SegmentedTabs>
        </div>

        <div className="chapter-list">
          {filteredChapters.map((chapter) => (
            <ChapterAccordionCard
              key={chapter.id}
              chapter={chapter}
              expanded={expandedIds.includes(chapter.id)}
              onToggle={() => toggleChapter(chapter.id)}
              completedSectionIds={state.completedSectionIds}
              onSelectSection={(chId, secId) => navigate(`/study/${chId}/${secId}`)}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
