import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  ChevronsDownUp,
  ChevronsUpDown,
  ClipboardCheck,
  FileSpreadsheet,
  FlaskConical,
} from 'lucide-react';
import { ExamCountdown } from '../components/common/ExamCountdown';
import { SegmentedTabs } from '../components/common/SegmentedTabs';
import {
  ChapterWeightChart,
  HeroParticleCanvas,
  PinyinHeading,
  ScrambleHeading,
  type ScrambleSegment,
} from '../components/home';
import { ChapterAccordionCard } from '../components/study';
import { CHAPTER_CATALOG } from '../data/chapterCatalog';
import { LABS_META } from '../data/labsMeta';
import {
  countCurrentMistakes, PPT_ORIGINAL_QUESTION_COUNT, TOTAL_QUESTION_COUNT, VALID_QUESTION_ID_SET,
} from '../data/questionCatalog';
import { ROADMAP_DAYS } from '../data/roadmap';
import { useStudyStore } from '../store';
import type { ChapterId } from '../types';
import { prefersReducedMotion, useRevealBatch } from '../utils/motion';
import { TWEAKS_EVENT } from '../utils/tweaks';

type ChapterFilterMode = 'all' | 'core' | 'compact';
type ChapterSortMode = 'order' | 'weight';
type GridColumns = 1 | 2;

const RESUMABLE_PREFIXES = ['/study', '/labs', '/quiz', '/mistakes', '/mock', '/roadmap'];
const FIRST_STUDY_PATH = `/study/${CHAPTER_CATALOG[0].id}/${CHAPTER_CATALOG[0].sections[0].id}`;
const CHART_SCRAMBLE_SEGMENTS: ScrambleSegment[] = [
  { text: '十二章里，考频的' },
  { text: '起伏', em: true },
  { text: '。' },
];
const MATRIX_SCRAMBLE_SEGMENTS: ScrambleSegment[] = [
  { text: '按权重重组，思路' },
  { text: '不会迷路', em: true },
  { text: '。' },
];
const SPRINT_SCRAMBLE_SEGMENTS: ScrambleSegment[] = [
  { text: '一天一关，稳稳' },
  { text: '推到交卷', em: true },
  { text: '。' },
];

export function HomePage() {
  const { state } = useStudyStore();
  const navigate = useNavigate();

  const [expandedIds, setExpandedIds] = useState<ChapterId[]>([]);
  const [filterMode, setFilterMode] = useState<ChapterFilterMode>('all');
  const [sortMode, setSortMode] = useState<ChapterSortMode>('order');
  const [columns, setColumns] = useState<GridColumns>(1);

  const pageRef = useRef<HTMLElement>(null);
  const chapterListRef = useRef<HTMLDivElement>(null);
  const flipRectsRef = useRef<Map<string, DOMRect>>(new Map());
  const activeFlipAnimsRef = useRef<Animation[]>([]);

  const cancelActiveFlips = () => {
    for (const anim of activeFlipAnimsRef.current) {
      try {
        anim.cancel();
      } catch {
        // Ignore already-finished animations.
      }
    }
    activeFlipAnimsRef.current = [];
  };

  useEffect(() => {
    const onMotionChange = () => {
      if (prefersReducedMotion()) {
        flipRectsRef.current = new Map();
        cancelActiveFlips();
      }
    };
    const mql = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    mql?.addEventListener('change', onMotionChange);
    window.addEventListener(TWEAKS_EVENT, onMotionChange);
    return () => {
      cancelActiveFlips();
      mql?.removeEventListener('change', onMotionChange);
      window.removeEventListener(TWEAKS_EVENT, onMotionChange);
    };
  }, []);

  const totalSections = useMemo(
    () => CHAPTER_CATALOG.reduce((sum, ch) => sum + ch.sections.length, 0),
    []
  );

  const validSectionIds = useMemo(
    () => new Set(CHAPTER_CATALOG.flatMap((ch) => ch.sections.map((s) => s.id))),
    []
  );

  const completedSectionCount = state.completedSectionIds.filter((id) =>
    validSectionIds.has(id)
  ).length;

  const masteredCount = useMemo(
    () =>
      Object.entries(state.questionRecords).filter(
        ([id, record]) => VALID_QUESTION_ID_SET.has(id) && record.status === 'mastered'
      ).length,
    [state.questionRecords]
  );

  const mistakeCount = useMemo(
    () => countCurrentMistakes(state.questionRecords),
    [state.questionRecords]
  );

  const resumePath =
    state.lastVisitedPath &&
    RESUMABLE_PREFIXES.some((prefix) => state.lastVisitedPath?.startsWith(prefix))
      ? state.lastVisitedPath
      : FIRST_STUDY_PATH;

  const hasVisitedBefore = resumePath !== FIRST_STUDY_PATH || completedSectionCount > 0;

  const filteredChapters = useMemo(() => {
    const base =
      filterMode === 'core'
        ? CHAPTER_CATALOG.filter((ch) => ch.mode === 'core' || ch.mode === 'mixed')
        : filterMode === 'compact'
          ? CHAPTER_CATALOG.filter((ch) => ch.mode === 'compact' || ch.mode === 'mixed')
          : [...CHAPTER_CATALOG];
    if (sortMode === 'weight') {
      return [...base].sort((a, b) => b.examWeight - a.examWeight || a.order - b.order);
    }
    return base;
  }, [filterMode, sortMode]);

  const captureFlipRects = () => {
    const container = chapterListRef.current;
    if (!container || prefersReducedMotion()) return;
    const map = new Map<string, DOMRect>();
    container.querySelectorAll<HTMLElement>('[data-flip-id]').forEach((el) => {
      const id = el.getAttribute('data-flip-id');
      if (id) map.set(id, el.getBoundingClientRect());
    });
    flipRectsRef.current = map;
  };

  useLayoutEffect(() => {
    const container = chapterListRef.current;
    const prev = flipRectsRef.current;
    flipRectsRef.current = new Map();
    if (!container || prev.size === 0 || prefersReducedMotion()) {
      cancelActiveFlips();
      return;
    }

    cancelActiveFlips();
    const created: Animation[] = [];
    const nodes = Array.from(container.querySelectorAll<HTMLElement>('[data-flip-id]'));
    nodes.forEach((el, idx) => {
      const id = el.getAttribute('data-flip-id');
      const first = id ? prev.get(id) : undefined;
      if (!first) {
        const anim = el.animate(
          [
            { opacity: 0, transform: 'translateY(12px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 360, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
        );
        created.push(anim);
        return;
      }
      const last = el.getBoundingClientRect();
      const dx = first.left - last.left;
      const dy = first.top - last.top;
      const sx = first.width / Math.max(1, last.width);
      const sy = first.height / Math.max(1, last.height);
      if (
        Math.abs(dx) < 1 &&
        Math.abs(dy) < 1 &&
        Math.abs(sx - 1) < 0.01 &&
        Math.abs(sy - 1) < 0.01
      ) {
        return;
      }
      const anim = el.animate(
        [
          {
            transformOrigin: '0 0',
            transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
          },
          { transformOrigin: '0 0', transform: 'none' },
        ],
        {
          duration: 560,
          easing: 'cubic-bezier(0.2, 0.9, 0.15, 1)',
          delay: Math.min(idx * 16, 160),
          fill: 'backwards',
        }
      );
      created.push(anim);
    });

    for (const anim of created) {
      const drop = () => {
        activeFlipAnimsRef.current = activeFlipAnimsRef.current.filter((a) => a !== anim);
      };
      anim.addEventListener('finish', drop, { once: true });
      anim.addEventListener('cancel', drop, { once: true });
    }
    activeFlipAnimsRef.current = created;
  }, [filterMode, sortMode, columns]);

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

  useRevealBatch(pageRef, '.roadmap-tile', [filterMode, sortMode]);

  return (
    <main className="page-wide editorial-home" ref={pageRef}>
      {/* 01 · Interactive Particle Editorial Hero */}
      <section className="editorial-hero" aria-label="备考工作台概览">
        <div className="editorial-masthead mono-num">
          <span className="editorial-masthead-title">
            <span className="editorial-dot" aria-hidden="true" />
            <span>《测控软件设计基础（C++）》闭卷备考</span>
          </span>
          <span className="editorial-masthead-mid">12 章精读 · 7 实验台 · {TOTAL_QUESTION_COUNT} 道题（{PPT_ORIGINAL_QUESTION_COUNT} 课件原题）</span>
        </div>

        <HeroParticleCanvas />

        <div className="editorial-hero-foot">
          <div className="editorial-idx" aria-hidden="true">
            01
          </div>
          <div className="editorial-hero-copy">
            <PinyinHeading
              className="hero-title editorial-hero-title"
              trailing={
                <span className="editorial-latin-sub">
                  Pointers, Memory, Polymorphism — every line on purpose.
                </span>
              }
            />

            <p className="hero-desc editorial-hero-desc">
              按闭卷权重重组 12 章讲义，把微填空、7 个动态工程实验与 {TOTAL_QUESTION_COUNT} 道题（含 {PPT_ORIGINAL_QUESTION_COUNT} 道课件原题）拉到台前练习。
            </p>

            <div className="hero-actions">
              <Link to={resumePath} className="btn-primary">
                {hasVisitedBefore ? '继续上次进度' : '开始第 1 章精读'}
                <ArrowRight size={15} />
              </Link>
              <Link to="/quiz" className="btn-secondary">
                <ClipboardCheck size={15} /> 刷题自测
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
                <span className="metric-unit">/ {TOTAL_QUESTION_COUNT}</span>
              </div>
              <div className="metric-label">题库掌握·{PPT_ORIGINAL_QUESTION_COUNT}原题</div>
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

      {/* 02 · Hand-Written SVG Weight & Mastery Curve */}
      <section className="editorial-section" aria-label="全书 12 章考频权重与掌握度曲线">
        <div className="editorial-sec-head">
          <div className="editorial-idx" aria-hidden="true">
            02
          </div>
          <div>
            <p className="editorial-kicker mono-num">SIGNAL · 手写 SVG 考情曲线</p>
            <ScrambleHeading
              className="editorial-sec-title"
              segments={CHART_SCRAMBLE_SEGMENTS}
            />
          </div>
          <p className="editorial-lede">
            逐章汇总闭卷考频星级与当前精读、刷题掌握度，悬停查看各章详情，点击节点直达对应章节精读。
          </p>
        </div>

        <ChapterWeightChart
          completedSectionIds={state.completedSectionIds}
          questionRecords={state.questionRecords}
          onSelectChapter={(chId, firstSecId) => navigate(`/study/${chId}/${firstSecId}`)}
        />
      </section>

      {/* 03 · FLIP Animated 12-Chapter Curriculum Matrix */}
      <section className="editorial-section" aria-label="12 章课程大纲">
        <div className="editorial-sec-head">
          <div className="editorial-idx" aria-hidden="true">
            03
          </div>
          <div>
            <p className="editorial-kicker mono-num">LAYOUT · FLIP 考纲矩阵</p>
            <ScrambleHeading
              className="editorial-sec-title"
              segments={MATRIX_SCRAMBLE_SEGMENTS}
            />
          </div>
          <p className="editorial-lede">
            支持按核心深学或高频精简筛选、按 5★ 考频置顶排序及切换分栏视图，展开任意章卡片即可直达小节与实验。
          </p>
        </div>

        <div className="editorial-grid-tools">
          <SegmentedTabs style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`lab-tab-btn ${filterMode === 'all' ? 'is-active' : ''}`}
              onClick={() => {
                captureFlipRects();
                setFilterMode('all');
              }}
            >
              全部 12 章
            </button>
            <button
              type="button"
              className={`lab-tab-btn ${filterMode === 'core' ? 'is-active' : ''}`}
              onClick={() => {
                captureFlipRects();
                setFilterMode('core');
              }}
            >
              含核心深学
            </button>
            <button
              type="button"
              className={`lab-tab-btn ${filterMode === 'compact' ? 'is-active' : ''}`}
              onClick={() => {
                captureFlipRects();
                setFilterMode('compact');
              }}
            >
              含高频精简
            </button>
          </SegmentedTabs>

          <div className="editorial-sort-group">
            <div className="editorial-btn-group" role="group" aria-label="排序方式">
              <button
                type="button"
                className={`lab-ctrl-btn ${sortMode === 'order' ? 'is-accent' : ''}`}
                aria-pressed={sortMode === 'order'}
                onClick={() => {
                  captureFlipRects();
                  setSortMode('order');
                }}
              >
                按章节序
              </button>
              <button
                type="button"
                className={`lab-ctrl-btn ${sortMode === 'weight' ? 'is-accent' : ''}`}
                aria-pressed={sortMode === 'weight'}
                onClick={() => {
                  captureFlipRects();
                  setSortMode('weight');
                }}
              >
                5★ 优先
              </button>
            </div>

            <div className="editorial-btn-group editorial-cols-only" role="group" aria-label="桌面分栏列数">
              <button
                type="button"
                className={`lab-ctrl-btn ${columns === 1 ? 'is-accent' : ''}`}
                aria-pressed={columns === 1}
                onClick={() => {
                  captureFlipRects();
                  setColumns(1);
                }}
              >
                1 列
              </button>
              <button
                type="button"
                className={`lab-ctrl-btn ${columns === 2 ? 'is-accent' : ''}`}
                aria-pressed={columns === 2}
                onClick={() => {
                  captureFlipRects();
                  setColumns(2);
                }}
              >
                2 列
              </button>
            </div>

            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 34, padding: '6px 12px', fontSize: 13 }}
              onClick={toggleAllVisible}
            >
              {allExpanded ? <ChevronsDownUp size={14} /> : <ChevronsUpDown size={14} />}
              {allExpanded ? '收起全部' : '展开全部'}
            </button>
          </div>
        </div>

        <div
          ref={chapterListRef}
          className={`chapter-list ${columns === 2 ? 'is-two-col' : ''}`}
        >
          {filteredChapters.map((chapter) => (
            <div key={chapter.id} data-flip-id={chapter.id} className="chapter-flip-cell">
              <ChapterAccordionCard
                chapter={chapter}
                expanded={expandedIds.includes(chapter.id)}
                onToggle={() => toggleChapter(chapter.id)}
                completedSectionIds={state.completedSectionIds}
                onSelectSection={(chId, secId) => navigate(`/study/${chId}/${secId}`)}
              />
            </div>
          ))}
        </div>
      </section>

      {/* 04 · 20-Day Sprint Strip & Editorial Finale */}
      <section className="editorial-section" aria-label="20 天复习进度条与实验直达">
        <div className="editorial-sec-head">
          <div className="editorial-idx" aria-hidden="true">
            04
          </div>
          <div>
            <p className="editorial-kicker mono-num">SPRINT · 20 天冲刺编排</p>
            <ScrambleHeading
              className="editorial-sec-title"
              segments={SPRINT_SCRAMBLE_SEGMENTS}
            />
          </div>
          <div className="editorial-sprint-cta">
            <p className="editorial-lede" style={{ marginBottom: 10 }}>
              前 12 天逐章过关，第 13–16 天死磕编程大题，第 17–20 天闭卷模考清零（已完成 {state.completedDays.length}/20 天）。
            </p>
            <Link to="/roadmap" className="btn-secondary" style={{ minHeight: 36, padding: '7px 14px', fontSize: 13.5 }}>
              查看 20 天冲刺详情 <ArrowRight size={14} />
            </Link>
          </div>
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

        <div className="editorial-finale">
          <p className="editorial-kicker mono-num">
            <span className="editorial-finale-idx">05</span> — 下一步 · 打开任意实验台或题库
          </p>
          <ScrambleHeading text="把每一行手写代码，写进采分点里。" />
          <div className="editorial-lab-pills">
            {LABS_META.map((lab) => (
              <Link key={lab.id} to={`/labs?lab=${lab.id}`} className="editorial-lab-pill">
                <FlaskConical size={13} />
                <span>{lab.title.replace(/实验室.*$/, '')}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
