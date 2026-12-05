import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getChapterCatalogEntry } from '../../data/chapterCatalog';
import { CODE_TRACER_SCENES, getTracerById } from '../../data/tracers';
import { SegmentedTabs } from '../common/SegmentedTabs';
import { CodeExecutionTracer } from './CodeExecutionTracer';

export function TracerHubPanel({ tracerId, onSelectTracer }: {
  tracerId: string;
  onSelectTracer: (tracerId: string) => void;
}) {
  const currentTracer = getTracerById(tracerId) ?? CODE_TRACER_SCENES[0];
  const targetChapter = getChapterCatalogEntry(currentTracer.chapterId);
  const firstSectionId = targetChapter?.sections[0]?.id;

  return (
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
              onClick={() => onSelectTracer(scene.id)}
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
  );
}

export function EmbeddedTracers({ tracerIds }: { tracerIds: readonly string[] }) {
  return tracerIds.map((id) => {
    const scene = getTracerById(id);
    if (!scene) return null;
    return (
      <section key={scene.id} aria-label={scene.title} style={{ marginTop: 28 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <h2 style={{ fontSize: 20 }}>逐行执行追踪演示</h2>
          <Link
            to={`/labs?tracer=${scene.id}`}
            className="btn-ghost"
            style={{ minHeight: 32, padding: '4px 10px', fontSize: 13 }}
          >
            打开追踪器汇总 <ArrowRight size={13} />
          </Link>
        </div>
        <CodeExecutionTracer scene={scene} />
      </section>
    );
  });
}
