import { ModuleTitle, type TitleSegment } from '../components/common/ModuleTitle';
import { SegmentedTabs } from '../components/common/SegmentedTabs';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, FlaskConical, PlayCircle } from 'lucide-react';
import { getChapterById } from '../data/chapters';
import { LABS_META } from '../data/labsMeta';
import { CODE_TRACER_SCENES } from '../data/tracers';
import { CodeExecutionTracer, LabStage } from '../components/labs';
import type { LabId } from '../types';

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

export function LabsHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTracer = searchParams.get('tracer');
  const initialLab = searchParams.get('lab') as LabId | null;

  const [mode, setMode] = useState<HubMode>(initialTracer ? 'tracers' : 'labs');
  const [activeLabId, setActiveLabId] = useState<LabId>(
    LABS_META.some((l) => l.id === initialLab)
      ? (initialLab as LabId)
      : LABS_META[0].id
  );
  const [activeTracerId, setActiveTracerId] = useState<string>(
    CODE_TRACER_SCENES.some((t) => t.id === initialTracer)
      ? (initialTracer as string)
      : CODE_TRACER_SCENES[0].id
  );

  useEffect(() => {
    const tracerParam = searchParams.get('tracer');
    const labParam = searchParams.get('lab') as LabId | null;
    if (tracerParam && CODE_TRACER_SCENES.some((t) => t.id === tracerParam)) {
      setMode('tracers');
      setActiveTracerId(tracerParam);
    } else if (labParam && LABS_META.some((l) => l.id === labParam)) {
      setMode('labs');
      setActiveLabId(labParam);
    }
  }, [searchParams]);

  const currentLab =
    LABS_META.find((l) => l.id === activeLabId) ?? LABS_META[0];
  const currentTracer =
    CODE_TRACER_SCENES.find((t) => t.id === activeTracerId) ??
    CODE_TRACER_SCENES[0];

  const targetChapterId =
    mode === 'labs' ? currentLab.chapterId : currentTracer.chapterId;
  const targetChapter = getChapterById(targetChapterId);
  const firstSectionId = targetChapter?.sections[0]?.id;

  const selectLab = (labId: LabId) => {
    setMode('labs');
    setActiveLabId(labId);
    setSearchParams({ lab: labId });
  };

  const selectTracer = (tracerId: string) => {
    setMode('tracers');
    setActiveTracerId(tracerId);
    setSearchParams({ tracer: tracerId });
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
            onClick={() => selectLab(currentLab.id)}
          >
            <FlaskConical size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
            7 个核心原理实验室
          </button>
          <button
            type="button"
            className={`lab-tab-btn ${mode === 'tracers' ? 'is-active' : ''}`}
            aria-pressed={mode === 'tracers'}
            onClick={() => selectTracer(currentTracer.id)}
          >
            <PlayCircle size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
            8 个逐行代码追踪器
          </button>
        </SegmentedTabs>
      </div>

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
                  onClick={() => selectLab(lab.id)}
                >
                  {labIndexLabels[lab.id]}
                </button>
              );
            })}
          </SegmentedTabs>

          <section aria-label={currentLab.title}>
            <LabStage labId={currentLab.id} />
            <div className="chapter-submeta" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <span>操作建议：{currentLab.guideLine}</span>
              {firstSectionId && (
                <Link
                  to={`/study/${targetChapterId}/${firstSectionId}`}
                  className="btn-secondary"
                  style={{ minHeight: 34, padding: '6px 14px', fontSize: 13 }}
                >
                  前往第 {targetChapter?.order} 章精读 <ArrowRight size={14} />
                </Link>
              )}
            </div>
          </section>
        </>
      ) : (
        <>
          <SegmentedTabs className="hub-selector-rail" role="group" aria-label="实验索引">
            {CODE_TRACER_SCENES.map((scene) => {
              const isSelected = scene.id === currentTracer.id;
              return (
                <button
                  key={scene.id}
                  type="button"
                  className={`hub-selector-chip ${isSelected ? 'is-active' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => selectTracer(scene.id)}
                >
                  {scene.title}
                </button>
              );
            })}
          </SegmentedTabs>

          <section aria-label={currentTracer.title}>
            <CodeExecutionTracer scene={currentTracer} />
            <div className="chapter-submeta" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <span>共 {currentTracer.steps.length} 步内存与控制流推演</span>
              {firstSectionId && (
                <Link
                  to={`/study/${targetChapterId}/${firstSectionId}`}
                  className="btn-secondary"
                  style={{ minHeight: 34, padding: '6px 14px', fontSize: 13 }}
                >
                  前往第 {targetChapter?.order} 章精读 <ArrowRight size={14} />
                </Link>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
