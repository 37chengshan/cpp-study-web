import { useLayoutEffect, useRef } from 'react';
import { renderMiniPet, type ActivePetKind } from '../../pets/sprites';

export function PetMiniIcon({ kind }: { kind: ActivePetKind }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const icon = canvas.current;
    if (!icon) return;
    const draw = () => renderMiniPet(icon, kind);
    draw();
    const observer = new MutationObserver(draw);
    observer.observe(icon.ownerDocument.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });
    return () => observer.disconnect();
  }, [kind]);

  return <canvas ref={canvas} width={20} height={14} aria-hidden="true" />;
}
