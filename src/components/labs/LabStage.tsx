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

export function preloadLabById(labId: string) {
  return Object.hasOwn(labModules, labId) ? labModules[labId as LabId].preload() : undefined;
}

export function LabStage({ labId, bareSuspense = false }: { labId: LabId; bareSuspense?: boolean }) {
  const { Component } = labModules[labId];
  const content = bareSuspense ? (
    <Component />
  ) : (
    <Suspense fallback={
      <p className="lab-frame" role="status" style={{ color: 'var(--muted)' }}>正在加载本实验...</p>
    }>
      <Component />
    </Suspense>
  );
  return (
    <ChunkErrorBoundary resetKey={labId} label="本实验" className="lab-frame">
      {content}
    </ChunkErrorBoundary>
  );
}
