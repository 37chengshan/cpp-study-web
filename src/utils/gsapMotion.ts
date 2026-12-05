import { useEffect, useLayoutEffect } from 'react';
import type { DependencyList, RefObject } from 'react';
import { gsap } from 'gsap';
import { prefersReducedMotion, subscribeToMotionPreference } from './motion';

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function useGsapContext<T extends Element>(
  scopeRef: RefObject<T>,
  setup: (scope: T, context: gsap.Context, reduced: boolean) => void,
  deps: DependencyList,
) {
  useBrowserLayoutEffect(() => {
    const scope = scopeRef.current;
    if (!scope) return;
    let context: gsap.Context;
    const install = () => {
      context?.revert();
      context = gsap.context((current) => setup(scope, current, prefersReducedMotion()), scope);
    };
    install();
    const unsubscribe = subscribeToMotionPreference(install);
    return () => {
      unsubscribe();
      context.revert();
    };
  }, [scopeRef, ...deps]);
}

export { gsap };
