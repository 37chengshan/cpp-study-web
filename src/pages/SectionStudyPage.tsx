import { formatSectionHeading } from '../engine/format';
import { useScrollProgressBar } from '../utils/motion';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardCheck,
  Compass,
  FlaskConical,
  ListChecks,
  PanelLeftClose,
  PanelLeftOpen,
  Star,
} from 'lucide-react';
import { ChunkErrorBoundary } from '../components/common/ChunkErrorBoundary';
import { LabStage } from '../components/labs/LabStage';
import { EmbeddedTracers } from '../components/labs/loadTracerPanels';
import {
  CodeFillCard,
  ContentBlockRenderer,
  SelfChecklistCard,
} from '../components/study';
import {
  CHAPTER_CATALOG, getAdjacentCatalogSections, getCachedChapterById, getChapterCatalogEntry, loadChapterById,
  type ChapterCatalogEntry, type SectionCatalogEntry,
} from '../data/chapterCatalog';
import { getLabMetaById } from '../data/labsMeta';
import { QUESTION_IDS_BY_CHAPTER } from '../data/questionCatalog';
import { useStudyStore } from '../store';
import type { Chapter, ChapterId } from '../types';

export function SectionStudyPage() {
  const { chapterId, sectionId } = useParams<{
    chapterId?: string;
    sectionId?: string;
  }>();

  const resolvedChapter = getChapterCatalogEntry(chapterId ?? '');
  const chapter = resolvedChapter ?? CHAPTER_CATALOG[0];
  const section = chapter.sections.find((item) => item.id === sectionId) ?? chapter.sections[0];
  if (!resolvedChapter) return <Navigate to={`/study/${chapter.id}/${section.id}`} replace />;

  return <SectionStudyContent chapter={chapter} section={section} />;
}

function SectionStudyContent({ chapter, section }: { chapter: ChapterCatalogEntry; section: SectionCatalogEntry }) {
  const navigate = useNavigate();
  const {
    state,
    toggleSectionComplete,
    markSectionComplete,
    toggleChecklistItem,
    markExerciseComplete,
  } = useStudyStore();

  const [loadedChapter, setLoadedChapter] = useState<Chapter>();
  const [failedChapterId, setFailedChapterId] = useState<ChapterId>();
  if (failedChapterId && failedChapterId !== chapter.id) {
    setFailedChapterId(undefined);
  }
  const chapterContent = loadedChapter?.id === chapter.id ? loadedChapter : getCachedChapterById(chapter.id);
  const sectionContent = chapterContent?.sections.find((item) => item.id === section.id);

  useEffect(() => {
    if (chapterContent || failedChapterId) return;
    let active = true;
    void loadChapterById(chapter.id).then(
      (content) => { if (active) setLoadedChapter(content); },
      () => { if (active) setFailedChapterId(chapter.id); },
    );
    return () => { active = false; };
  }, [chapter.id, chapterContent, failedChapterId]);

  const readingBar = useRef<HTMLSpanElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  const sectionHeading = useRef<HTMLHeadingElement>(null);
  const pendingReadingFocus = useRef<string | null>(null);
  useScrollProgressBar(readingBar, articleRef, section.id, Boolean(sectionContent));

  const [tocCollapsed, setTocCollapsed] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [tocOpenChapters, setTocOpenChapters] = useState<ChapterId[]>([chapter.id]);
  const [showMidChecklist, setShowMidChecklist] = useState(false);

  useEffect(() => {
    setTocOpenChapters((prev) =>
      prev.includes(chapter.id) ? prev : [...prev, chapter.id]
    );
    setMobileTocOpen(false);
    setShowMidChecklist(false);
  }, [chapter.id, section.id]);

  useEffect(() => {
    if (mobileTocOpen || pendingReadingFocus.current !== section.id) return;
    pendingReadingFocus.current = null;
    sectionHeading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [mobileTocOpen, section.id]);

  const completedSectionSet = useMemo(
    () => new Set(state.completedSectionIds),
    [state.completedSectionIds]
  );
  const completedExerciseSet = useMemo(
    () => new Set(state.completedExerciseIds),
    [state.completedExerciseIds]
  );

  const isSectionDone = completedSectionSet.has(section.id);
  const isLastSectionOfChapter =
    chapter.sections[chapter.sections.length - 1]?.id === section.id;

  const { prev, next } = getAdjacentCatalogSections(section.id);
  const continueStudy = () => {
    markSectionComplete(section.id);
    navigate(next ? `/study/${next.chapter.id}/${next.section.id}` : '/mock');
  };
  const chapterQuestionCount = QUESTION_IDS_BY_CHAPTER[chapter.id].length;

  useEffect(() => {
    if (!chapterContent || import.meta.env.MODE === 'test') return;
    const timer = window.setTimeout(() => {
      if (next && next.chapter.id !== chapter.id) {
        void loadChapterById(next.chapter.id).catch(() => undefined);
      }
      if (prev && prev.chapter.id !== chapter.id) {
        void loadChapterById(prev.chapter.id).catch(() => undefined);
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [chapter.id, chapterContent, next, prev]);

  const prefetchAdjacentChapter = (targetChapterId: ChapterId) => {
    if (import.meta.env.MODE === 'test' || targetChapterId === chapter.id) return;
    void loadChapterById(targetChapterId).catch(() => undefined);
  };

  const labMeta = section.labId ? getLabMetaById(section.labId) : undefined;
  const hasWideVisual = Boolean(section.labId || section.tracerIds?.length);
  const checklistDoneCount = chapterContent?.checklist.filter((item) =>
    state.checklistDoneIds.includes(item.id)
  ).length ?? 0;
  const checklist = chapterContent && (
    <SelfChecklistCard
      chapterTitle={chapter.title}
      items={chapterContent.checklist}
      doneIds={state.checklistDoneIds}
      onToggleItem={toggleChecklistItem}
    />
  );

  const toggleTocChapter = (chId: ChapterId) => {
    setTocOpenChapters((prev) =>
      prev.includes(chId) ? prev.filter((id) => id !== chId) : [...prev, chId]
    );
  };

  const selectTocSection = (event: MouseEvent<HTMLAnchorElement>, nextSectionId: string) => {
    if (!mobileTocOpen || !window.matchMedia('(max-width: 960px)').matches ||
      event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey) return;

    pendingReadingFocus.current = nextSectionId;
    setMobileTocOpen(false);
  };

  return (
    <div className={`study-layout ${tocCollapsed ? 'is-toc-collapsed' : ''} ${mobileTocOpen ? 'is-mobile-toc-open' : ''}`}>
      <button
        type="button"
        className="btn-secondary study-toc-toggle-mobile"
        aria-controls="study-toc"
        aria-expanded={mobileTocOpen}
        onClick={() => setMobileTocOpen((open) => !open)}
      >
        {mobileTocOpen ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
        {mobileTocOpen ? '收起目录' : '展开目录'}
      </button>
      {/* Collapsible Left TOC */}
      <aside id="study-toc" className="study-toc" aria-label="章节与小节目录">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
            paddingLeft: 8,
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--muted)' }}>
            全书 12 章导航
          </span>
          <Link to="/" style={{ fontSize: 12.5 }}>
            返回总览
          </Link>
        </div>

        {CHAPTER_CATALOG.map((ch) => {
          const isExpanded = tocOpenChapters.includes(ch.id);
          const chDoneCount = ch.sections.filter((s) =>
            completedSectionSet.has(s.id)
          ).length;
          return (
            <div key={ch.id} className="toc-chapter-group">
              <button
                type="button"
                className="toc-chapter-btn"
                aria-expanded={isExpanded}
                onClick={() => toggleTocChapter(ch.id)}
              >
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {String(ch.order).padStart(2, '0')} · {ch.title}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0, fontSize: 11.5, color: 'var(--muted)' }}>
                  <span className="mono-num">
                    {chDoneCount}/{ch.sections.length}
                  </span>
                  <ChevronDown
                    size={14}
                    style={{
                      transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform var(--duration-fast) var(--ease-out)',
                    }}
                  />
                </span>
              </button>

              {isExpanded && (
                <div className="toc-section-list">
                  {ch.sections.map((sec) => {
                    const active = sec.id === section.id;
                    const done = completedSectionSet.has(sec.id);
                    return (
                      <Link
                        key={sec.id}
                        to={`/study/${ch.id}/${sec.id}`}
                        className={`toc-section-link ${active ? 'is-active' : ''}`}
                        aria-current={active ? 'page' : undefined}
                        onMouseEnter={() => prefetchAdjacentChapter(ch.id)}
                        onFocus={() => prefetchAdjacentChapter(ch.id)}
                        onClick={(event) => selectTocSection(event, sec.id)}
                      >
                        {done ? (
                          <CheckCircle2
                            size={13}
                            style={{ color: 'var(--success)', flexShrink: 0 }}
                          />
                        ) : (
                          <Circle
                            size={13}
                            style={{ color: 'var(--muted)', flexShrink: 0 }}
                          />
                        )}
                        <span>
                          {formatSectionHeading(ch.order, sec.order, sec.title)}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </aside>

      {/* Main Editorial Reading Surface */}
      <div className="reading-progress" aria-hidden="true"><span ref={readingBar} /></div>
      <article ref={articleRef} className={`study-article ${hasWideVisual ? 'has-wide-lab' : ''}`}>
        <div className="study-section-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-secondary study-toc-toggle-desktop"
              style={{ minHeight: 34, padding: '6px 12px', fontSize: 13 }}
              aria-controls="study-toc"
              aria-expanded={!tocCollapsed}
              onClick={() => setTocCollapsed((v) => !v)}
            >
              {tocCollapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
              {tocCollapsed ? '展开目录' : '收起目录'}
            </button>
            <span style={{ fontSize: 13, color: 'var(--muted)' }}>
              <Link to="/" style={{ color: 'var(--muted)' }}>
                课程总览
              </Link>{' '}
              / 第 {String(chapter.order).padStart(2, '0')} 章 · {chapter.title}
            </span>
          </div>

          <button
            type="button"
            className={`icon-pill-btn ${isSectionDone ? 'is-active' : ''}`}
            onClick={() => toggleSectionComplete(section.id)}
            aria-pressed={isSectionDone}
          >
            {isSectionDone ? (
              <CheckCircle2 size={14} style={{ color: 'var(--success)' }} />
            ) : (
              <Circle size={14} />
            )}
            <span>{isSectionDone ? '本节已学完' : '标记本节已学完'}</span>
          </button>
        </div>

        {/* Chapter & Section Banner */}
        <header className="chapter-banner">
          <div className="chapter-banner-meta">
            <span className="tag-pill is-accent">
              第 {String(chapter.order).padStart(2, '0')} 章 · 第 {section.order} 节
            </span>
            <span className="tag-pill">
              {section.mode === 'compact' ? '高频精简速记' : '核心深学'}
            </span>
            {chapter.pptSources.map((src) => (
              <span key={src} className="tag-pill">
                {src}
              </span>
            ))}
            <span className="star-row" title={`本章考频 ${chapter.examWeight}/5 星`}>
              {Array.from({ length: 5 }, (_, idx) => (
                <Star
                  key={idx}
                  size={12}
                  fill={idx < chapter.examWeight ? 'currentColor' : 'none'}
                  style={{ opacity: idx < chapter.examWeight ? 1 : 0.28 }}
                />
              ))}
            </span>
            <span className="mono-num">建议用时约 {section.estimatedMinutes} 分钟</span>
          </div>

          <h1 className="section-heading" ref={sectionHeading} tabIndex={-1}>
            {formatSectionHeading(chapter.order, section.order, section.title)}
          </h1>

          {sectionContent && <blockquote className="quote-block">{sectionContent.analogy}</blockquote>}

          {sectionContent?.problemContext && (
            <div className="problem-box">
              <div className="problem-box-head">
                <Compass size={16} style={{ color: 'var(--accent)' }} />
                <span>老师为什么要引入这一步？</span>
              </div>
              <p style={{ margin: 0, fontSize: 15, color: 'var(--ink)', lineHeight: 1.75 }}>
                {sectionContent.problemContext}
              </p>
            </div>
          )}
        </header>

        {chapterContent && sectionContent ? (
          <>
            {/* Pedagogical Blocks */}
            <section aria-label="核心讲义内容">
              <ContentBlockRenderer blocks={sectionContent.blocks} />
            </section>

            {/* Embedded Interactive SVG Lab */}
            {section.labId && (
              <section aria-label="本节交互实验室" style={{ marginTop: 32 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <h2 style={{ fontSize: 22, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <FlaskConical size={19} style={{ color: 'var(--accent)' }} />
                    <span>随节动态实验：{labMeta?.title ?? '交互原理演示'}</span>
                  </h2>
                  <Link
                    to={`/labs?lab=${section.labId}`}
                    className="btn-ghost"
                    style={{ minHeight: 32, padding: '4px 10px', fontSize: 13 }}
                  >
                    在实验室汇总页全屏操作 <ArrowRight size={13} />
                  </Link>
                </div>
                <LabStage labId={section.labId} />
              </section>
            )}

            {/* Embedded Step-by-Step Code Tracers */}
            {!!section.tracerIds?.length && (
              <ChunkErrorBoundary resetKey={section.id} label="追踪器">
                <Suspense fallback={
                  <p role="status" style={{ color: 'var(--muted)' }}>正在加载追踪器...</p>
                }>
                  <EmbeddedTracers tracerIds={section.tracerIds} />
                </Suspense>
              </ChunkErrorBoundary>
            )}

            {/* Progressive Micro Code-Fill Exercises */}
            {sectionContent.microExercises.length > 0 && (
              <section aria-label="随节代码补全小练习" style={{ marginTop: 32 }}>
                <h2 style={{ fontSize: 22, marginBottom: 6 }}>边学边练 · 渐进代码补全</h2>
                <p style={{ color: 'var(--muted)', fontSize: 14, marginBottom: 14 }}>
                  先自己填出关键语法槽位；卡住时可点击“看提示”或“一键填充答案”，绝不阻塞后续阅读。
                </p>
                {sectionContent.microExercises.map((ex) => (
                  <CodeFillCard
                    key={ex.id}
                    exercise={ex}
                    completed={completedExerciseSet.has(ex.id)}
                    closedBookMode={state.closedBookMode}
                    onComplete={markExerciseComplete}
                  />
                ))}
              </section>
            )}

            {/* Chapter 1-Minute Closed-Book Self Checklist */}
            {isLastSectionOfChapter ? checklist : (
              <div style={{ marginTop: 30 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowMidChecklist((v) => !v)}
                >
                  <ClipboardCheck size={15} />
                  {showMidChecklist
                    ? '收起本章 1 分钟自检清单'
                    : `展开本章 1 分钟自检清单 (${checklistDoneCount}/${chapterContent.checklist.length})`}
                </button>
                {showMidChecklist && checklist}
              </div>
            )}
          </>
        ) : failedChapterId ? (
          <div role="status">
            <p>本章精讲暂时加载失败。</p>
            <button type="button" className="btn-secondary" onClick={() => setFailedChapterId(undefined)}>
              重新加载
            </button>
          </div>
        ) : (
          <div role="status" aria-busy="true">
            <div className="editorial-skeleton" aria-hidden="true">
              <span className="skeleton-line is-heading" />
              <span className="skeleton-line is-body" />
              <span className="skeleton-line is-body is-short" />
            </div>
            <p className="sr-status-note">正在加载本章精讲...</p>
          </div>
        )}

        {/* Chapter Quiz Entry + Adjacent Section Navigation */}
        <div className="sync-section-card" style={{ marginTop: 28, marginBottom: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <h3 style={{ fontSize: 18, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <ListChecks size={17} style={{ color: 'var(--accent)' }} />
                <span>配套自测：第 {chapter.order} 章共 {chapterQuestionCount} 道原题与闭卷大题</span>
              </h3>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--muted)' }}>
                读完本章后直接进题库实战，选择题即时判分，编程大题逐条自评；需要复习的题可自行加入错题本。
              </p>
            </div>
            <Link to={`/quiz?chapter=${chapter.id}`} className="btn-primary">
              直达本章刷题 <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        <nav className="study-footer-nav" aria-label="上一节与下一节">
          {prev ? (
            <Link
              to={`/study/${prev.chapter.id}/${prev.section.id}`}
              className="study-nav-card"
              onMouseEnter={() => prefetchAdjacentChapter(prev.chapter.id)}
              onFocus={() => prefetchAdjacentChapter(prev.chapter.id)}
            >
              <span style={{ fontSize: 12.5, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <ArrowLeft size={13} /> 上一节
              </span>
              <span style={{ fontFamily: 'var(--serif)', fontSize: 17 }}>
                {formatSectionHeading(prev.chapter.order, prev.section.order, prev.section.title)}
              </span>
            </Link>
          ) : (
            <div style={{ flex: '1 1 240px' }} />
          )}

          <button
            type="button"
            className="study-nav-card"
            style={{ alignItems: 'flex-end', textAlign: 'right' }}
            onMouseEnter={next ? () => prefetchAdjacentChapter(next.chapter.id) : undefined}
            onFocus={next ? () => prefetchAdjacentChapter(next.chapter.id) : undefined}
            onClick={continueStudy}
          >
            <span style={{ fontSize: 12.5, color: next ? 'var(--accent)' : 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              {next ? '学完本节并继续下一节' : '全书 12 章收官 · 打卡并进模拟卷'} <ArrowRight size={13} />
            </span>
            <span style={{ fontFamily: 'var(--serif)', fontSize: 17 }}>
              {next
                ? formatSectionHeading(next.chapter.order, next.section.order, next.section.title)
                : '进入 100 分全真模拟卷大厅'}
            </span>
          </button>
        </nav>
      </article>
    </div>
  );
}
