import { useLayoutEffect } from 'react';
import { prefersReducedMotion, subscribeToMotionPreference } from './motion';

const MAG_SELECTOR = '.editorial-lab-pill, .editorial-hero .btn-primary, .tweaks-trigger';
const PROBE_SELECTOR = '.lab-canvas, .hero-particle-stage';
const SEC_HEAD_SELECTOR = '.editorial-sec-head, .editorial-hero-foot';
const GLOW_SELECTOR = '.chapter-card, .roadmap-tile, .metric-item, .quiz-card';

function clampRatio(v: number): number {
  return Math.max(-1, Math.min(1, v));
}

function shiftFromCenter(
  element: HTMLElement, rect: DOMRect, x: number, y: number, prefix: string, dx: number, dy: number,
) {
  const halfWidth = rect.width * 0.5;
  const halfHeight = rect.height * 0.5;
  const nx = clampRatio((x - (rect.left + halfWidth)) / Math.max(1, halfWidth));
  const ny = clampRatio((y - (rect.top + halfHeight)) / Math.max(1, halfHeight));
  element.style.setProperty(`${prefix}-x`, `${(nx * dx).toFixed(2)}px`);
  element.style.setProperty(`${prefix}-y`, `${(ny * dy).toFixed(2)}px`);
}

function clearMag(el: HTMLElement | null) {
  if (!el) return;
  el.style.removeProperty('--mag-x');
  el.style.removeProperty('--mag-y');
}

function clearProbe(el: HTMLElement | null) {
  if (!el) return;
  el.style.removeProperty('--probe-o');
  el.style.removeProperty('--probe-x');
  el.style.removeProperty('--probe-y');
}

function clearIdx(el: HTMLElement | null) {
  if (!el) return;
  el.style.removeProperty('--idx-x');
  el.style.removeProperty('--idx-y');
}

function clearGlow(el: HTMLElement | null) {
  if (!el) return;
  el.style.removeProperty('--glow-o');
  el.style.removeProperty('--glow-x');
  el.style.removeProperty('--glow-y');
}

export function usePointerMicroEffects(pathname: string) {
  useLayoutEffect(() => {
    const fineMql = window.matchMedia?.('(hover: hover) and (pointer: fine)');

    let activeMag: HTMLElement | null = null;
    let activeProbe: HTMLElement | null = null;
    let activeIdx: HTMLElement | null = null;
    let activeGlow: HTMLElement | null = null;

    let rafId = 0;
    let pointer: { x: number; y: number; target: Element | null; fromScroll: boolean } | null = null;

    const resetAll = () => {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      pointer = null;
      clearMag(activeMag);
      clearProbe(activeProbe);
      clearIdx(activeIdx);
      clearGlow(activeGlow);
      activeMag = null;
      activeProbe = null;
      activeIdx = null;
      activeGlow = null;
    };

    const isEnabled = () => Boolean(fineMql?.matches) && !prefersReducedMotion();

    const flush = () => {
      rafId = 0;
      if (!pointer || !isEnabled()) return;
      const { x, y, fromScroll } = pointer;
      // Avoid a full-document hit-test on every pointermove; only re-hit-test on scroll when active.
      const el = fromScroll
        ? document.elementFromPoint(x, y)
        : (pointer.target?.isConnected ? pointer.target : document.elementFromPoint(x, y));
      const nextMag = el?.closest<HTMLElement>(MAG_SELECTOR) ?? null;
      const nextProbe = el?.closest<HTMLElement>(PROBE_SELECTOR) ?? null;
      const nextHead = el?.closest<HTMLElement>(SEC_HEAD_SELECTOR);
      const nextIdx = nextHead?.querySelector<HTMLElement>('.editorial-idx') ?? null;
      const nextGlow = el?.closest<HTMLElement>(GLOW_SELECTOR) ?? null;
      const magRect = nextMag?.getBoundingClientRect();
      const probeRect = nextProbe?.getBoundingClientRect();
      const probeX = probeRect && nextProbe ? x - probeRect.left + nextProbe.scrollLeft : 0;
      const probeY = probeRect && nextProbe ? y - probeRect.top + nextProbe.scrollTop : 0;
      const headRect = nextIdx && nextHead?.getBoundingClientRect();
      const glowRect = nextGlow?.getBoundingClientRect();

      if (activeMag && activeMag !== nextMag) clearMag(activeMag);
      if (activeProbe && activeProbe !== nextProbe) clearProbe(activeProbe);
      if (activeIdx && activeIdx !== nextIdx) clearIdx(activeIdx);
      if (activeGlow && activeGlow !== nextGlow) clearGlow(activeGlow);
      activeMag = nextMag;
      activeProbe = nextProbe;
      activeIdx = nextIdx;
      activeGlow = nextGlow;
      if (activeMag && magRect) shiftFromCenter(activeMag, magRect, x, y, '--mag', 3.5, 2.5);
      if (activeProbe) {
        activeProbe.style.setProperty('--probe-x', `${probeX.toFixed(1)}px`);
        activeProbe.style.setProperty('--probe-y', `${probeY.toFixed(1)}px`);
        activeProbe.style.setProperty('--probe-o', '1');
      }
      if (activeIdx && headRect) shiftFromCenter(activeIdx, headRect, x, y, '--idx', 4.5, 3.5);
      if (activeGlow && glowRect) {
        activeGlow.style.setProperty('--glow-x', `${(x - glowRect.left).toFixed(1)}px`);
        activeGlow.style.setProperty('--glow-y', `${(y - glowRect.top).toFixed(1)}px`);
        activeGlow.style.setProperty('--glow-o', '1');
      }
    };

    const schedule = () => {
      if (pointer && !rafId) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      if (!isEnabled()) return;
      pointer = {
        x: e.clientX,
        y: e.clientY,
        target: e.target instanceof Element ? e.target : null,
        fromScroll: false,
      };
      schedule();
    };

    const onScroll = () => {
      // Zero work during normal page scrolling unless an interactive surface is actively hovered.
      if (!pointer || (!activeMag && !activeProbe && !activeIdx && !activeGlow)) return;
      pointer.fromScroll = true;
      schedule();
    };

    const onPolicyChange = () => {
      if (!isEnabled()) {
        resetAll();
      }
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', resetAll);
    document.addEventListener('pointercancel', resetAll);
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('blur', resetAll);
    const unsubscribe = subscribeToMotionPreference(onPolicyChange);
    fineMql?.addEventListener('change', onPolicyChange);

    return () => {
      resetAll();
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', resetAll);
      document.removeEventListener('pointercancel', resetAll);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('blur', resetAll);
      unsubscribe();
      fineMql?.removeEventListener('change', onPolicyChange);
    };
  }, [pathname]);
}
