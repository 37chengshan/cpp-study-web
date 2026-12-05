import { Suspense } from 'react';
import type { LabId } from '../../types';
import { createLoadableComponent } from '../../utils/loadableComponent';
import { ChunkErrorBoundary } from '../common/ChunkErrorBoundary';

const labModules = {
  'pointer-memory': createLoadableComponent(() =>
    import('./PointerMemoryLab').then((module) => module.PointerMemoryLab)),
  'deep-shallow-copy': createLoadableComponent(() =>
    import('./DeepShallowCopyLab').then((module) => module.DeepShallowCopyLab)),
  'linked-list-josephus': createLoadableComponent(() =>
    import('./LinkedListJosephusLab').then((module) => module.LinkedListJosephusLab)),
  'recursion-stack': createLoadableComponent(() =>
    import('./RecursionStackLab').then((module) => module.RecursionStackLab)),
  'inheritance-vtable': createLoadableComponent(() =>
    import('./InheritanceVtableLab').then((module) => module.InheritanceVtableLab)),
  'concurrency-pool': createLoadableComponent(() =>
    import('./ConcurrencyPoolLab').then((module) => module.ConcurrencyPoolLab)),
  'tcp-socket': createLoadableComponent(() =>
    import('./TcpSocketLab').then((module) => module.TcpSocketLab)),
} satisfies Record<LabId, unknown>;

export function preloadLabById(labId: LabId) {
  return labModules[labId].preload();
}

export function LabStage({ labId }: { labId: LabId }) {
  const { Component } = labModules[labId];
  return (
    <ChunkErrorBoundary resetKey={labId} label="本实验" className="lab-frame">
      <Suspense fallback={
        <p className="lab-frame" role="status" style={{ color: 'var(--muted)' }}>正在加载本实验...</p>
      }>
        <Component />
      </Suspense>
    </ChunkErrorBoundary>
  );
}
