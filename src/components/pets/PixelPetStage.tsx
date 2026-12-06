import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPetStage } from '../../pets/stage';
import { PET_CANVAS_HEIGHT, PET_CANVAS_WIDTH, PET_LABELS, type ActivePetKind } from '../../pets/sprites';
import { getUnlockedPetBadges, resolveEffectivePetBadge } from '../../utils/petCompanion';
import { loadTweaks, parseTweaks, TWEAKS_EVENT, type PetBadgeId, type TweaksState } from '../../utils/tweaks';

function LivePet({
  kind,
  badge,
  routeKey,
}: {
  kind: ActivePetKind;
  badge: PetBadgeId;
  routeKey: string;
}) {
  const entity = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const initialKind = useRef(kind);
  const initialBadge = useRef(badge);
  const stage = useRef<ReturnType<typeof createPetStage> | null>(null);

  useLayoutEffect(() => {
    if (!entity.current || !canvas.current) return;
    const controller = createPetStage(entity.current, canvas.current, initialKind.current, {
      bubbleEl: bubble.current,
      initialBadge: initialBadge.current,
    });
    stage.current = controller;
    return () => {
      controller.destroy();
      stage.current = null;
    };
  }, []);

  useLayoutEffect(() => stage.current?.setKind(kind), [kind]);
  useLayoutEffect(() => stage.current?.setBadge(badge), [badge]);
  useLayoutEffect(() => stage.current?.refreshRoute(), [routeKey]);

  return (
    <div className="pet-stage-overlay">
      <button
        type="button"
        className="pet-entity"
        data-pixel-pet-entity="true"
        data-pet-kind={kind}
        data-pet-badge={badge}
        aria-label={`${PET_LABELS[kind]}，点击互动，拖动换位`}
        ref={entity}
      >
        <span ref={bubble} className="pet-bubble" aria-live="polite" hidden />
        <canvas ref={canvas} width={PET_CANVAS_WIDTH} height={PET_CANVAS_HEIGHT} aria-hidden="true" />
      </button>
    </div>
  );
}

export function PixelPetStage({
  routeKey,
  suspended = false,
  completedSectionIds = [],
}: {
  routeKey: string;
  suspended?: boolean;
  completedSectionIds?: readonly string[];
}) {
  const [tweaks, setTweaks] = useState(() => loadTweaks());
  useLayoutEffect(() => {
    const onTweaksChange = (event: Event) => {
      setTweaks(parseTweaks((event as CustomEvent<TweaksState>).detail));
    };
    window.addEventListener(TWEAKS_EVENT, onTweaksChange);
    return () => window.removeEventListener(TWEAKS_EVENT, onTweaksChange);
  }, []);

  const unlockedBadges = useMemo(
    () => getUnlockedPetBadges(completedSectionIds),
    [completedSectionIds],
  );
  const effectiveBadge = resolveEffectivePetBadge(tweaks.petBadge, unlockedBadges);

  return suspended || tweaks.pet === 'off' ? null : (
    <LivePet kind={tweaks.pet} badge={effectiveBadge} routeKey={routeKey} />
  );
}
