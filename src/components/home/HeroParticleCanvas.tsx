import { useEffect, useRef, useState } from 'react';
import { HERO_READY_EVENT } from '../../utils/bootSplash';
import { prefersReducedMotion } from '../../utils/motion';
import { loadTweaks, TWEAKS_EVENT, type TweaksState } from '../../utils/tweaks';

import {
  defaultMorphKindForScene, getSceneAriaLabel, resolveMorphKind, sampleSceneTargets,
  sceneToMode, toggleEasterEggScene, type MorphKind, type ParticleScene, type SamplePoint,
} from './particleScenes';

type BuildMode = 'initial' | 'morph' | 'reflow';
const MAX_CANVAS_PIXELS = 1_800_000;

interface Particle {
  x: number;
  y: number;
  hx: number;
  hy: number;
  vx: number;
  vy: number;
  s: number;
  ts: number;
  acc: boolean;
  alpha: number;
  retiring: boolean;
  delayMs: number;
  spring: number;
  morphMs: number;
  swirlVx: number;
  swirlVy: number;
}

interface ShockwaveRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

function assignParticleTarget(
  p: Particle,
  target: SamplePoint,
  isMorph: boolean,
  morphKind: MorphKind,
  W: number,
  H: number,
): Particle {
  p.hx = target.x;
  p.hy = target.y;
  p.ts = target.size;

  if (!isMorph) {
    p.delayMs = 0;
    p.spring = 0.068;
    p.morphMs = Math.max(p.morphMs, 400);
    p.swirlVx = 0;
    p.swirlVy = 0;
    return p;
  }

  p.acc = Math.random() < target.accentChance;

  const scale = Math.max(0.45, Math.min(1, W / 640));
  const rdx = p.x - W * 0.5;
  const rdy = p.y - H * 0.5;
  const rDist = Math.hypot(rdx, rdy);
  let radialX: number;
  let radialY: number;
  if (rDist < 1) {
    const angle = Math.random() * Math.PI * 2;
    radialX = Math.cos(angle);
    radialY = Math.sin(angle);
  } else {
    radialX = rdx / rDist;
    radialY = rdy / rDist;
  }

  const baseLift = (0.9 + Math.random() * 1.1) * scale;
  const maxR = Math.hypot(W * 0.5, H * 0.5) || 1;
  const tx = p.hx - p.x;
  const ty = p.hy - p.y;
  const dist = Math.hypot(tx, ty) || 1;
  const sign = p.y < H * 0.5 ? -1 : 1;

  if (morphKind === 'expand') {
    const normR = Math.min(1, Math.hypot(target.x - W * 0.5, target.y - H * 0.5) / maxR);
    const lift = baseLift * 1.35;
    p.vx = p.vx * 0.22 + radialX * lift;
    p.vy = p.vy * 0.22 + radialY * lift;
    p.delayMs = normR * 68 + Math.random() * 20;
    const arcAmp = Math.min(dist * 0.032, 6.0) * scale * (0.72 + Math.random() * 0.56);
    p.swirlVx = (-ty / dist) * sign * arcAmp;
    p.swirlVy = (tx / dist) * sign * arcAmp;
  } else if (morphKind === 'collapse') {
    const normR = Math.min(1, rDist / maxR);
    const lift = baseLift * 0.85;
    p.vx = p.vx * 0.22 + radialX * lift;
    p.vy = p.vy * 0.22 + radialY * lift;
    p.delayMs = (1 - normR) * 72 + Math.random() * 20;
    const arcAmp = Math.min(dist * 0.035, 6.5) * scale * (0.72 + Math.random() * 0.56);
    p.swirlVx = (-ty / dist) * sign * arcAmp;
    p.swirlVy = (tx / dist) * sign * arcAmp;
  } else {
    p.vx = p.vx * 0.22 + radialX * baseLift;
    p.vy = p.vy * 0.22 + radialY * baseLift;
    const u = Math.max(0, Math.min(1, p.x / Math.max(1, W)));
    p.delayMs = (morphKind === 'sweep-right' ? u : 1 - u) * 95 + Math.random() * 24;
    const arcAmp = Math.min(dist * 0.042, 7.5) * scale * (0.72 + Math.random() * 0.56);
    p.swirlVx = (-ty / dist) * sign * arcAmp;
    p.swirlVy = (tx / dist) * sign * arcAmp;
  }

  p.spring = 0.064 + Math.random() * 0.026;
  p.morphMs = 950;

  return p;
}

export function HeroParticleCanvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<ParticleScene>('cpp');
  const sceneRef = useRef<ParticleScene>('cpp');
  const rebuildRef = useRef<((mode: BuildMode, force?: boolean, morphKind?: MorphKind) => void) | null>(
    null,
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let disposed = false;
    let W = 0;
    let H = 0;
    let pts: Particle[] = [];
    let ripples: ShockwaveRipple[] = [];
    let { density, motion } = loadTweaks();
    let running = false;
    let visible = typeof IntersectionObserver === 'undefined';
    let wasReduced = false;
    let pixelRatio = 0;
    let rafId = 0;
    let lastTime = 0;
    let rebuildTimer = 0;
    let clickTimer = 0;
    let lastClick: { time: number; x: number; y: number } | null = null;
    let dblAnchor: { x: number; y: number } | null = null;
    let colors = { ink: 'black', accent: 'firebrick' };
    let lastPalette: string | undefined;
    let cachedRect: DOMRect | null = null;
    let rectDirty = true;
    const pointer = { x: -1e4, y: -1e4 };
    const isMotionDisabled = () => motion === 'off' || prefersReducedMotion();

    const readColors = () => {
      if (disposed) return false;
      const root = document.documentElement;
      const palette = `${root.dataset.theme}:${root.dataset.accent}`;
      if (palette === lastPalette) return false;
      lastPalette = palette;
      const cs = getComputedStyle(root);
      colors = {
        ink: cs.getPropertyValue('--ink').trim() || cs.color || 'black',
        accent: cs.getPropertyValue('--accent').trim() || 'firebrick',
      };
      return true;
    };

    const getCanvasRect = () => {
      if (!cachedRect || rectDirty) {
        cachedRect = canvas.getBoundingClientRect();
        rectDirty = false;
      }
      return cachedRect;
    };

    // Callback identity matters: it is registered and removed on window scroll.
    const markRectDirty = () => {
      rectDirty = true;
    };

    const draw = () => {
      if (disposed || W < 40 || H < 40) return;
      ctx.clearRect(0, 0, W, H);
      if (ripples.length > 0) {
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 1.35;
        for (const ripple of ripples) {
          ctx.globalAlpha = ripple.alpha;
          ctx.beginPath();
          ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      for (let pass = 0; pass < 2; pass++) {
        const isAccent = pass === 1;
        ctx.fillStyle = isAccent ? colors.accent : colors.ink;
        let curAlpha = -1;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          if (p.acc !== isAccent) continue;
          const nextAlpha = p.alpha >= 0.99 ? 1 : p.alpha;
          if (Math.abs(nextAlpha - curAlpha) > 0.015 || (nextAlpha === 1 && curAlpha !== 1)) {
            curAlpha = nextAlpha;
            ctx.globalAlpha = curAlpha;
          }
          const half = p.s * 0.5;
          ctx.fillRect(p.x - half, p.y - half, p.s, p.s);
        }
      }
      ctx.globalAlpha = 1;
    };

    let heroReady = false;
    const drawBuiltFrame = () => {
      draw();
      if (!heroReady) {
        heroReady = true;
        document.documentElement.dataset.heroReady = '1';
        window.dispatchEvent(new Event(HERO_READY_EVENT));
      }
    };

    const build = (
      mode: BuildMode = 'initial',
      force = false,
      morphKind: MorphKind = defaultMorphKindForScene(sceneRef.current),
    ) => {
      if (disposed) return;
      if (mode === 'morph') {
        window.clearTimeout(clickTimer);
        clickTimer = 0;
        lastClick = null;
      }

      cachedRect = canvas.getBoundingClientRect();
      rectDirty = false;
      const rect = cachedRect;
      const nextW = Math.floor(rect.width);
      const nextH = Math.floor(rect.height);
      if (nextW < 40 || nextH < 40) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_CANVAS_PIXELS / (nextW * nextH)));
      const sameSize = nextW === W && nextH === H;
      const unchanged = mode === 'reflow' && !force && sameSize && pts.length > 0;
      if (unchanged && dpr === pixelRatio) return;

      W = nextW;
      H = nextH;
      pixelRatio = dpr;

      const targetPixelW = Math.floor(W * dpr);
      const targetPixelH = Math.floor(H * dpr);
      if (canvas.width !== targetPixelW || canvas.height !== targetPixelH) {
        canvas.width = targetPixelW;
        canvas.height = targetPixelH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (unchanged) {
        draw();
        return;
      }

      const curScene = sceneRef.current;
      const targets = sampleSceneTargets(curScene, W, H, density, morphKind);
      const T = targets.length;
      if (T === 0) {
        pts = [];
        drawBuiltFrame();
        return;
      }

      const reduced = isMotionDisabled();
      const sources = pts.filter((p) => !p.retiring || p.alpha > 0.2);
      if (morphKind === 'expand' || morphKind === 'collapse') {
        sources.sort((a, b) => {
          const ax = a.x - W * 0.5;
          const ay = a.y - H * 0.5;
          const bx = b.x - W * 0.5;
          const by = b.y - H * 0.5;
          return (
            Math.atan2(ay, ax) * 180 +
            Math.hypot(ax, ay) * 0.12 -
            (Math.atan2(by, bx) * 180 + Math.hypot(bx, by) * 0.12)
          );
        });
      } else {
        sources.sort((a, b) => a.x * 1.15 + a.y * 0.35 - (b.x * 1.15 + b.y * 0.35));
      }
      const S = sources.length;

      if (reduced || mode === 'initial' || S === 0) {
        const next: Particle[] = new Array(T);
        for (let j = 0; j < T; j++) {
          const t = targets[j];
          next[j] = {
            x: reduced ? t.x : t.x + (Math.random() - 0.5) * Math.min(W * 0.25, 120),
            y: reduced ? t.y : t.y + (Math.random() - 0.5) * Math.min(H * 0.25, 80),
            hx: t.x,
            hy: t.y,
            vx: 0,
            vy: 0,
            s: t.size,
            ts: t.size,
            acc: Math.random() < t.accentChance,
            alpha: 1,
            retiring: false,
            delayMs: 0,
            spring: 0.052,
            morphMs: 0,
            swirlVx: 0,
            swirlVy: 0,
          };
        }
        pts = next;
        drawBuiltFrame();
        wakeLoop();
        return;
      }

      const isMorph = mode === 'morph';
      const next: Particle[] = [];

      if (S <= T) {
        const assignedTargets: Array<Particle | undefined> = new Array(T);
        for (let i = 0; i < S; i++) {
          const ti = Math.min(T - 1, Math.floor(((i + 0.5) * T) / S));
          const src = sources[i];
          src.retiring = false;
          assignedTargets[ti] = assignParticleTarget(src, targets[ti], isMorph, morphKind, W, H);
        }
        for (let j = 0; j < T; j++) {
          const existing = assignedTargets[j];
          if (existing) {
            next.push(existing);
          } else {
            const si = Math.min(S - 1, Math.floor(((j + 0.5) * S) / T));
            const donor = sources[si];
            const t = targets[j];
            const bud: Particle = {
              x: donor.x + (Math.random() - 0.5) * 3,
              y: donor.y + (Math.random() - 0.5) * 3,
              hx: t.x,
              hy: t.y,
              vx: donor.vx,
              vy: donor.vy,
              s: donor.s,
              ts: t.size,
              acc: Math.random() < t.accentChance,
              alpha: 0.3,
              retiring: false,
              delayMs: 0,
              spring: 0.052,
              morphMs: 0,
              swirlVx: 0,
              swirlVy: 0,
            };
            next.push(assignParticleTarget(bud, t, isMorph, morphKind, W, H));
          }
        }
      } else {
        const usedSources = new Set<number>();
        for (let j = 0; j < T; j++) {
          const si = Math.min(S - 1, Math.floor(((j + 0.5) * S) / T));
          usedSources.add(si);
          const src = sources[si];
          src.retiring = false;
          next.push(assignParticleTarget(src, targets[j], isMorph, morphKind, W, H));
        }
        for (let i = 0; i < S; i++) {
          if (usedSources.has(i)) continue;
          const surplus = sources[i];
          const ti = Math.min(T - 1, Math.floor(((i + 0.5) * T) / S));
          surplus.retiring = true;
          next.push(assignParticleTarget(surplus, targets[ti], isMorph, morphKind, W, H));
        }
      }

      pts = next;
      drawBuiltFrame();
      wakeLoop();
    };

    const step = (now: number): boolean => {
      const rawDtMs = lastTime ? now - lastTime : 16.6667;
      lastTime = now;
      const dtMs = Math.max(1, Math.min(rawDtMs, 36));
      const dt = dtMs / 16.6667;

      const radius = 105;
      const r2 = radius * radius;
      const pointerActive = pointer.x > -1e3 && pointer.y > -1e3;
      const sizeLerp = 1 - Math.pow(0.84, dt);
      const idleDrag = Math.pow(0.92, dt);
      const springDamping = Math.pow(0.85, dt);
      const morphDamping = Math.pow(0.815, dt);

      if (ripples.length > 0) {
        let rippleWrite = 0;
        for (let i = 0; i < ripples.length; i++) {
          const r = ripples[i];
          r.radius += (r.maxRadius - r.radius) * (1 - Math.pow(0.84, dt));
          r.alpha = Math.max(0, r.alpha - 0.018 * dt);
          if (r.alpha > 0.015 && r.radius < r.maxRadius - 1) {
            ripples[rippleWrite++] = r;
          }
        }
        ripples.length = rippleWrite;
      }

      let hasMotion = pointerActive || ripples.length > 0;
      let writeIdx = 0;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (pointerActive) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < r2) {
            const dist = Math.sqrt(d2) || 1;
            const force = (1 - dist / radius) * 4.8 * dt;
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }
        }

        if (p.delayMs > 0) {
          p.delayMs = Math.max(0, p.delayMs - dtMs);
          if (p.delayMs === 0 && (p.swirlVx !== 0 || p.swirlVy !== 0)) {
            p.vx += p.swirlVx;
            p.vy += p.swirlVy;
            p.swirlVx = 0;
            p.swirlVy = 0;
          }
          p.vx *= idleDrag;
          p.vy *= idleDrag;
        } else {
          if (p.morphMs > 0) {
            p.morphMs = Math.max(0, p.morphMs - dtMs);
          }
          const isMorphing = p.morphMs > 0;
          const stiffness = isMorphing ? p.spring : 0.052;
          const damping = isMorphing ? morphDamping : springDamping;
          p.vx = (p.vx + (p.hx - p.x) * stiffness * dt) * damping;
          p.vy = (p.vy + (p.hy - p.y) * stiffness * dt) * damping;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.s += (p.ts - p.s) * sizeLerp;

        if (p.retiring) {
          const distToTarget = Math.hypot(p.hx - p.x, p.hy - p.y);
          const fadeRate = distToTarget < 18 ? 0.14 : p.delayMs > 0 ? 0.01 : 0.032;
          p.alpha = Math.max(0, p.alpha - fadeRate * dt);
          if (p.alpha <= 0.02) {
            continue;
          }
        } else if (p.alpha < 1) {
          p.alpha = Math.min(1, p.alpha + 0.09 * dt);
        }

        if (
          p.delayMs > 0 ||
          p.morphMs > 0 ||
          p.alpha < 0.999 ||
          Math.abs(p.hx - p.x) > 0.06 ||
          Math.abs(p.hy - p.y) > 0.06 ||
          Math.abs(p.vx) > 0.02 ||
          Math.abs(p.vy) > 0.02 ||
          Math.abs(p.ts - p.s) > 0.02
        ) {
          hasMotion = true;
        } else if (!pointerActive) {
          // Snap to the exact glyph target so the final frame is pixel-stable before sleeping.
          p.x = p.hx;
          p.y = p.hy;
          p.vx = 0;
          p.vy = 0;
          p.s = p.ts;
          p.alpha = 1;
        }

        pts[writeIdx++] = p;
      }
      pts.length = writeIdx;
      draw();
      return hasMotion;
    };

    const loop = (now: number) => {
      if (disposed || !running) return;
      // Sleep the rAF entirely once every particle is pixel-stable; interaction wakes it again.
      const keepGoing = step(now);
      if (keepGoing && !disposed && running) {
        rafId = window.requestAnimationFrame(loop);
      } else {
        running = false;
        lastTime = 0;
        rafId = 0;
      }
    };

    const wakeLoop = () => {
      if (disposed || running || !visible || document.hidden || isMotionDisabled()) return;
      running = true;
      lastTime = 0;
      rafId = window.requestAnimationFrame(loop);
    };

    const syncLoop = () => {
      if (disposed) return;
      const reduced = isMotionDisabled();
      const shouldRun = visible && !document.hidden && !reduced;
      if (shouldRun) {
        wakeLoop();
      } else {
        running = false;
        lastTime = 0;
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (reduced && !wasReduced) {
        ripples = [];
        pts = pts.filter((p) => !p.retiring);
        for (const p of pts) {
          p.x = p.hx;
          p.y = p.hy;
          p.vx = p.vy = 0;
          p.s = p.ts;
          p.alpha = 1;
          p.delayMs = p.morphMs = p.swirlVx = p.swirlVy = 0;
        }
        draw();
      }
      wasReduced = reduced;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = getCanvasRect();
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      if (dblAnchor) {
        if (Math.hypot(nx - dblAnchor.x, ny - dblAnchor.y) < 18) return;
        dblAnchor = null;
      }
      pointer.x = nx;
      pointer.y = ny;
      wakeLoop();
    };
    const onPointerLeave = () => {
      dblAnchor = null;
      pointer.x = -1e4;
      pointer.y = -1e4;
    };
    const explodeAt = (cx: number, cy: number) => {
      if (disposed || isMotionDisabled()) return;
      ripples.push({
        x: cx,
        y: cy,
        radius: 6,
        maxRadius: Math.min(220, Math.max(W, H) * 0.44),
        alpha: 0.44,
      });
      for (const p of pts) {
        const angle = Math.atan2(p.y - cy, p.x - cx);
        const impulse = 10 + Math.random() * 18;
        p.vx += Math.cos(angle) * impulse;
        p.vy += Math.sin(angle) * impulse;
        p.delayMs = 0;
        p.swirlVx = 0;
        p.swirlVy = 0;
      }
      wakeLoop();
    };
    const SINGLE_CLICK_DELAY_MS = 115;
    const DOUBLE_CLICK_MAX_MS = 260;
    const DOUBLE_CLICK_MAX_DIST = 28;

    const onClick = (e: MouseEvent) => {
      const rect = getCanvasRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const now = performance.now();

      const isRapidDouble =
        lastClick !== null &&
        now - lastClick.time <= DOUBLE_CLICK_MAX_MS &&
        Math.hypot(cx - lastClick.x, cy - lastClick.y) <= DOUBLE_CLICK_MAX_DIST;

      if (isRapidDouble) {
        window.clearTimeout(clickTimer);
        clickTimer = 0;
        lastClick = null;
        dblAnchor = { x: cx, y: cy };
        pointer.x = -1e4;
        pointer.y = -1e4;
        setScene((prev) => toggleEasterEggScene(prev));
        return;
      }

      lastClick = { time: now, x: cx, y: cy };
      dblAnchor = null;
      if (isMotionDisabled()) return;
      window.clearTimeout(clickTimer);
      clickTimer = window.setTimeout(() => {
        clickTimer = 0;
        explodeAt(cx, cy);
      }, SINGLE_CLICK_DELAY_MS);
    };
    const onDoubleClick = (e: MouseEvent) => {
      e.preventDefault();
    };

    const scheduleBuild = () => {
      if (disposed) return;
      rectDirty = true;
      window.clearTimeout(rebuildTimer);
      rebuildTimer = window.setTimeout(() => build('reflow'), 120);
    };

    rebuildRef.current = build;

    const io = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver((entries) => {
      visible = entries.at(-1)?.isIntersecting ?? visible;
      syncLoop();
    });
    io?.observe(canvas);

    const ro = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(scheduleBuild);
    ro?.observe(wrap);
    window.addEventListener('resize', scheduleBuild, { passive: true });
    window.addEventListener('scroll', markRectDirty, { passive: true });
    document.addEventListener('visibilitychange', syncLoop);

    const mo = new MutationObserver(() => {
      if (disposed) return;
      if (readColors()) draw();
      syncLoop();
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-accent', 'data-motion'],
    });

    const onTweaks = (event: Event) => {
      if (disposed) return;
      const t = (event as CustomEvent<TweaksState>).detail ?? loadTweaks();
      const densityChanged = t.density !== density;
      density = t.density;
      motion = t.motion;
      const paletteChanged = readColors();
      if (densityChanged) build('reflow', true);
      else if (paletteChanged) draw();
      syncLoop();
    };
    window.addEventListener(TWEAKS_EVENT, onTweaks);

    const mql = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    mql?.addEventListener('change', syncLoop);

    canvas.addEventListener('pointermove', onPointerMove, { passive: true });
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('click', onClick);
    canvas.addEventListener('dblclick', onDoubleClick);

    readColors();
    build('initial', true);
    syncLoop();

    if (document.fonts?.status === 'loading') {
      document.fonts.ready.then(() => {
        if (disposed) return;
        build('reflow', true);
        syncLoop();
      });
    }

    return () => {
      disposed = true;
      if (heroReady) delete document.documentElement.dataset.heroReady;
      running = false;
      rebuildRef.current = null;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(rebuildTimer);
      window.clearTimeout(clickTimer);
      io?.disconnect();
      ro?.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', scheduleBuild);
      window.removeEventListener('scroll', markRectDirty);
      document.removeEventListener('visibilitychange', syncLoop);
      window.removeEventListener(TWEAKS_EVENT, onTweaks);
      mql?.removeEventListener('change', syncLoop);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('dblclick', onDoubleClick);
    };
  }, []);

  useEffect(() => {
    const prev = sceneRef.current;
    if (prev === scene) return;
    sceneRef.current = scene;
    const morphKind = resolveMorphKind(prev, scene);
    rebuildRef.current?.('morph', true, morphKind);
  }, [scene]);

  const activeMode = sceneToMode(scene);

  return (
    <div className="hero-particle-stage" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="hero-particle-canvas"
        role="img"
        aria-label={getSceneAriaLabel(scene)}
      />
      <div className="hero-glyph-switch" role="group" aria-label="切换首屏粒子字样">
        {(['C++', '测控'] as const).map((word) => (
          <button
            key={word}
            type="button"
            className={`hero-glyph-btn mono-num ${activeMode === word ? 'is-active' : ''}`}
            aria-pressed={activeMode === word}
            onClick={() => {
              const target: ParticleScene = word === 'C++' ? 'cpp' : 'ck';
              if (target !== scene) setScene(target);
            }}
          >
            {word}
          </button>
        ))}
      </div>
    </div>
  );
}
