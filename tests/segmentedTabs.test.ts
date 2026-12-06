import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SegmentedTabs } from '../src/components/common/SegmentedTabs';

let root: Root;
let host: HTMLDivElement;

const layoutBox = new WeakMap<HTMLElement, { left: number; top: number; width: number; height: number }>();

function installLayoutGetters() {
  const origLeft = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetLeft');
  const origTop = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop');
  const origWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
  const origHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');

  Object.defineProperties(HTMLElement.prototype, {
    offsetLeft: { configurable: true, get() { return layoutBox.get(this)?.left ?? (this.dataset?.segLeft ? Number(this.dataset.segLeft) : 0); } },
    offsetTop: { configurable: true, get() { return layoutBox.get(this)?.top ?? (this.dataset?.segTop ? Number(this.dataset.segTop) : 0); } },
    offsetWidth: { configurable: true, get() { return layoutBox.get(this)?.width ?? (this.dataset?.segWidth ? Number(this.dataset.segWidth) : 0); } },
    offsetHeight: { configurable: true, get() { return layoutBox.get(this)?.height ?? (this.dataset?.segHeight ? Number(this.dataset.segHeight) : 0); } },
  });

  return () => {
    if (origLeft) Object.defineProperty(HTMLElement.prototype, 'offsetLeft', origLeft);
    if (origTop) Object.defineProperty(HTMLElement.prototype, 'offsetTop', origTop);
    if (origWidth) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', origWidth);
    if (origHeight) Object.defineProperty(HTMLElement.prototype, 'offsetHeight', origHeight);
  };
}

describe('SegmentedTabs initial mount and ready state', () => {
  let rafQueue: Array<{ id: number; cb: FrameRequestCallback }>;
  let nextRafId: number;
  let cancelSpy: ReturnType<typeof vi.fn>;
  let restoreLayout: (() => void) | undefined;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    });
    restoreLayout = installLayoutGetters();
    rafQueue = [];
    nextRafId = 1;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      const id = nextRafId++;
      rafQueue.push({ id, cb });
      return id;
    });
    cancelSpy = vi.fn((id: number) => {
      rafQueue = rafQueue.filter((item) => item.id !== id);
    });
    vi.stubGlobal('cancelAnimationFrame', cancelSpy);
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    restoreLayout?.();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function flushRaf() {
    const batch = rafQueue.splice(0, rafQueue.length);
    for (const item of batch) item.cb(performance.now());
  }

  it('measures indicator geometry synchronously without transition and enables transitions on the next frame', async () => {
    act(() => {
      root.render(
        createElement(
          SegmentedTabs,
          { className: 'hub-selector-rail' },
          createElement('button', {
            key: 'a', type: 'button', className: 'hub-selector-chip is-active',
            'data-seg-left': '10', 'data-seg-top': '5', 'data-seg-width': '84', 'data-seg-height': '30',
          }, 'A'),
          createElement('button', {
            key: 'b', type: 'button', className: 'hub-selector-chip',
            'data-seg-left': '100', 'data-seg-top': '5', 'data-seg-width': '92', 'data-seg-height': '30',
          }, 'B'),
        ),
      );
    });

    const track = host.querySelector<HTMLElement>('.segmented-track')!;
    expect(track.dataset.segmentReady).toBeUndefined();
    expect(track.style.getPropertyValue('--segment-opacity')).toBe('1');
    expect(track.style.getPropertyValue('--segment-x')).toBe('10px');
    expect(track.style.getPropertyValue('--segment-y')).toBe('5px');
    expect(track.style.getPropertyValue('--segment-width')).toBe('84px');
    expect(track.style.getPropertyValue('--segment-height')).toBe('30px');

    act(() => flushRaf());
    expect(track.dataset.segmentReady).toBe('true');

    act(() => {
      root.render(
        createElement(
          SegmentedTabs,
          { className: 'hub-selector-rail' },
          createElement('button', {
            key: 'a', type: 'button', className: 'hub-selector-chip',
            'data-seg-left': '10', 'data-seg-top': '5', 'data-seg-width': '84', 'data-seg-height': '30',
          }, 'A'),
          createElement('button', {
            key: 'b', type: 'button', className: 'hub-selector-chip is-active',
            'data-seg-left': '100', 'data-seg-top': '5', 'data-seg-width': '92', 'data-seg-height': '30',
          }, 'B'),
        ),
      );
    });

    await Promise.resolve();
    expect(track.dataset.segmentReady).toBe('true');
    expect(track.style.getPropertyValue('--segment-x')).toBe('100px');
    expect(track.style.getPropertyValue('--segment-width')).toBe('92px');
    expect(track.style.getPropertyValue('--segment-height')).toBe('30px');

    act(() => root.unmount());
    expect(track.dataset.segmentReady).toBeUndefined();
  });

  it('cancels pending readiness animation frame and removes dataset attribute on unmount', () => {
    act(() => {
      root.render(
        createElement(
          SegmentedTabs,
          { className: 'hub-selector-rail' },
          createElement('button', {
            key: 'a', type: 'button', className: 'hub-selector-chip is-active',
            'data-seg-left': '4', 'data-seg-top': '4', 'data-seg-width': '70', 'data-seg-height': '28',
          }, 'A'),
        ),
      );
    });

    const track = host.querySelector<HTMLElement>('.segmented-track')!;
    expect(track.dataset.segmentReady).toBeUndefined();
    expect(rafQueue).toHaveLength(1);
    const pendingId = rafQueue[0].id;

    act(() => root.unmount());
    expect(cancelSpy).toHaveBeenCalledWith(pendingId);
    expect(track.dataset.segmentReady).toBeUndefined();
  });

  it('snaps geometry without sliding when activating from an inactive track', async () => {
    act(() => {
      root.render(
        createElement(
          SegmentedTabs,
          { className: 'nav-links' },
          createElement('a', {
            key: 'a', className: 'nav-link',
            'data-seg-left': '0', 'data-seg-top': '0', 'data-seg-width': '72', 'data-seg-height': '34',
          }, 'Overview'),
          createElement('a', {
            key: 'b', className: 'nav-link',
            'data-seg-left': '120', 'data-seg-top': '0', 'data-seg-width': '76', 'data-seg-height': '34',
          }, 'Labs'),
        ),
      );
    });

    const track = host.querySelector<HTMLElement>('.segmented-track')!;
    expect(track.style.getPropertyValue('--segment-opacity')).toBe('0');
    act(() => flushRaf());
    expect(track.dataset.segmentReady).toBe('true');

    act(() => {
      root.render(
        createElement(
          SegmentedTabs,
          { className: 'nav-links' },
          createElement('a', {
            key: 'a', className: 'nav-link',
            'data-seg-left': '0', 'data-seg-top': '0', 'data-seg-width': '72', 'data-seg-height': '34',
          }, 'Overview'),
          createElement('a', {
            key: 'b', className: 'nav-link is-active',
            'data-seg-left': '120', 'data-seg-top': '0', 'data-seg-width': '76', 'data-seg-height': '34',
          }, 'Labs'),
        ),
      );
    });

    await Promise.resolve();
    expect(track.dataset.segmentReady).toBeUndefined();
    expect(track.style.getPropertyValue('--segment-opacity')).toBe('1');
    expect(track.style.getPropertyValue('--segment-x')).toBe('120px');
    expect(track.style.getPropertyValue('--segment-width')).toBe('76px');

    act(() => flushRaf());
    expect(track.dataset.segmentReady).toBe('true');
  });
});
