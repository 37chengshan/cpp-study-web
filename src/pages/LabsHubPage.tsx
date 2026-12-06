import { ModuleTitle, type TitleSegment } from '../components/common/ModuleTitle';
import { SegmentedTabs } from '../components/common/SegmentedTabs';
import { ChunkErrorBoundary } from '../components/common/ChunkErrorBoundary';
import { startTransition, Suspense, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, FlaskConical, PlayCircle } from 'lucide-react';
import { getChapterCatalogEntry } from '../data/chapterCatalog';
import { LABS_META } from '../data/labsMeta';
import { TRACER_IDS } from '../data/tracerCatalog';
import { LabStage, preloadLabById } from '../components/labs/LabStage';
import { preloadTracerHub, TracerHubPanel } from '../components/labs/loadTracerPanels';
import type { LabId } from '../types';
import { playSound } from '../utils/sound';

type HubMode = 'labs' | 'tracers';

const LABS_TITLE_SEGMENTS: TitleSegment[] = [
  { text: '交互' },
  { text: '原理实验室', em: true },
];

const labIndexLabels: Record<LabId, string> = {
  'pointer-memory': '指针与内存',
  'recursion-stack': '递归与调用栈',
  'linked-list-josephus': '链表与约瑟夫环',
  'deep-shallow-copy': '深浅拷贝',
  'inheritance-vtable': '虚表与多态',
  'concurrency-pool': '并发与线程池',
  'tcp-socket': 'TCP 与 Socket',
};

function prefetchLab(labId: LabId) {
  void preloadLabById(labId)?.catch(() => undefined);
}

function prefetchTracers() {
  void preloadTracerHub().catch(() => undefined);
}

export function LabsHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tracerParam = searchParams.get('tracer');
  const labParam = searchParams.get('lab');
  const requestedTracer = tracerParam && TRACER_IDS.includes(tracerParam) ? tracerParam : undefined;
  const requestedLab = LABS_META.find((lab) => lab.id === labParam);

  const [lastMode, setLastMode] = useState<HubMode>(tracerParam ? 'tracers' : 'labs');
  const [activeLabId, setActiveLabId] = useState<LabId>(requestedLab?.id ?? LABS_META[0].id);
  const [activeTracerId, setActiveTracerId] = useState(requestedTracer ?? TRACER_IDS[0]);
  const mode: HubMode = requestedTracer ? 'tracers' : requestedLab ? 'labs' : lastMode;
  const currentTracerId = requestedTracer ?? activeTracerId;

  const currentLab = (mode === 'labs' ? requestedLab : undefined) ??
    LABS_META.find((lab) => lab.id === activeLabId) ?? LABS_META[0];

  useEffect(() => {
    if (requestedTracer) {
      setLastMode('tracers');
      setActiveTracerId(requestedTracer);
    } else if (requestedLab) {
      setLastMode('labs');
      setActiveLabId(requestedLab.id);
    }
  }, [requestedTracer, requestedLab]);

  const targetChapter = getChapterCatalogEntry(currentLab.chapterId);
  const firstSectionId = targetChapter?.sections[0]?.id;

  const selectLab = (labId: LabId) => {
    if (mode !== 'labs' || currentLab.id !== labId) playSound('nav');
    startTransition(() => {
      setSearchParams({ lab: labId });
    });
  };

  const selectTracer = (tracerId: string) => {
    if (mode !== 'tracers' || currentTracerId !== tracerId) playSound('nav');
    startTransition(() => {
      setSearchParams({ tracer: tracerId });
    });
  };

  return (
    <main className="page-wide labs-hub">
      <div className="band-header">
        <div>
          <ModuleTitle variant="labs" segments={LABS_TITLE_SEGMENTS} />
          <p className="hub-intro">
            单步观察指针、内存、调用栈与网络如何随一行代码改变。
          </p>
        </div>

        <SegmentedTabs className="hub-mode-switch">
          <button
            type="button"
            className={`lab-tab-btn ${mode === 'labs' ? 'is-active' : ''}`}
            aria-pressed={mode === 'labs'}
            onMouseEnter={() => prefetchLab(currentLab.id)}
            onFocus={() => prefetchLab(currentLab.id)}
            onPointerDown={() => prefetchLab(currentLab.id)}
            onClick={() => selectLab(currentLab.id)}
          >
            <FlaskConical size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
            7 个核心原理实验室
          </button>
          <button
            type="button"
            className={`lab-tab-btn ${mode === 'tracers' ? 'is-active' : ''}`}
            aria-pressed={mode === 'tracers'}
            onMouseEnter={prefetchTracers}
            onFocus={prefetchTracers}
            onPointerDown={prefetchTracers}
            onClick={() => selectTracer(currentTracerId)}
          >
            <PlayCircle size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
            8 个逐行代码追踪器
          </button>
        </SegmentedTabs>
      </div>

      <Suspense fallback={
        <p className="lab-frame" role="status" style={{ color: 'var(--muted)' }}>
          {mode === 'tracers' ? '正在加载追踪器...' : '正在加载本实验...'}
        </p>
      }>
        {mode === 'labs' ? (
          <>
            <SegmentedTabs className="hub-selector-rail" role="group" aria-label="实验索引">
              {LABS_META.map((lab) => {
                const isSelected = lab.id === currentLab.id;
                return (
                  <button
                    key={lab.id}
                    type="button"
                    className={`hub-selector-chip ${isSelected ? 'is-active' : ''}`}
                    aria-pressed={isSelected}
                    title={lab.title}
                    onMouseEnter={() => prefetchLab(lab.id)}
                    onFocus={() => prefetchLab(lab.id)}
                    onPointerDown={() => prefetchLab(lab.id)}
                    onClick={() => selectLab(lab.id)}
                  >
                    {labIndexLabels[lab.id]}
                  </button>
                );
              })}
            </SegmentedTabs>

            <section aria-label={currentLab.title}>
              <LabStage labId={currentLab.id} bareSuspense />
              <div className="chapter-submeta" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <span>操作建议：{currentLab.guideLine}</span>
                {targetChapter && firstSectionId && (
                  <Link
                    to={`/study/${targetChapter.id}/${firstSectionId}`}
                    className="btn-secondary"
                    style={{ minHeight: 34, padding: '6px 14px', fontSize: 13 }}
                  >
                    前往第 {targetChapter.order} 章精读 <ArrowRight size={14} />
                  </Link>
                )}
              </div>
            </section>
          </>
        ) : (
          <ChunkErrorBoundary resetKey={currentTracerId} label="追踪器" className="lab-frame">
            <TracerHubPanel tracerId={currentTracerId} onSelectTracer={selectTracer} />
          </ChunkErrorBoundary>
        )}
      </Suspense>
    </main>
  );
}
