import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExamCountdown } from '../src/components/common/ExamCountdown';
import { HeroParticleCanvas } from '../src/components/home/HeroParticleCanvas';
import { FIXED_EXAM_TARGET_ISO } from '../src/engine/progress';
import { applyTweaks, DEFAULT_TWEAKS } from '../src/utils/tweaks';

let node: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
  node = document.createElement('div');
  document.body.append(node);
  root = createRoot(node);
});

afterEach(() => {
  act(() => root.unmount());
  node.remove();
  applyTweaks(DEFAULT_TWEAKS, false);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('ticks only the countdown leaf and stops its interval at the exam start', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(Date.parse(FIXED_EXAM_TARGET_ISO) - 2000));
  const renderSibling = vi.fn();
  function HomeContent() {
    renderSibling();
    return createElement(ExamCountdown, { compact: true });
  }

  act(() => root.render(createElement(HomeContent)));
  const seconds = () => node.querySelector('.exam-unit:last-child strong')?.textContent;
  expect(seconds()).toBe('02');
  act(() => vi.advanceTimersByTime(1000));
  expect(seconds()).toBe('01');
  act(() => vi.advanceTimersByTime(1000));
  expect(node.textContent).toContain('闭卷考试已开考');
  expect(seconds()).toBe('00');
  expect(renderSibling).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

describe('hero canvas scheduling', () => {
  it('runs at most one frame and only while visible and motion is enabled', () => {
    const pendingFrames = new Map<number, FrameRequestCallback>();
    let nextFrame = 0;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      pendingFrames.set(++nextFrame, callback);
      return nextFrame;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => { pendingFrames.delete(id); });
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    let intersection: ((entries: Pick<IntersectionObserverEntry, 'isIntersecting'>[]) => void) | undefined;
    const disconnect = vi.fn();
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: typeof intersection) { intersection = callback; }
      observe() {}
      disconnect = disconnect;
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100));
    const pixels = new Uint8ClampedArray(100 * 100 * 4);
    pixels[3] = 255;
    const ctx = {
      clearRect: vi.fn(), fillRect: vi.fn(), setTransform: vi.fn(), fillText: vi.fn(),
      getImageData: () => ({ width: 100, height: 100, data: pixels }),
    } as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ctx);

    const intersect = (isIntersecting: boolean) => intersection?.([{ isIntersecting }]);
    const setHidden = (value: boolean) => {
      hidden.mockReturnValue(value);
      document.dispatchEvent(new Event('visibilitychange'));
    };
    act(() => root.render(createElement(HeroParticleCanvas)));
    expect(pendingFrames.size).toBe(0);
    intersect(true);
    intersect(true);
    expect(pendingFrames.size).toBe(1);
    const [id, step] = [...pendingFrames][0];
    pendingFrames.delete(id);
    step(16.7);
    expect(pendingFrames.size).toBe(1);

    intersect(false);
    expect(pendingFrames.size).toBe(0);
    setHidden(true);
    intersect(true);
    expect(pendingFrames.size).toBe(0);
    setHidden(false);
    expect(pendingFrames.size).toBe(1);
    setHidden(true);
    expect(pendingFrames.size).toBe(0);
    setHidden(false);

    applyTweaks({ ...DEFAULT_TWEAKS, motion: 'off' });
    expect(pendingFrames.size).toBe(0);
    intersect(false);
    intersect(true);
    expect(pendingFrames.size).toBe(0);
    applyTweaks(DEFAULT_TWEAKS);
    expect(pendingFrames.size).toBe(1);

    act(() => root.render(null));
    expect(disconnect).toHaveBeenCalledOnce();
    expect(pendingFrames.size).toBe(0);
    setHidden(false);
    expect(pendingFrames.size).toBe(0);
  });
});
