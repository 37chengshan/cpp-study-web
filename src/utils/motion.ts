import { useEffect, useLayoutEffect } from 'react';
import type { DependencyList, RefObject } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { TWEAKS_EVENT } from './tweaks';

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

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

export function useGsapContext<T extends Element>(
  scopeRef: RefObject<T>,
  setup: (scope: T, context: gsap.Context, reduced: boolean) => void,
  deps: DependencyList,
  refresh = false,
) {
  useBrowserLayoutEffect(() => {
    const scope = scopeRef.current;
    if (!scope) return;
    const preference = window.matchMedia?.(reducedMotionQuery);
    let context: gsap.Context;
    const install = () => {
      context?.revert();
      context = gsap.context((current) => setup(scope, current, prefersReducedMotion()), scope);
      if (refresh) ScrollTrigger.refresh(true);
    };
    install();
    preference?.addEventListener('change', install);
    window.addEventListener(TWEAKS_EVENT, install);
    return () => {
      preference?.removeEventListener('change', install);
      window.removeEventListener(TWEAKS_EVENT, install);
      context?.revert();
    };
  }, [scopeRef, refresh, ...deps]);
}

export function useRevealBatch(scopeRef: RefObject<HTMLElement>, selector: string, deps: DependencyList) {
  useGsapContext(scopeRef, (scope, context, reduced) => {
    if (reduced) return;
    const cards = Array.from(scope.querySelectorAll<HTMLElement>(selector)).filter(
      (card) => card.getBoundingClientRect().top >= window.innerHeight,
    );
    if (!cards.length) return;
    ScrollTrigger.batch(cards, {
      start: 'top bottom',
      once: true,
      onEnter: (entries) => context.add(() => {
        gsap.fromTo(entries.filter((entry) => !entry.contains(document.activeElement)),
          { opacity: 0.6, y: 12 },
          { opacity: 1, y: 0, duration: 0.32, ease: 'power2.out', overwrite: true, clearProps: 'opacity,transform' });
      }),
    });
  }, [selector, ...deps], true);
}

export function useScrollProgressBar(barRef: RefObject<HTMLElement>, containerRef: RefObject<HTMLElement>, key: string) {
  useGsapContext(containerRef, (container, _context, reduced) => {
    if (!barRef.current) return;
    gsap.fromTo(barRef.current, { scaleX: 0 }, {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: { trigger: container, start: 'top top', end: 'bottom bottom', scrub: reduced || 0.15 },
    });
  }, [barRef, key], true);
}

export { gsap };
