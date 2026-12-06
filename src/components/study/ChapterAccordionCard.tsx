import { memo } from 'react';
import { stripSectionNumberPrefix } from '../../engine/format';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Circle,
  FlaskConical,
  Star,
} from 'lucide-react';
import { loadChapterById, type ChapterCatalogEntry } from '../../data/chapterCatalog';
import type { ChapterId, ChapterMode } from '../../types';

interface ChapterAccordionCardProps {
  chapter: ChapterCatalogEntry;
  expanded: boolean;
  onToggle: (chapterId: ChapterId) => void;
  completedSectionIds: string[];
  onSelectSection: (chapterId: ChapterId, sectionId: string) => void;
  onPrefetchStudy?: () => void;
}

const MODE_LABEL_MAP: Record<ChapterMode, string> = {
  core: '核心深学',
  compact: '高频精简',
  mixed: '核心+精简',
};

function prefetchChapter(chapterId: ChapterId, onPrefetchStudy?: () => void) {
  if (import.meta.env.MODE === 'test') return;
  onPrefetchStudy?.();
  void loadChapterById(chapterId).catch(() => undefined);
}

export const ChapterAccordionCard = memo(
  function ChapterAccordionCard({
    chapter,
    expanded,
    onToggle,
    completedSectionIds,
    onSelectSection,
    onPrefetchStudy,
  }: ChapterAccordionCardProps) {
    const completedSet = new Set(completedSectionIds);
    const doneCount = chapter.sections.filter((s) => completedSet.has(s.id)).length;
    const totalCount = chapter.sections.length;
    const progressRatio = totalCount > 0 ? doneCount / totalCount : 0;
    const orderCode = String(chapter.order).padStart(2, '0');

    return (
      <article className={`chapter-card ${expanded ? 'is-expanded' : ''} ${doneCount === totalCount && totalCount > 0 ? 'is-chapter-done' : ''}`}>
        <button
          type="button"
          className="chapter-trigger"
          aria-expanded={expanded}
          onClick={() => onToggle(chapter.id)}
          onMouseEnter={() => prefetchChapter(chapter.id, onPrefetchStudy)}
          onFocus={() => prefetchChapter(chapter.id, onPrefetchStudy)}
        >
          <div className="chapter-head-main">
            <div className="chapter-title-row">
              <span className="chapter-order">第 {orderCode} 章</span>
              <h3 className="chapter-name">{chapter.title}</h3>
              <span
                className={`chapter-badge ${chapter.mode === 'core' ? 'is-core' : ''}`}
              >
                {MODE_LABEL_MAP[chapter.mode]}
              </span>
            </div>
            <p className="chapter-thesis">{chapter.thesis}</p>
          </div>

          <div className="chapter-meta-side">
            <div
              className="star-row"
              aria-label={`考频权重 ${chapter.examWeight} 星`}
              title={`考频权重 ${chapter.examWeight}/5 星`}
            >
              {Array.from({ length: 5 }, (_, idx) => {
                const filled = idx < chapter.examWeight;
                return (
                  <Star
                    key={idx}
                    size={13}
                    fill={filled ? 'currentColor' : 'none'}
                    style={{ opacity: filled ? 1 : 0.28 }}
                  />
                );
              })}
            </div>
            <span className="chapter-progress-text">
              {doneCount}/{totalCount} 节 · 约 {chapter.estimatedMinutes} 分钟
            </span>
            <span className="chapter-progress-track" aria-hidden="true">
              <span
                className="chapter-progress-fill"
                style={{ transform: `scaleX(${progressRatio})` }}
              />
            </span>
            <ChevronDown size={18} className="chevron-icon" />
          </div>
        </button>

        <div className="accordion-panel">
          <div className="accordion-inner">
            <div className="section-branch-list">
              <div className="chapter-submeta">
                <span>PPT 依据：{chapter.pptSources.join('、')}</span>
                <span>核心题型：{chapter.coreQuestionTypes.join(' / ')}</span>
              </div>

              {chapter.sections.map((section) => {
                const isDone = completedSet.has(section.id);
                const exerciseCount = section.microExerciseCount;

                return (
                  <button
                    key={section.id}
                    type="button"
                    className="section-branch-item"
                    onMouseEnter={() => prefetchChapter(chapter.id, onPrefetchStudy)}
                    onFocus={() => prefetchChapter(chapter.id, onPrefetchStudy)}
                    onClick={() => onSelectSection(chapter.id, section.id)}
                  >
                    <div className="section-branch-left">
                      {isDone ? (
                        <CheckCircle2
                          size={17}
                          style={{ color: 'var(--success)', flexShrink: 0 }}
                        />
                      ) : (
                        <Circle
                          size={17}
                          style={{ color: 'var(--muted)', flexShrink: 0 }}
                        />
                      )}
                      <span
                        className="mono-num"
                        style={{
                          fontSize: 12.5,
                          color: 'var(--muted)',
                          flexShrink: 0,
                        }}
                      >
                        {chapter.order}.{section.order}
                      </span>
                      <span className="section-branch-title">{stripSectionNumberPrefix(section.title)}</span>
                    </div>

                    <div className="section-branch-tags">
                      {section.mode === 'compact' && (
                        <span className="tag-pill">速记</span>
                      )}
                      {section.labId && (
                        <span className="tag-pill is-accent">
                          <FlaskConical size={12} /> 实验室
                        </span>
                      )}
                      {exerciseCount > 0 && (
                        <span className="tag-pill">补全 {exerciseCount} 题</span>
                      )}
                      <span className="mono-num">
                        {section.estimatedMinutes} 分钟
                      </span>
                      <ArrowRight size={15} style={{ color: 'var(--muted)' }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </article>
    );
  },
  (prev, next) => {
    if (
      prev.chapter !== next.chapter ||
      prev.expanded !== next.expanded ||
      prev.onToggle !== next.onToggle ||
      prev.onSelectSection !== next.onSelectSection
    ) {
      return false;
    }
    if (prev.completedSectionIds === next.completedSectionIds) return true;
    const prevSet = new Set(prev.completedSectionIds);
    const nextSet = new Set(next.completedSectionIds);
    return prev.chapter.sections.every((sec) => prevSet.has(sec.id) === nextSet.has(sec.id));
  },
);
