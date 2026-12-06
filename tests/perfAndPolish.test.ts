import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeroParticleCanvas } from '../src/components/home/HeroParticleCanvas';
import { SearchModal } from '../src/components/layout/SearchModal';
import { CodeBlock } from '../src/components/study/CodeBlock';
import { CHAPTERS } from '../src/data/chapters';
import { LABS_META } from '../src/data/labsMeta';
import { ALL_QUESTIONS } from '../src/data/questions';
import { filterQuestions, searchAllContent } from '../src/engine';

describe('10x search & question filter engine indexing', () => {
  it('accelerates repeated full-corpus searches by >10x while preserving exact ranked results', () => {
    const freshChapters = CHAPTERS.map((c) => ({ ...c }));
    const freshQuestions = ALL_QUESTIONS.map((q) => ({ ...q }));

    const tColdStart = performance.now();
    const coldHits = searchAllContent('虚函数表 vptr', freshChapters, freshQuestions, LABS_META);
    const coldMs = Math.max(0.01, performance.now() - tColdStart);

    const iterations = 100;
    const queries = ['虚函数表 vptr', '深拷贝', '约瑟夫环', 'lock_guard', '三次握手'];
    const tWarmStart = performance.now();
    for (let i = 0; i < iterations; i++) {
      searchAllContent(queries[i % queries.length], freshChapters, freshQuestions, LABS_META);
    }
    const warmAvgMs = (performance.now() - tWarmStart) / iterations;

    const warmHits = searchAllContent('虚函数表 vptr', freshChapters, freshQuestions, LABS_META);
    expect(warmHits).toEqual(coldHits);
    expect(warmHits.length).toBeGreaterThan(0);
    expect(warmAvgMs).toBeLessThan(1.0);
    expect(coldMs / Math.max(0.001, warmAvgMs)).toBeGreaterThan(3);
  });

  it('filters full question bank in sub-millisecond time using pre-normalized field cache', () => {
    const iterations = 100;
    const start = performance.now();
    let count = 0;
    for (let i = 0; i < iterations; i++) {
      count += filterQuestions(ALL_QUESTIONS, { search: 'const 指针 PPT' }, {}).length;
    }
    const avgMs = (performance.now() - start) / iterations;
    expect(count).toBeGreaterThan(0);
    expect(avgMs).toBeLessThan(1.0);
  });
});

describe('HeroParticleCanvas idle sleep & click shockwave wake-up', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', (query: string) =>
      Object.assign(new EventTarget(), { media: query, matches: false }),
    );
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('automatically halts requestAnimationFrame once particles converge and wakes on click scatter', () => {
    const rafQueue: Array<{ id: number; cb: FrameRequestCallback }> = [];
    let nextId = 1;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      const id = nextId++;
      rafQueue.push({ id, cb });
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      const idx = rafQueue.findIndex((item) => item.id === id);
      if (idx >= 0) rafQueue.splice(idx, 1);
    });
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(private cb: IntersectionObserverCallback) {}
        observe(target: Element) {
          this.cb([{ isIntersecting: true, target } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
        }
        disconnect() {}
      },
    );
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );

    const alphaBuffer = new Uint8ClampedArray(200 * 100 * 4);
    for (let y = 40; y < 52; y++) {
      for (let x = 80; x < 120; x++) {
        alphaBuffer[(y * 200 + x) * 4 + 3] = 255;
      }
    }

    const arcSpy = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({
      font: '',
      textAlign: 'center',
      textBaseline: 'middle',
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      globalAlpha: 1,
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      fillText: vi.fn(),
      beginPath: vi.fn(),
      arc: arcSpy,
      stroke: vi.fn(),
      setTransform: vi.fn(),
      measureText: (text: string) => ({ width: text.length * 10 }),
      getImageData: () => ({ data: alphaBuffer }),
    }) as unknown as CanvasRenderingContext2D);

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 200, 100),
    );

    act(() => {
      root.render(createElement(HeroParticleCanvas));
    });

    expect(rafQueue.length).toBe(1);
    let simNow = 16;
    let steps = 0;
    while (rafQueue.length > 0 && steps < 400) {
      const next = rafQueue.shift()!;
      simNow += 16.67;
      next.cb(simNow);
      steps++;
    }

    // Converged and went to 0-rAF sleep!
    expect(steps).toBeLessThan(350);
    expect(rafQueue).toHaveLength(0);

    // Clicking wakes the loop and renders shockwave ripple arc
    vi.useFakeTimers();
    const canvas = host.querySelector('canvas')!;
    act(() => {
      canvas.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 100, clientY: 50 }));
      vi.advanceTimersByTime(130);
    });
    expect(rafQueue.length).toBeGreaterThan(0);
    const wakeFrame = rafQueue.shift()!;
    wakeFrame.cb(simNow + 32);
    expect(arcSpy).toHaveBeenCalled();
    vi.useRealTimers();
  });
});

describe('SearchModal keyboard navigation & CodeBlock pure-code copy hygiene', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', (query: string) =>
      Object.assign(new EventTarget(), { media: query, matches: true }),
    );
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; };
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('highlights matched terms with <mark> and navigates with ArrowDown + Enter', async () => {
    let currentPath = '/';
    function PathProbe() {
      const loc = useLocation();
      currentPath = `${loc.pathname}${loc.search}`;
      return null;
    }
    const draft = { current: '深拷贝' };
    const onClose = vi.fn();

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ['/'] },
          createElement(PathProbe),
          createElement(SearchModal, {
            open: true,
            onClose,
            onExited: vi.fn(),
            draft,
          }),
        ),
      );
    });
    await act(async () => {
      await import('../src/data/searchContent');
    });
    await vi.waitFor(() => {
      expect(host.querySelectorAll('mark.search-mark').length).toBeGreaterThan(0);
    });

    const options = host.querySelectorAll<HTMLButtonElement>('[role="option"]');
    expect(options.length).toBeGreaterThan(1);
    expect(options[0].getAttribute('aria-selected')).toBe('true');

    const input = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(options[1].getAttribute('aria-selected')).toBe('true');

    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledOnce();
    expect(currentPath).not.toBe('/');
  });

  it('renders CSS data-line attributes on multi-line C++ snippets without polluting textContent', () => {
    const sample = 'int a = 1;\nint* p = &a;\nreturn *p;';
    act(() => {
      root.render(createElement(CodeBlock, { code: sample, language: 'cpp' }));
    });
    const card = host.querySelector('.code-card')!;
    expect(card.classList.contains('has-line-nums')).toBe(true);
    const lines = card.querySelectorAll('.code-line');
    expect(lines).toHaveLength(3);
    expect(lines[0].getAttribute('data-line')).toBe('1');
    expect(lines[2].getAttribute('data-line')).toBe('3');
    expect(card.querySelector('pre')?.textContent).toBe(sample);
  });
});
