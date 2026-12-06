import { useLayoutEffect, useRef, useState } from 'react';
import { createPetStage } from '../../pets/stage';
import { PET_CANVAS_HEIGHT, PET_CANVAS_WIDTH, PET_LABELS, type ActivePetKind } from '../../pets/sprites';
import { loadTweaks, parseTweaks, TWEAKS_EVENT, type TweaksState } from '../../utils/tweaks';

function LivePet({ kind, routeKey }: { kind: ActivePetKind; routeKey: string }) {
  const entity = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const initialKind = useRef(kind);
  const stage = useRef<ReturnType<typeof createPetStage> | null>(null);

  useLayoutEffect(() => {
    if (!entity.current || !canvas.current) return;
    const controller = createPetStage(entity.current, canvas.current, initialKind.current);
    stage.current = controller;
    return () => {
      controller.destroy();
      stage.current = null;
    };
  }, []);

  useLayoutEffect(() => stage.current?.setKind(kind), [kind]);
  useLayoutEffect(() => stage.current?.refreshRoute(), [routeKey]);

  return (
    <div className="pet-stage-overlay">
      <button
        type="button"
        className="pet-entity"
        data-pixel-pet-entity="true"
        data-pet-kind={kind}
        aria-label={`${PET_LABELS[kind]}，点击互动，拖动换位`}
        ref={entity}
      >
        <canvas ref={canvas} width={PET_CANVAS_WIDTH} height={PET_CANVAS_HEIGHT} aria-hidden="true" />
      </button>
    </div>
  );
}

export function PixelPetStage({ routeKey, suspended = false }: { routeKey: string; suspended?: boolean }) {
  const [kind, setKind] = useState(() => loadTweaks().pet);
  useLayoutEffect(() => {
    const onTweaksChange = (event: Event) => {
      setKind(parseTweaks((event as CustomEvent<TweaksState>).detail).pet);
    };
    window.addEventListener(TWEAKS_EVENT, onTweaksChange);
    return () => window.removeEventListener(TWEAKS_EVENT, onTweaksChange);
  }, []);

  return suspended || kind === 'off' ? null : <LivePet kind={kind} routeKey={routeKey} />;
}
