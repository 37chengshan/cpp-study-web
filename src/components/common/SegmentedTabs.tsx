import { useLayoutEffect, useRef } from 'react';
import type { ComponentPropsWithoutRef, RefObject } from 'react';

export function useSegmentIndicator(ref: RefObject<HTMLElement>) {
  useLayoutEffect(() => {
    const group = ref.current;
    if (!group) return;
    const measure = () => {
      const current = group.querySelector<HTMLElement>(':scope > .is-active');
      group.style.setProperty('--segment-opacity', current ? '1' : '0');
      if (!current) return;
      group.style.setProperty('--segment-x', `${current.offsetLeft}px`);
      group.style.setProperty('--segment-y', `${current.offsetTop}px`);
      group.style.setProperty('--segment-width', `${current.offsetWidth}px`);
      group.style.setProperty('--segment-height', `${current.offsetHeight}px`);
    };
    const resize = new ResizeObserver(measure);
    const mutation = new MutationObserver(measure);
    resize.observe(group);
    Array.from(group.children).forEach((child) => {
      if (!child.classList.contains('segment-indicator')) resize.observe(child);
    });
    mutation.observe(group, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-current', 'aria-selected'], childList: true });
    measure();
    return () => {
      resize.disconnect();
      mutation.disconnect();
    };
  }, [ref]);
}

export function SegmentedTabs({ children, className = 'lab-tabs', ...props }: ComponentPropsWithoutRef<'div'>) {
  const ref = useRef<HTMLDivElement>(null);
  useSegmentIndicator(ref);
  return (
    <div {...props} className={`${className} segmented-track`} ref={ref}>
      <span className="segment-indicator" aria-hidden="true" />
      {children}
    </div>
  );
}
