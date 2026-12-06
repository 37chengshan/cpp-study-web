import type { PetPoint } from '../pets/physics';
import type { ActivePetKind } from '../pets/sprites';
import { prefersReducedMotion } from './motion';
import type { PetKind } from './tweaks';

export const BOOT_SPLASH_SESSION_KEY = 'cpp-study-web:boot-played';
export const BOOT_SPLASH_EXIT_EVENT = 'cpp-boot-splash-exiting';
export const HERO_READY_EVENT = 'cpp-hero-canvas-ready';

export const BOOT_SPLASH_SLOTS = [
  { kind: 'crab', addr: '0x7ff0', label: '章节', petName: '小螃蟹' },
  { kind: 'cat', addr: '0x7ff4', label: '实验', petName: '哈基米' },
  { kind: 'dragon', addr: '0x7ff8', label: '题库', petName: '小白龙' },
  { kind: 'whale', addr: '0x7ffc', label: '吃白饭', petName: '吃白饭' },
] as const satisfies ReadonlyArray<{ kind: ActivePetKind; addr: string; label: string; petName: string }>;

// Each token carries: [text, xOffsetPx, yOffsetPx, rotationDeg, delayMs, isKeyword].
export const BOOT_CODE_LINES = [
  { number: '01', tokens: [['#include', -18, -11, -7, 0, true], ['<cpp_study.hpp>', 19, -14, 6, 32, false]] },
  { number: '02', tokens: [['Pet*', -15, 12, -9, 40, true], ['p', 6, -8, 11, 66, false], ['=', 12, 14, -6, 78, false], ['&mem[0];', 23, -7, 7, 54, false]] },
  { number: '03', tokens: [['while', -22, 10, 8, 72, true], ['(!page.ready())', 14, -13, -5, 91, false], ['++p;', 19, 13, 9, 114, false]] },
  { number: '04', tokens: [['dock(*p,', -16, -10, -8, 92, false], ['ui::tweaks);', 22, 11, 6, 122, false]] },
  { number: '05', tokens: [['return', -12, 14, -6, 124, true], ['0;', 16, -8, 12, 147, false]] },
] as const;

export function resolveOpeningPet(pet: PetKind): ActivePetKind {
  return pet === 'off' ? 'crab' : pet;
}

export function getBootSplashStorage(): Storage | undefined {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}

export function shouldShowBootSplash(storage?: Storage): boolean {
  if (prefersReducedMotion()) return false;
  try {
    return storage?.getItem(BOOT_SPLASH_SESSION_KEY) !== '1';
  } catch {
    return true;
  }
}

export function markBootSplashPlayed(storage?: Storage): void {
  try {
    storage?.setItem(BOOT_SPLASH_SESSION_KEY, '1');
  } catch {
    // Session storage can be disabled by the browser.
  }
}

export type BootScanPhase = 'intro-1' | 'intro-2' | 'scanning' | 'docking' | 'returning' | 'exiting';

export interface BootScan {
  phase: BootScanPhase;
  currentIdx: number;
  hops: number;
}

export function formatBootReadyStatus(kind: ActivePetKind): string {
  const slot = BOOT_SPLASH_SLOTS.find((item) => item.kind === kind) ?? BOOT_SPLASH_SLOTS[0];
  return `*p → ${slot.addr} · ${slot.petName}`;
}

export function getRemainingBootHops(scan: BootScan, targetIdx: number): number {
  if (scan.phase !== 'scanning') return 0;
  let { currentIdx, hops } = scan;
  let remaining = 0;
  const total = BOOT_SPLASH_SLOTS.length;
  while (!(hops >= total - 1 && currentIdx === targetIdx) && remaining <= total * 2) {
    currentIdx = (currentIdx + 1) % total;
    hops += 1;
    remaining += 1;
  }
  return remaining;
}

export function getBootStepDelayMs(scan: BootScan, pageReady: boolean, targetIdx: number): number {
  switch (scan.phase) {
    case 'intro-1':
      return 260;
    case 'intro-2':
      return 280;
    case 'docking':
      return 260;
    case 'returning':
      return 260;
    case 'exiting':
      return 0;
    case 'scanning': {
      if (!pageReady) {
        return ([210, 175, 145] as const)[Math.min(scan.hops, 2)];
      }
      const remaining = getRemainingBootHops(scan, targetIdx);
      if (remaining === 0) return 165;
      return Math.max(135, Math.min(220, Math.round(560 / remaining)));
    }
  }
}

export function stepBootScan(scan: BootScan, pageReady: boolean, targetIdx: number): BootScan {
  const { phase, currentIdx, hops } = scan;
  switch (phase) {
    case 'intro-1':
      return { phase: 'intro-2', currentIdx: 0, hops: 0 };
    case 'intro-2':
      return { phase: 'scanning', currentIdx: 0, hops: 0 };
    case 'scanning':
      if (pageReady && hops >= BOOT_SPLASH_SLOTS.length - 1 && currentIdx === targetIdx) {
        return { ...scan, phase: 'docking' };
      }
      return { phase: 'scanning', currentIdx: (currentIdx + 1) % BOOT_SPLASH_SLOTS.length, hops: hops + 1 };
    case 'docking':
      if (!pageReady) {
        return { phase: 'scanning', currentIdx: (currentIdx + 1) % BOOT_SPLASH_SLOTS.length, hops: hops + 1 };
      }
      return { ...scan, phase: 'returning' };
    case 'returning':
      if (!pageReady) {
        return { phase: 'scanning', currentIdx: (currentIdx + 1) % BOOT_SPLASH_SLOTS.length, hops: hops + 1 };
      }
      return { ...scan, phase: 'exiting' };
    case 'exiting':
      return scan;
  }
}

export function evalQuadraticBezier(u: number, sx: number, sy: number, cx: number, cy: number, ex: number, ey: number) {
  const v = 1 - u;
  return {
    x: v * v * sx + 2 * v * u * cx + u * u * ex,
    y: v * v * sy + 2 * v * u * cy + u * u * ey,
  };
}

export function bootFlightControlPoint(sx: number, sy: number, ex: number, ey: number) {
  return {
    x: sx + (ex - sx) * 0.52,
    y: Math.min(sy, ey) - Math.max(18, Math.min(44, Math.hypot(ex - sx, ey - sy) * 0.16)),
  };
}

export function sampleBezierTrail(
  u: number, sx: number, sy: number, cx: number, cy: number, ex: number, ey: number, steps = 10, rawT = u,
) {
  const tail = Math.max(0, u - (1 - rawT) * 0.24);
  return Array.from({ length: steps }, (_, index) => {
    const t = index === steps - 1 ? u : tail + (u - tail) * index / (steps - 1);
    return evalQuadraticBezier(t, sx, sy, cx, cy, ex, ey);
  });
}

export interface BootGlideFrame extends PetPoint {
  scaleX: number;
  scaleY: number;
  tilt: number;
  direction: -1 | 1;
  progress: number;
  trail: PetPoint[];
}

export type BootGlideStart = (PetPoint & { scale: number }) | BootGlideFrame;

function bootGlideTilt(progress: number, direction: -1 | 1) {
  if (progress < 0.72) return direction * 6.5 * Math.sin(Math.PI * (progress / 0.85));
  const q = (progress - 0.72) / 0.28;
  return direction * (2.9996 * (1 - q) * (1 - q) - 1.5 * Math.sin(Math.PI * q) * (1 - q));
}

export function sampleBootGlide(from: BootGlideStart, target: PetPoint, fraction: number, bodyOffsetY: number): BootGlideFrame {
  const t = Math.max(0, Math.min(1, fraction));
  const u = t * t * (3 - 2 * t);
  const { x: cx, y: cy } = bootFlightControlPoint(from.x, from.y, target.x, target.y);
  const position = evalQuadraticBezier(u, from.x, from.y, cx, cy, target.x, target.y);
  const direction = target.x >= from.x ? 1 : -1;
  const redirected = 'progress' in from;
  const progress = redirected ? (1 - t) * from.progress + t : t;
  const tilt = t === 1 ? 0 : bootGlideTilt(progress, direction);
  const startTrailY = redirected ? from.trail[from.trail.length - 1].y : from.y + bodyOffsetY * from.scale;
  const controlTrailY = cy + (startTrailY - from.y + bodyOffsetY) / 2;
  const trail = sampleBezierTrail(u, from.x, startTrailY, cx, controlTrailY, target.x, target.y + bodyOffsetY, 10, t);

  if (redirected) {
    // Fold the old tail into the new curve behind the shared body-center anchor.
    const blend = Math.min(1, t / 0.24);
    return {
      ...position, direction, progress,
      scaleX: (1 - u) * from.scaleX + u,
      scaleY: (1 - u) * from.scaleY + u,
      tilt: (1 - u) * from.tilt + u * tilt,
      trail: trail.map((point, index) => {
        if (index === trail.length - 1 || blend === 1) return point;
        const old = from.trail[index];
        return { x: (1 - blend) * old.x + blend * point.x, y: (1 - blend) * old.y + blend * point.y };
      }),
    };
  }

  const recovery = Math.min(1, t / 0.24);
  const size = from.scale + (1 - from.scale) * u;
  return {
    ...position, direction, progress, tilt, trail,
    scaleX: size * (0.95 + 0.05 * recovery),
    scaleY: size * (1.06 - 0.06 * recovery),
  };
}
