import { useLayoutEffect, useRef } from 'react';
import type { ComponentPropsWithoutRef, RefObject } from 'react';

export function useSegmentIndicator(ref: RefObject<HTMLElement>) {
  useLayoutEffect(() => {
    const group = ref.current;
    if (!group) return;
    let readyFrame = 0;
    let hadActive = false;
    const scheduleReady = () => {
      if (typeof window === 'undefined') return;
      if (readyFrame) window.cancelAnimationFrame(readyFrame);
      readyFrame = window.requestAnimationFrame(() => {
        readyFrame = 0;
        group.dataset.segmentReady = 'true';
      });
    };
    const measure = () => {
      const current = group.querySelector<HTMLElement>(':scope > .is-active');
      if (!current) {
        hadActive = false;
        group.style.setProperty('--segment-opacity', '0');
        return;
      }
      const activatingFromNone = !hadActive;
      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = current;
      hadActive = true;
      if (activatingFromNone && group.dataset.segmentReady === 'true') {
        delete group.dataset.segmentReady;
        scheduleReady();
      }
      group.style.setProperty('--segment-opacity', '1');
      group.style.setProperty('--segment-x', `${offsetLeft}px`);
      group.style.setProperty('--segment-y', `${offsetTop}px`);
      group.style.setProperty('--segment-width', `${offsetWidth}px`);
      group.style.setProperty('--segment-height', `${offsetHeight}px`);
    };
    const resize = new ResizeObserver(measure);
    const mutation = new MutationObserver(measure);
    resize.observe(group);
    Array.from(group.children).forEach((child) => {
      if (!child.classList.contains('segment-indicator')) resize.observe(child);
    });
    mutation.observe(group, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-current', 'aria-selected'], childList: true });
    measure();
    scheduleReady();
    return () => {
      if (readyFrame && typeof window !== 'undefined') {
        window.cancelAnimationFrame(readyFrame);
      }
      delete group.dataset.segmentReady;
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
