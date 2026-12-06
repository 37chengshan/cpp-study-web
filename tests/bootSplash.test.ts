import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BOOT_CODE_LINES, BOOT_SPLASH_SESSION_KEY, BOOT_SPLASH_SLOTS,
  bootFlightControlPoint, evalQuadraticBezier, formatBootReadyStatus,
  getBootStepDelayMs, getRemainingBootHops, markBootSplashPlayed, resolveOpeningPet,
  sampleBezierTrail, sampleBootGlide, shouldShowBootSplash, stepBootScan, type BootScan,
} from '../src/utils/bootSplash';

afterEach(() => {
  sessionStorage.clear();
  delete document.documentElement.dataset.motion;
  vi.unstubAllGlobals();
});

describe('boot splash preferences', () => {
  it('plays once per session and marks playback immediately', () => {
    expect(shouldShowBootSplash(sessionStorage)).toBe(true);
    markBootSplashPlayed(sessionStorage);
    expect(sessionStorage.getItem(BOOT_SPLASH_SESSION_KEY)).toBe('1');
    expect(shouldShowBootSplash(sessionStorage)).toBe(false);
    expect(shouldShowBootSplash()).toBe(true);
  });

  it('keeps working when browser storage rejects access', () => {
    const denied = () => { throw new DOMException('Storage denied', 'SecurityError'); };
    const storage = { getItem: denied, setItem: denied } as unknown as Storage;
    expect(shouldShowBootSplash(storage)).toBe(true);
    expect(() => markBootSplashPlayed(storage)).not.toThrow();
  });

  it('skips when the system requests reduced motion', () => {
    const matchMedia = vi.fn(() => ({ matches: true }));
    vi.stubGlobal('matchMedia', matchMedia);
    expect(shouldShowBootSplash(sessionStorage)).toBe(false);
    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  });

  it('skips when Tweaks reduces motion', () => {
    document.documentElement.dataset.motion = 'reduced';
    expect(shouldShowBootSplash(sessionStorage)).toBe(false);
  });

  it('shows a crab when pets are off and honors each active selection', () => {
    expect(resolveOpeningPet('off')).toBe('crab');
    BOOT_SPLASH_SLOTS.forEach(({ kind }) => expect(resolveOpeningPet(kind)).toBe(kind));
  });
});

describe('boot scan', () => {
  const initial: BootScan = { phase: 'intro-1', currentIdx: 0, hops: 0 };

  it('steps through intro lines before starting pointer hops', () => {
    let scan = stepBootScan(initial, true, 0);
    expect(scan).toEqual({ phase: 'intro-2', currentIdx: 0, hops: 0 });
    scan = stepBootScan(scan, true, 0);
    expect(scan).toEqual({ phase: 'scanning', currentIdx: 0, hops: 0 });
  });

  it('keeps moving through every slot while the page is loading', () => {
    let scan: BootScan = { phase: 'scanning', currentIdx: 0, hops: 0 };
    for (const [index, currentIdx] of [1, 2, 3, 0, 1, 2, 3, 0, 1].entries()) {
      scan = stepBootScan(scan, false, 2);
      expect(scan).toEqual({ phase: 'scanning', currentIdx, hops: index + 1 });
    }
  });

  it('visits all four slots once before locking when the target is crab (index 0)', () => {
    let scan: BootScan = { phase: 'scanning', currentIdx: 0, hops: 0 };
    for (const currentIdx of [1, 2, 3, 0]) {
      scan = stepBootScan(scan, true, 0);
      expect(scan).toMatchObject({ phase: 'scanning', currentIdx });
    }
    expect(stepBootScan(scan, true, 0)).toEqual({ phase: 'docking', currentIdx: 0, hops: 4 });
  });

  it('visits all four slots once and locks immediately on whale (index 3) without double-lapping', () => {
    let scan: BootScan = { phase: 'scanning', currentIdx: 0, hops: 0 };
    for (const currentIdx of [1, 2, 3]) {
      scan = stepBootScan(scan, true, 3);
      expect(scan).toMatchObject({ phase: 'scanning', currentIdx });
    }
    expect(stepBootScan(scan, true, 3)).toEqual({ phase: 'docking', currentIdx: 3, hops: 3 });
  });

  it('reverts back to scanning if readiness is lost during docking or returning', () => {
    const fromDocking = stepBootScan({ phase: 'docking', currentIdx: 2, hops: 6 }, false, 2);
    expect(fromDocking).toEqual({ phase: 'scanning', currentIdx: 3, hops: 7 });

    const fromReturning = stepBootScan({ phase: 'returning', currentIdx: 2, hops: 6 }, false, 2);
    expect(fromReturning).toEqual({ phase: 'scanning', currentIdx: 3, hops: 7 });

    let resumed = fromReturning;
    for (const currentIdx of [0, 1, 2]) {
      resumed = stepBootScan(resumed, true, 2);
      expect(resumed).toMatchObject({ phase: 'scanning', currentIdx });
    }
    expect(stepBootScan(resumed, true, 2)).toEqual({ phase: 'docking', currentIdx: 2, hops: 10 });
  });

  it('continues through wraparound when readiness arrives and locks only at the target', () => {
    let scan: BootScan = { phase: 'scanning', currentIdx: 2, hops: 6 };
    for (const currentIdx of [3, 0, 1]) {
      scan = stepBootScan(scan, true, 1);
      expect(scan).toMatchObject({ phase: 'scanning', currentIdx });
    }
    for (const phase of ['docking', 'returning', 'exiting', 'exiting']) {
      scan = stepBootScan(scan, true, 1);
      expect(scan).toEqual({ phase, currentIdx: 1, hops: 9 });
    }
  });

  it('keeps the exact code, keyword highlights, and slot labels', () => {
    expect(BOOT_CODE_LINES.map(({ number, tokens }) => `${number} ${tokens.map(([token]) => token).join(' ')}`)).toEqual([
      '01 #include <cpp_study.hpp>', '02 Pet* p = &mem[0];', '03 while (!page.ready()) ++p;',
      '04 dock(*p, ui::tweaks);', '05 return 0;',
    ]);
    expect(
      BOOT_CODE_LINES.flatMap(({ tokens }) => tokens.filter(([, , , , , kw]) => kw).map(([token]) => token)),
    ).toEqual(['#include', 'Pet*', 'while', 'return']);
    expect(BOOT_SPLASH_SLOTS).toEqual([
      { kind: 'crab', addr: '0x7ff0', label: '章节', petName: '小螃蟹' },
      { kind: 'cat', addr: '0x7ff4', label: '实验', petName: '哈基米' },
      { kind: 'dragon', addr: '0x7ff8', label: '题库', petName: '小白龙' },
      { kind: 'whale', addr: '0x7ffc', label: '吃白饭', petName: '吃白饭' },
    ]);
  });

  it('uses progressive unready delays, fixed post-ready step budget, and concrete ready labels', () => {
    expect(getBootStepDelayMs({ phase: 'scanning', currentIdx: 0, hops: 0 }, false, 2)).toBe(210);
    expect(getBootStepDelayMs({ phase: 'scanning', currentIdx: 1, hops: 1 }, false, 2)).toBe(175);
    expect(getBootStepDelayMs({ phase: 'scanning', currentIdx: 2, hops: 4 }, false, 2)).toBe(145);

    expect(getRemainingBootHops({ phase: 'scanning', currentIdx: 0, hops: 0 }, 0)).toBe(4);
    expect(getBootStepDelayMs({ phase: 'scanning', currentIdx: 0, hops: 0 }, true, 0)).toBe(140);
    expect(getBootStepDelayMs({ phase: 'scanning', currentIdx: 1, hops: 1 }, true, 0)).toBe(187);
    expect(getBootStepDelayMs({ phase: 'scanning', currentIdx: 2, hops: 2 }, true, 0)).toBe(220);
    expect(getBootStepDelayMs({ phase: 'scanning', currentIdx: 0, hops: 4 }, true, 0)).toBe(165);
    expect(getBootStepDelayMs({ phase: 'docking', currentIdx: 0, hops: 4 }, true, 0)).toBe(260);

    expect(formatBootReadyStatus('crab')).toBe('*p → 0x7ff0 · 小螃蟹');
    expect(formatBootReadyStatus('cat')).toBe('*p → 0x7ff4 · 哈基米');
    expect(formatBootReadyStatus('dragon')).toBe('*p → 0x7ff8 · 小白龙');
    expect(formatBootReadyStatus('whale')).toBe('*p → 0x7ffc · 吃白饭');
  });
});

describe('boot pet flight', () => {
  const sx = 20;
  const sy = 28;
  const ex = 420;
  const ey = 600;
  const { x: cx, y: cy } = bootFlightControlPoint(sx, sy, ex, ey);

  it('keeps a low arc and exact endpoints', () => {
    expect({ x: cx, y: cy }).toEqual({ x: 228, y: -16 });
    expect(bootFlightControlPoint(20, 30, 20, 30)).toEqual({ x: 20, y: 12 });
    expect(evalQuadraticBezier(0, sx, sy, cx, cy, ex, ey)).toEqual({ x: sx, y: sy });
    expect(evalQuadraticBezier(1, sx, sy, cx, cy, ex, ey)).toEqual({ x: ex, y: ey });
  });

  it('starts behind the pet and ends exactly at its current center', () => {
    const u = 0.65;
    const rawT = 0.6;
    const start = u - (1 - rawT) * 0.24;
    const points = sampleBezierTrail(u, sx, sy, cx, cy, ex, ey, 10, rawT);
    expect(points).toHaveLength(10);
    for (const [index, point] of points.entries()) {
      expect(point).toEqual(evalQuadraticBezier(start + (u - start) * index / 9, sx, sy, cx, cy, ex, ey));
    }
    expect(points.at(-1)).toEqual(evalQuadraticBezier(u, sx, sy, cx, cy, ex, ey));
    expect(sampleBezierTrail(0.01, sx, sy, cx, cy, ex, ey)[0]).toEqual({ x: sx, y: sy });
  });

  it('collapses all tail samples into the landing center at completion', () => {
    const points = sampleBezierTrail(1, sx, sy, cx, cy, ex, ey);
    expect(points).toEqual(Array.from({ length: 10 }, () => ({ x: ex, y: ey })));
  });

  it('starts a redirected glide at the current pose and trail and ends exactly on the new dock', () => {
    const bodyOffsetY = 7.5;
    const button = { x: ex, y: ey };
    const drawer = { x: 140, y: 380.5 };
    const current = sampleBootGlide({ x: sx, y: sy, scale: 0.8 }, button, 310 / 460, bodyOffsetY);
    const redirected = sampleBootGlide(current, drawer, 0, bodyOffsetY);
    expect(redirected).toMatchObject({
      x: current.x, y: current.y, scaleX: current.scaleX, scaleY: current.scaleY,
      tilt: current.tilt, progress: current.progress, trail: current.trail,
    });
    const next = sampleBootGlide(current, drawer, 16 / 180, bodyOffsetY);
    expect(Math.hypot(next.x - current.x, next.y - current.y)).toBeLessThan(10);
    expect(next.trail.at(-1)!.x).toBe(next.x);

    const landed = sampleBootGlide(current, drawer, 1, bodyOffsetY);
    expect(landed).toMatchObject({ ...drawer, scaleX: 1, scaleY: 1, tilt: 0, progress: 1 });
    expect(landed.trail).toEqual(Array.from({ length: 10 }, () => ({ x: drawer.x, y: drawer.y + bodyOffsetY })));
  });
});
