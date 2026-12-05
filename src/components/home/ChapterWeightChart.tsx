import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SegmentedTabs } from '../common/SegmentedTabs';
import { CHAPTER_CATALOG } from '../../data/chapterCatalog';
import { QUESTION_IDS_BY_CHAPTER, TOTAL_QUESTION_COUNT } from '../../data/questionCatalog';
import type { ChapterId, QuestionProgressRecord } from '../../types';

type ChartMetricMode = 'weight' | 'mastery';

interface ChapterWeightChartProps {
  completedSectionIds: string[];
  questionRecords: Record<string, QuestionProgressRecord>;
  onSelectChapter: (chapterId: ChapterId, firstSectionId: string) => void;
}

interface ChapterPoint {
  chapterId: ChapterId;
  order: number;
  shortTitle: string;
  fullTitle: string;
  firstSectionId: string;
  examWeight: number;
  masteryPct: number;
  doneSections: number;
  totalSections: number;
  masteredQuestions: number;
  totalQuestions: number;
  pptSummary: string;
}

interface HoverState {
  idx: number | null;
  anchorIdx: number;
  snap: boolean;
}

function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = Math.min(coords.length - 1, i + 2);
    const pt3 = coords[p3];
    const loY = Math.min(p1.y, p2.y);
    const hiY = Math.max(p1.y, p2.y);
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.max(loY, Math.min(hiY, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (pt3.x - p1.x) / 6;
    const cp2y = Math.max(loY, Math.min(hiY, p2.y - (pt3.y - p1.y) / 6));
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function ChapterWeightChart({
  completedSectionIds,
  questionRecords,
  onSelectChapter,
}: ChapterWeightChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const pointerIdx = useRef<number | null>(null);
  const focusIdx = useRef<number | null>(null);
  const [width, setWidth] = useState(760);
  const [metric, setMetric] = useState<ChartMetricMode>('weight');
  const [hoverState, setHoverState] = useState<HoverState>({
    idx: null,
    anchorIdx: 0,
    snap: true,
  });
  const [tipPos, setTipPos] = useState({ x: 0, y: 0 });

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.max(180, Math.floor(el.clientWidth));
      setWidth(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const points: ChapterPoint[] = useMemo(() => {
    const doneSet = new Set(completedSectionIds);
    return CHAPTER_CATALOG.map((ch) => {
      const chQuestions = QUESTION_IDS_BY_CHAPTER[ch.id];
      const masteredQuestions = chQuestions.filter(
        (id) => questionRecords[id]?.status === 'mastered'
      ).length;
      const doneSections = ch.sections.filter((s) => doneSet.has(s.id)).length;
      const totalSections = ch.sections.length;
      const secRatio = totalSections > 0 ? doneSections / totalSections : 0;
      const qRatio = chQuestions.length > 0 ? masteredQuestions / chQuestions.length : secRatio;
      const masteryPct = Math.round((secRatio * 0.5 + qRatio * 0.5) * 100);
      return {
        chapterId: ch.id,
        order: ch.order,
        shortTitle: ch.title.replace(/（.*?）/g, '').slice(0, 7),
        fullTitle: ch.title,
        firstSectionId: ch.sections[0]?.id ?? 'ch01-1',
        examWeight: ch.examWeight,
        masteryPct,
        doneSections,
        totalSections,
        masteredQuestions,
        totalQuestions: chQuestions.length,
        pptSummary: ch.pptSources.join(' / '),
      };
    });
  }, [completedSectionIds, questionRecords]);

  const H = width < 560 ? 236 : 290;
  const M = { l: width < 560 ? 38 : 48, r: width < 560 ? 18 : 26, t: 24, b: 36 };
  const plotW = Math.max(120, width - M.l - M.r);
  const plotH = H - M.t - M.b;

  const getX = (idx: number) => M.l + (idx / Math.max(1, points.length - 1)) * plotW;
  const getY = (p: ChapterPoint) => {
    if (metric === 'weight') {
      const clamped = Math.max(1, Math.min(5, p.examWeight));
      return M.t + (1 - (clamped - 1) / 4) * plotH;
    }
    return M.t + (1 - p.masteryPct / 100) * plotH;
  };

  const coords = points.map((p, idx) => ({ x: getX(idx), y: getY(p) }));
  const linePath = buildSmoothPath(coords);
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(M.t + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(M.t + plotH).toFixed(1)} Z`
      : '';

  const yTicks = metric === 'weight' ? [1, 2, 3, 4, 5] : [0, 25, 50, 75, 100];
  const coreFiveStarCount = points.filter((p) => p.examWeight === 5).length;
  const totalSectionsDone = points.reduce((s, p) => s + p.doneSections, 0);
  const totalSectionsAll = points.reduce((s, p) => s + p.totalSections, 0);
  const totalMastered = points.reduce((s, p) => s + p.masteredQuestions, 0);

  const safeIdx = Math.max(0, Math.min(points.length - 1, hoverState.anchorIdx));
  const anchorPoint = points[safeIdx];
  const anchorCoord = coords[safeIdx];
  const isHoverVisible = hoverState.idx !== null;

  useLayoutEffect(() => {
    if (!anchorCoord || !tooltipRef.current) return;
    const tipWidth = tooltipRef.current.offsetWidth;
    const tipHeight = tooltipRef.current.offsetHeight;
    const clampedX = Math.max(4, Math.min(width - tipWidth - 4, anchorCoord.x - tipWidth / 2));
    const placeBelow = anchorCoord.y < M.t + plotH * 0.48;
    const targetY = placeBelow ? anchorCoord.y + 14 : anchorCoord.y - tipHeight - 12;
    const clampedY = Math.max(8, Math.min(H - tipHeight - 8, targetY));
    setTipPos({ x: clampedX, y: clampedY });
  }, [anchorCoord?.x, anchorCoord?.y, anchorPoint, width, H, plotH, M.t]);

  const activateChapter = (nextIdx: number | null) => {
    setHoverState((prev) => {
      if (prev.idx === nextIdx) return prev;
      if (nextIdx === null) return { ...prev, idx: null };
      return {
        idx: nextIdx,
        anchorIdx: nextIdx,
        snap: prev.idx === null,
      };
    });
  };

  const clearPointer = () => {
    pointerIdx.current = null;
    activateChapter(focusIdx.current);
  };

  const handleSvgPointer = (clientX: number, svgEl: SVGSVGElement) => {
    const rect = svgEl.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / Math.max(1, rect.width)) * width;
    const ratio = (svgX - M.l) / Math.max(1, plotW);
    const idx = Math.max(0, Math.min(points.length - 1, Math.round(ratio * (points.length - 1))));
    pointerIdx.current = idx;
    activateChapter(idx);
  };

  const glideClass = `${isHoverVisible ? 'is-visible' : ''} ${hoverState.snap ? 'is-snap' : ''}`;

  return (
    <div className="weight-chart-shell">
      <div className="weight-chart-bar">
        <SegmentedTabs role="group" aria-label="曲线指标切换" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`lab-tab-btn ${metric === 'weight' ? 'is-active' : ''}`}
            aria-pressed={metric === 'weight'}
            onClick={() => setMetric('weight')}
          >
            闭卷考频权重 (1–5★)
          </button>
          <button
            type="button"
            className={`lab-tab-btn ${metric === 'mastery' ? 'is-active' : ''}`}
            aria-pressed={metric === 'mastery'}
            onClick={() => setMetric('mastery')}
          >
            当前章掌握度 (%)
          </button>
        </SegmentedTabs>
        <span className="band-meta mono-num">悬停对比 12 章考情分布 · 点击节点直达该章精读</span>
      </div>

      <div className="chart-canvas-wrap" ref={wrapRef}>
        <svg
          className="weight-chart-svg"
          viewBox={`0 0 ${width} ${H}`}
          width={width}
          height={H}
          role="group"
          aria-label="全书 12 章考频权重与掌握度交互曲线图"
          onPointerEnter={(e) => handleSvgPointer(e.clientX, e.currentTarget)}
          onPointerMove={(e) => handleSvgPointer(e.clientX, e.currentTarget)}
          onPointerLeave={clearPointer}
          onPointerCancel={clearPointer}
        >
          <defs>
            <linearGradient id="cpp-chart-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => {
            const y =
              metric === 'weight'
                ? M.t + (1 - (tick - 1) / 4) * plotH
                : M.t + (1 - tick / 100) * plotH;
            return (
              <g key={tick}>
                <line x1={M.l} x2={width - M.r} y1={y} y2={y} className="chart-axis-line" />
                <text x={M.l - 8} y={y + 4} textAnchor="end" className="chart-axis-text">
                  {metric === 'weight' ? `${tick}★` : `${tick}%`}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill="url(#cpp-chart-fill)" />}
          {linePath && <path d={linePath} className="chart-curve-line" />}

          {anchorCoord && (
            <>
              <line
                x1={0}
                x2={0}
                y1={M.t}
                y2={M.t + plotH}
                className={`chart-crosshair ${glideClass}`}
                style={{ transform: `translateX(${anchorCoord.x.toFixed(1)}px)` }}
              />
              <circle
                cx={0}
                cy={0}
                r={9.5}
                className={`chart-active-ring ${glideClass}`}
                style={{
                  transform: `translate(${anchorCoord.x.toFixed(1)}px, ${anchorCoord.y.toFixed(1)}px)`,
                }}
              />
            </>
          )}

          {points.map((pt, idx) => {
            const c = coords[idx];
            const isFiveStar = pt.examWeight === 5;
            const isHovered = hoverState.idx === idx;
            return (
              <g key={pt.chapterId}>
                <text
                  x={c.x}
                  y={H - 12}
                  textAnchor="middle"
                  className={`chart-axis-text ${isHovered ? 'is-active' : ''}`}
                >
                  {String(pt.order).padStart(2, '0')}
                </text>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isFiveStar ? 4.8 : 3.6}
                  style={{ transformOrigin: `${c.x.toFixed(1)}px ${c.y.toFixed(1)}px` }}
                  className={`chart-node ${isFiveStar ? 'is-core' : ''} ${isHovered ? 'is-active' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`第 ${pt.order} 章 ${pt.fullTitle}，考频 ${pt.examWeight} 星，掌握度 ${pt.masteryPct}%`}
                  onFocus={() => {
                    focusIdx.current = idx;
                    activateChapter(idx);
                  }}
                  onBlur={() => {
                    focusIdx.current = null;
                    activateChapter(pointerIdx.current);
                  }}
                  onClick={() => onSelectChapter(pt.chapterId, pt.firstSectionId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      activateChapter(null);
                      return;
                    }
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectChapter(pt.chapterId, pt.firstSectionId);
                    }
                  }}
                />
              </g>
            );
          })}
        </svg>

        {anchorPoint && (
          <div
            ref={tooltipRef}
            className={`chart-tooltip ${glideClass}`}
            aria-hidden={!isHoverVisible}
            style={{
              left: 0,
              top: 0,
              transform: `translate3d(${tipPos.x.toFixed(1)}px, ${tipPos.y.toFixed(1)}px, 0)`,
            }}
          >
            <strong className="chart-tooltip-title">
              第 {String(anchorPoint.order).padStart(2, '0')} 章 · {anchorPoint.fullTitle}
            </strong>
            <span className="mono-num">
              {anchorPoint.examWeight}★ 权重 · 精读 {anchorPoint.doneSections}/{anchorPoint.totalSections} ·{' '}
              <span className="chart-tooltip-mastery">掌握 {anchorPoint.masteryPct}%</span>
            </span>
          </div>
        )}
      </div>

      <div className="editorial-stats">
        <div>
          <span className="editorial-stat-kicker">5★ 闭卷主干章</span>
          <strong className="tabular-num">{coreFiveStarCount} 章</strong>
        </div>
        <div>
          <span className="editorial-stat-kicker">全书精读进度</span>
          <strong className="tabular-num">
            {totalSectionsDone}/{totalSectionsAll}
          </strong>
        </div>
        <div>
          <span className="editorial-stat-kicker">题库已掌握</span>
          <strong className="tabular-num">
            {totalMastered}/{TOTAL_QUESTION_COUNT}
          </strong>
        </div>
      </div>
    </div>
  );
}
