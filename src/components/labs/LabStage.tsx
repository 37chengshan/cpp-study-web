import type { LabId } from '../../types';
import { PointerMemoryLab } from './PointerMemoryLab';
import { DeepShallowCopyLab } from './DeepShallowCopyLab';
import { LinkedListJosephusLab } from './LinkedListJosephusLab';
import { RecursionStackLab } from './RecursionStackLab';
import { InheritanceVtableLab } from './InheritanceVtableLab';
import { ConcurrencyPoolLab } from './ConcurrencyPoolLab';
import { TcpSocketLab } from './TcpSocketLab';

interface LabStageProps {
  labId: LabId;
}

export function LabStage({ labId }: LabStageProps) {
  switch (labId) {
    case 'pointer-memory':
      return <PointerMemoryLab />;
    case 'deep-shallow-copy':
      return <DeepShallowCopyLab />;
    case 'linked-list-josephus':
      return <LinkedListJosephusLab />;
    case 'recursion-stack':
      return <RecursionStackLab />;
    case 'inheritance-vtable':
      return <InheritanceVtableLab />;
    case 'concurrency-pool':
      return <ConcurrencyPoolLab />;
    case 'tcp-socket':
      return <TcpSocketLab />;
  }
}
