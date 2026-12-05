import { useLayoutEffect } from 'react';
import { prefersReducedMotion, subscribeToMotionPreference } from './motion';

const MAG_SELECTOR = '.editorial-lab-pill, .editorial-hero .btn-primary, .tweaks-trigger';
const PROBE_SELECTOR = '.lab-canvas, .hero-particle-stage';
const SEC_HEAD_SELECTOR = '.editorial-sec-head, .editorial-hero-foot';

function clampRatio(v: number): number {
  return Math.max(-1, Math.min(1, v));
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

export function usePointerMicroEffects(pathname: string) {
  useLayoutEffect(() => {
    const fineMql = window.matchMedia?.('(hover: hover) and (pointer: fine)');

    let activeMag: HTMLElement | null = null;
    let activeProbe: HTMLElement | null = null;
    let activeIdx: HTMLElement | null = null;

    let rafId = 0;
    let pointer: { x: number; y: number } | null = null;

    const resetAll = () => {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      pointer = null;
      clearMag(activeMag);
      clearProbe(activeProbe);
      clearIdx(activeIdx);
      activeMag = null;
      activeProbe = null;
      activeIdx = null;
    };

    const isEnabled = () => Boolean(fineMql?.matches) && !prefersReducedMotion();

    const flush = () => {
      rafId = 0;
      if (!pointer || !isEnabled()) return;
      const { x, y } = pointer;
      const el = document.elementFromPoint(x, y);

      // 1. Magnetic buttons & pills
      const nextMag = (el?.closest(MAG_SELECTOR) as HTMLElement | null) ?? null;
      if (activeMag && activeMag !== nextMag) clearMag(activeMag);
      activeMag = nextMag;
      if (activeMag) {
        const r = activeMag.getBoundingClientRect();
        const nx = clampRatio((x - (r.left + r.width * 0.5)) / Math.max(1, r.width * 0.5));
        const ny = clampRatio((y - (r.top + r.height * 0.5)) / Math.max(1, r.height * 0.5));
        activeMag.style.setProperty('--mag-x', `${(nx * 3.5).toFixed(2)}px`);
        activeMag.style.setProperty('--mag-y', `${(ny * 2.5).toFixed(2)}px`);
      }

      // 2. Lab 20px dot-matrix probe glow
      const nextProbe = (el?.closest(PROBE_SELECTOR) as HTMLElement | null) ?? null;
      if (activeProbe && activeProbe !== nextProbe) clearProbe(activeProbe);
      activeProbe = nextProbe;
      if (activeProbe) {
        const r = activeProbe.getBoundingClientRect();
        activeProbe.style.setProperty('--probe-x', `${(x - r.left + activeProbe.scrollLeft).toFixed(1)}px`);
        activeProbe.style.setProperty('--probe-y', `${(y - r.top + activeProbe.scrollTop).toFixed(1)}px`);
        activeProbe.style.setProperty('--probe-o', '1');
      }

      // 3. Oversized section index parallax
      const nextHead = (el?.closest(SEC_HEAD_SELECTOR) as HTMLElement | null) ?? null;
      const nextIdx = (nextHead?.querySelector('.editorial-idx') as HTMLElement | null) ?? null;
      if (activeIdx && activeIdx !== nextIdx) clearIdx(activeIdx);
      activeIdx = nextIdx;
      if (activeIdx && nextHead) {
        const r = nextHead.getBoundingClientRect();
        const nx = clampRatio((x - (r.left + r.width * 0.5)) / Math.max(1, r.width * 0.5));
        const ny = clampRatio((y - (r.top + r.height * 0.5)) / Math.max(1, r.height * 0.5));
        activeIdx.style.setProperty('--idx-x', `${(nx * 4.5).toFixed(2)}px`);
        activeIdx.style.setProperty('--idx-y', `${(ny * 3.5).toFixed(2)}px`);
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
      pointer = { x: e.clientX, y: e.clientY };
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
    window.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('blur', resetAll);
    const unsubscribe = subscribeToMotionPreference(onPolicyChange);
    fineMql?.addEventListener('change', onPolicyChange);

    return () => {
      resetAll();
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', resetAll);
      document.removeEventListener('pointercancel', resetAll);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('blur', resetAll);
      unsubscribe();
      fineMql?.removeEventListener('change', onPolicyChange);
    };
  }, [pathname]);
}
