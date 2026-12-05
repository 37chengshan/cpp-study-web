import { useEffect, useLayoutEffect } from 'react';
import type { DependencyList, RefObject } from 'react';
import { TWEAKS_EVENT } from './tweaks';

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.(reducedMotionQuery).matches ||
    (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced')
  );
}

export function subscribeToMotionPreference(listener: () => void) {
  const preference = window.matchMedia?.(reducedMotionQuery);
  preference?.addEventListener('change', listener);
  window.addEventListener(TWEAKS_EVENT, listener);
  return () => {
    preference?.removeEventListener('change', listener);
    window.removeEventListener(TWEAKS_EVENT, listener);
  };
}

export function useRevealBatch(scopeRef: RefObject<HTMLElement>, selector: string, deps: DependencyList) {
  useBrowserLayoutEffect(() => {
    const scope = scopeRef.current;
    if (!scope || !('IntersectionObserver' in window) || !('animate' in Element.prototype)) return;

    const awaitingEntry = new Set<Element>();
    const animations = new Set<Animation>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const { target, boundingClientRect, rootBounds, isIntersecting } = entry;
        if (!awaitingEntry.has(target)) {
          // Only reveal items that started below the viewport, like the previous scroll trigger.
          if (!isIntersecting && boundingClientRect.top >= (rootBounds?.bottom ?? window.innerHeight)) {
            awaitingEntry.add(target);
          } else {
            observer.unobserve(target);
          }
          continue;
        }
        if (!isIntersecting) continue;
        observer.unobserve(target);
        awaitingEntry.delete(target);
        if (target.contains(document.activeElement) || prefersReducedMotion()) continue;

        const animation = target.animate(
          [
            { opacity: 0.6, translate: '0 12px' },
            { opacity: 1, translate: '0 0' },
          ],
          { duration: 320, easing: 'cubic-bezier(0.215, 0.61, 0.355, 1)' },
        );
        animations.add(animation);
        animation.onfinish = () => { animations.delete(animation); };
      }
    });
    const clear = () => {
      observer.disconnect();
      awaitingEntry.clear();
      for (const animation of animations) animation.cancel();
      animations.clear();
    };
    const install = () => {
      clear();
      if (!prefersReducedMotion()) scope.querySelectorAll(selector).forEach((card) => observer.observe(card));
    };
    install();
    const unsubscribe = subscribeToMotionPreference(install);
    return () => {
      unsubscribe();
      clear();
    };
  }, [scopeRef, selector, ...deps]);
}

export function useScrollProgressBar(
  barRef: RefObject<HTMLElement>,
  containerRef: RefObject<HTMLElement>,
  sectionId: string,
  contentReady: boolean,
) {
  useBrowserLayoutEffect(() => {
    const container = containerRef.current;
    const bar = barRef.current;
    if (!container || !bar) return;

    let frame = 0;
    let needsMeasurement = true;
    let start = 0;
    let distance = 0;
    let previous = -1;
    const update = () => {
      frame = 0;
      const scroll = window.scrollY;
      if (needsMeasurement) {
        const bounds = container.getBoundingClientRect();
        start = scroll + bounds.top;
        distance = bounds.height - window.innerHeight;
        bar.dataset.scrollable = String(distance > 0);
        needsMeasurement = false;
      }
      // If the whole article fits in the viewport, keep the progress bar hidden.
      const progress = distance > 0 ? Math.max(0, Math.min(1, (scroll - start) / distance)) : 0;
      if (progress !== previous) {
        bar.style.transform = `scaleX(${progress})`;
        previous = progress;
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const invalidate = () => {
      needsMeasurement = true;
      schedule();
    };
    const sizeObserver = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(invalidate);
    sizeObserver?.observe(container);
    sizeObserver?.observe(document.body);
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', invalidate, { passive: true });
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', invalidate);
      sizeObserver?.disconnect();
      window.cancelAnimationFrame(frame);
      bar.style.removeProperty('transform');
      delete bar.dataset.scrollable;
    };
  }, [barRef, containerRef, sectionId, contentReady]);
}
