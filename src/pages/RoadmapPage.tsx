import { ModuleTitle, type TitleSegment } from '../components/common/ModuleTitle';
import { SegmentedTabs } from '../components/common/SegmentedTabs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  FileSpreadsheet,
  FlaskConical,
} from 'lucide-react';
import { getChapterCatalogEntry } from '../data/chapterCatalog';
import { ROADMAP_DAYS } from '../data/roadmap';
import { ExamCountdown } from '../components/common/ExamCountdown';
import { useStudyStore } from '../store';
import { useRevealBatch } from '../utils/motion';
import type { RoadmapDay } from '../types';

type PhaseFilter = 'all' | RoadmapDay['phase'];

const ROADMAP_TITLE_SEGMENTS: TitleSegment[] = [
  { text: '20 天考前' },
  { text: '冲刺路线', em: true },
];

export function RoadmapPage() {
  const [searchParams] = useSearchParams();
  const { state, toggleRoadmapDay } = useStudyStore();
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>('all');

  const highlightedDay = Number(searchParams.get('day') ?? 0);
  const cardRefs = useRef<Record<number, HTMLElement | null>>({});

  useEffect(() => {
    if (highlightedDay >= 1 && highlightedDay <= 20) {
      setPhaseFilter('all');
      const el = cardRefs.current[highlightedDay];
      if (el) {
        const reduced =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      }
    }
  }, [highlightedDay]);

  const completedSet = useMemo(
    () => new Set(state.completedDays),
    [state.completedDays]
  );

  const visibleDays = useMemo(() => {
    if (phaseFilter === 'all') return ROADMAP_DAYS;
    return ROADMAP_DAYS.filter((d) => d.phase === phaseFilter);
  }, [phaseFilter]);

  const pageRef = useRef<HTMLElement>(null);
  useRevealBatch(pageRef, ".roadmap-card", [phaseFilter]);

  return (
    <main className="page-wide" ref={pageRef}>
      <section className="home-hero" style={{ paddingTop: 10 }}>
        <div className="hero-layout" style={{ alignItems: 'center' }}>
          <div>
            <ModuleTitle
              variant="roadmap"
              style={{ fontSize: 34, lineHeight: 1.25 }}
              segments={ROADMAP_TITLE_SEGMENTS}
            />
            <p style={{ margin: '10px 0 18px', color: 'var(--muted)', maxWidth: '60ch' }}>
              前 12 天每日精读一章并打通关键实验，第 13–16 天集中死磕链表、深拷贝、多态、线程池与 SQL 编程大题，第 17–20 天闭卷模考加错题清零。
            </p>

          </div>

          <div className="hero-metrics">
            <ExamCountdown />

            <div className="metric-item">
              <div className="metric-num tabular-num">
                {state.completedDays.length}
                <span className="metric-unit">/ 20</span>
              </div>
              <div className="metric-label">已打卡复习天数</div>
            </div>
          </div>
        </div>
      </section>

      <SegmentedTabs style={{ marginTop: 24, marginBottom: 20 }}>
        <button
          type="button"
          className={`lab-tab-btn ${phaseFilter === 'all' ? 'is-active' : ''}`}
          onClick={() => setPhaseFilter('all')}
        >
          全部 20 天
        </button>
        <button
          type="button"
          className={`lab-tab-btn ${phaseFilter === 'foundation' ? 'is-active' : ''}`}
          onClick={() => setPhaseFilter('foundation')}
        >
          Day 1–4 · 核心基础
        </button>
        <button
          type="button"
          className={`lab-tab-btn ${phaseFilter === 'oop-core' ? 'is-active' : ''}`}
          onClick={() => setPhaseFilter('oop-core')}
        >
          Day 5–8 / 13–14 · 面向对象专题
        </button>
        <button
          type="button"
          className={`lab-tab-btn ${phaseFilter === 'engineering' ? 'is-active' : ''}`}
          onClick={() => setPhaseFilter('engineering')}
        >
          Day 9–12 / 15–16 · 工程模块与速记
        </button>
        <button
          type="button"
          className={`lab-tab-btn ${phaseFilter === 'sprint' ? 'is-active' : ''}`}
          onClick={() => setPhaseFilter('sprint')}
        >
          Day 17–20 · 模考与冲刺清零
        </button>
      </SegmentedTabs>

      <div>
        {visibleDays.map((item) => {
          const isDone = completedSet.has(item.day);
          const isHighlighted = highlightedDay === item.day;
          return (
            <article
              key={item.day}
              ref={(el) => {
                cardRefs.current[item.day] = el;
              }}
              className={`roadmap-card ${isDone ? 'is-done' : ''} ${
                isHighlighted ? 'is-highlighted' : ''
              }`}
            >
              <div className="roadmap-card-head">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    <span className="tag-pill is-accent mono-num">
                      Day {String(item.day).padStart(2, '0')}
                    </span>
                    <span className="tag-pill">{item.phaseLabel}</span>
                    <span className="tag-pill mono-num">约 {item.estimatedMinutes} 分钟</span>
                  </div>
                  <h2 style={{ fontSize: 21 }}>{item.title}</h2>
                  <p style={{ margin: '4px 0 0', fontSize: 14.5, color: 'var(--muted)' }}>
                    {item.focus}
                  </p>
                </div>

                <button
                  type="button"
                  className={`icon-pill-btn ${isDone ? 'is-active' : ''}`}
                  aria-pressed={isDone}
                  onClick={() => toggleRoadmapDay(item.day)}
                >
                  {isDone ? (
                    <CheckCircle2 size={14} style={{ color: 'var(--success)' }} />
                  ) : (
                    <Circle size={14} />
                  )}
                  <span>{isDone ? '今日已打卡' : '完成本日打卡'}</span>
                </button>
              </div>

              <ul className="content-ul" style={{ marginBottom: 14, fontSize: 14.5 }}>
                {item.tasks.map((task, idx) => (
                  <li key={idx}>{task}</li>
                ))}
              </ul>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {item.chapterIds.length <= 4 ? (
                  item.chapterIds.map((chId) => {
                    const ch = getChapterCatalogEntry(chId);
                    const secId = ch?.sections[0]?.id;
                    if (!ch || !secId) return null;
                    return (
                      <Link
                        key={chId}
                        to={`/study/${ch.id}/${secId}`}
                        className="btn-secondary"
                        style={{ minHeight: 32, padding: '5px 12px', fontSize: 12.5 }}
                      >
                        第 {ch.order} 章 · {ch.title} <ArrowRight size={12} />
                      </Link>
                    );
                  })
                ) : (
                  <Link
                    to="/mistakes"
                    className="btn-secondary"
                    style={{ minHeight: 32, padding: '5px 12px', fontSize: 12.5 }}
                  >
                    进入错题本二刷全章 <ArrowRight size={12} />
                  </Link>
                )}

                {item.recommendedLabId && (
                  <Link
                    to={`/labs?lab=${item.recommendedLabId}`}
                    className="btn-secondary"
                    style={{ minHeight: 32, padding: '5px 12px', fontSize: 12.5 }}
                  >
                    <FlaskConical size={12} /> 打开对应实验室
                  </Link>
                )}

                {item.mockPaperId && (
                  <Link
                    to={`/mock?paper=${item.mockPaperId}`}
                    className="btn-primary"
                    style={{ minHeight: 32, padding: '5px 14px', fontSize: 12.5 }}
                  >
                    <FileSpreadsheet size={12} /> 开始对应模拟卷
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
