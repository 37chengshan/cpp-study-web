import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../utils/motion';
import { loadTweaks, TWEAKS_EVENT, type ParticleDensity } from '../../utils/tweaks';

type GlyphWord = 'C++' | '测控';
type BuildMode = 'initial' | 'morph' | 'reflow';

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

interface SamplePoint {
  x: number;
  y: number;
  size: number;
  sortKey: number;
}

function sampleGlyphTargets(word: GlyphWord, W: number, H: number, gap: number): SamplePoint[] {
  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const octx = off.getContext('2d', { willReadFrequently: true });
  if (!octx) return [];

  const size = word === 'C++' ? Math.min(H * 0.86, W * 0.34) : Math.min(H * 0.82, W * 0.42);
  octx.font =
    word === 'C++'
      ? `800 ${size}px "JetBrains Mono", "Inter", system-ui, sans-serif`
      : `900 ${size}px "Noto Serif SC", "Songti SC", "Microsoft YaHei", serif`;
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.fillText(word, W / 2, H / 2 + size * 0.03);

  const data = octx.getImageData(0, 0, W, H).data;
  const targets: SamplePoint[] = [];

  for (let y = 0; y < H; y += gap) {
    for (let x = 0; x < W; x += gap) {
      if (data[(y * W + x) * 4 + 3] > 128) {
        targets.push({
          x,
          y,
          size: gap * (Math.random() * 0.32 + 0.52),
          sortKey: x * 1.15 + y * 0.35 + (Math.random() - 0.5) * gap * 6,
        });
      }
    }
  }

  targets.sort((a, b) => a.sortKey - b.sortKey);
  return targets;
}

function assignParticleTarget(
  p: Particle,
  target: SamplePoint,
  isMorph: boolean,
  sweepDir: number,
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

  const lift = (0.9 + Math.random() * 1.1) * scale;
  p.vx = p.vx * 0.4 + radialX * lift;
  p.vy = p.vy * 0.4 + radialY * lift;

  const u = Math.max(0, Math.min(1, p.x / Math.max(1, W)));
  p.delayMs = (sweepDir > 0 ? u : 1 - u) * 95 + Math.random() * 24;
  p.spring = 0.064 + Math.random() * 0.026;
  p.morphMs = 950;

  const tx = p.hx - p.x;
  const ty = p.hy - p.y;
  const dist = Math.hypot(tx, ty) || 1;
  const sign = p.y < H * 0.5 ? -1 : 1;
  const arcAmp = Math.min(dist * 0.042, 7.5) * scale * (0.72 + Math.random() * 0.56);
  p.swirlVx = (-ty / dist) * sign * arcAmp;
  p.swirlVy = (tx / dist) * sign * arcAmp;

  return p;
}

export function HeroParticleCanvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [glyph, setGlyph] = useState<GlyphWord>('C++');
  const glyphRef = useRef<GlyphWord>('C++');
  const rebuildRef = useRef<((mode: BuildMode, force?: boolean) => void) | null>(null);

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
    let density: ParticleDensity = loadTweaks().density;
    let running = false;
    let visible = true;
    let rafId = 0;
    let lastTime = 0;
    let rebuildTimer = 0;
    let colors = { ink: 'black', accent: 'firebrick' };
    const pointer = { x: -1e4, y: -1e4 };

    const readColors = () => {
      if (disposed) return;
      const cs = getComputedStyle(document.documentElement);
      colors = {
        ink: cs.getPropertyValue('--ink').trim() || cs.color || 'black',
        accent: cs.getPropertyValue('--accent').trim() || 'firebrick',
      };
    };

    const draw = () => {
      if (disposed || W < 40 || H < 40) return;
      ctx.clearRect(0, 0, W, H);
      for (const isAccent of [false, true]) {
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

    const build = (mode: BuildMode = 'initial', force = false) => {
      if (disposed) return;
      const rect = canvas.getBoundingClientRect();
      const nextW = Math.floor(rect.width);
      const nextH = Math.floor(rect.height);
      if (nextW < 40 || nextH < 40) return;
      if (mode === 'reflow' && !force && nextW === W && nextH === H && pts.length > 0) {
        return;
      }

      W = nextW;
      H = nextH;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetPixelW = W * dpr;
      const targetPixelH = H * dpr;
      if (canvas.width !== targetPixelW || canvas.height !== targetPixelH) {
        canvas.width = targetPixelW;
        canvas.height = targetPixelH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const word = glyphRef.current;
      const baseGap = W < 640 ? 4 : 5;
      const gap = Math.max(2, Math.round(baseGap / density));
      const targets = sampleGlyphTargets(word, W, H, gap);
      const T = targets.length;
      if (T === 0) {
        pts = [];
        draw();
        return;
      }

      const reduced = prefersReducedMotion();
      const sources = pts.filter((p) => !p.retiring || p.alpha > 0.2);
      sources.sort((a, b) => a.x * 1.15 + a.y * 0.35 - (b.x * 1.15 + b.y * 0.35));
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
            acc: Math.random() < 0.08,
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
        draw();
        return;
      }

      const isMorph = mode === 'morph';
      const sweepDir = word === '测控' ? 1 : -1;
      const next: Particle[] = [];

      if (S <= T) {
        const assignedTargets: Array<Particle | undefined> = new Array(T);
        for (let i = 0; i < S; i++) {
          const ti = Math.min(T - 1, Math.floor(((i + 0.5) * T) / S));
          const src = sources[i];
          src.retiring = false;
          assignedTargets[ti] = assignParticleTarget(src, targets[ti], isMorph, sweepDir, W, H);
        }
        for (let j = 0; j < T; j++) {
          const existing = assignedTargets[j];
          if (existing) {
            next.push(existing);
          } else {
            const si = Math.min(S - 1, Math.floor(((j + 0.5) * S) / T));
            const donor = sources[si];
            const bud: Particle = {
              x: donor.x + (Math.random() - 0.5) * 3,
              y: donor.y + (Math.random() - 0.5) * 3,
              hx: targets[j].x,
              hy: targets[j].y,
              vx: donor.vx,
              vy: donor.vy,
              s: donor.s,
              ts: targets[j].size,
              acc: Math.random() < 0.08,
              alpha: 0.3,
              retiring: false,
              delayMs: 0,
              spring: 0.052,
              morphMs: 0,
              swirlVx: 0,
              swirlVy: 0,
            };
            next.push(assignParticleTarget(bud, targets[j], isMorph, sweepDir, W, H));
          }
        }
      } else {
        const usedSources = new Set<number>();
        for (let j = 0; j < T; j++) {
          const si = Math.min(S - 1, Math.floor(((j + 0.5) * S) / T));
          usedSources.add(si);
          const src = sources[si];
          src.retiring = false;
          next.push(assignParticleTarget(src, targets[j], isMorph, sweepDir, W, H));
        }
        for (let i = 0; i < S; i++) {
          if (usedSources.has(i)) continue;
          const surplus = sources[i];
          const ti = Math.min(T - 1, Math.floor(((i + 0.5) * T) / S));
          surplus.retiring = true;
          next.push(assignParticleTarget(surplus, targets[ti], isMorph, sweepDir, W, H));
        }
      }

      pts = next;
      draw();
    };

    const step = (now: number) => {
      const rawDtMs = lastTime ? now - lastTime : 16.6667;
      lastTime = now;
      const dtMs = Math.max(1, Math.min(rawDtMs, 36));
      const dt = dtMs / 16.6667;

      const radius = 105;
      const r2 = radius * radius;
      const pointerActive = pointer.x > -1e3 && pointer.y > -1e3;
      const sizeLerp = 1 - Math.pow(0.84, dt);
      const idleDrag = Math.pow(0.92, dt);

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
          const damping = Math.pow(isMorphing ? 0.815 : 0.85, dt);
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

        pts[writeIdx++] = p;
      }
      pts.length = writeIdx;
      draw();
    };

    const loop = (now: number) => {
      if (disposed || !running) return;
      step(now);
      rafId = window.requestAnimationFrame(loop);
    };

    const syncLoop = () => {
      if (disposed) return;
      const reduced = prefersReducedMotion();
      const shouldRun = visible && !reduced;
      if (shouldRun && !running) {
        running = true;
        lastTime = 0;
        rafId = window.requestAnimationFrame(loop);
      } else if (!shouldRun) {
        running = false;
        lastTime = 0;
        window.cancelAnimationFrame(rafId);
        if (reduced) {
          pts = pts.filter((p) => !p.retiring);
          for (const p of pts) {
            p.x = p.hx;
            p.y = p.hy;
            p.vx = 0;
            p.vy = 0;
            p.s = p.ts;
            p.alpha = 1;
            p.delayMs = 0;
            p.morphMs = 0;
            p.swirlVx = 0;
            p.swirlVy = 0;
          }
          draw();
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    };
    const onPointerLeave = () => {
      pointer.x = -1e4;
      pointer.y = -1e4;
    };
    const onClick = (e: MouseEvent) => {
      if (prefersReducedMotion()) return;
      const rect = canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      for (const p of pts) {
        const angle = Math.atan2(p.y - cy, p.x - cx);
        const impulse = 10 + Math.random() * 18;
        p.vx += Math.cos(angle) * impulse;
        p.vy += Math.sin(angle) * impulse;
        p.delayMs = 0;
        p.swirlVx = 0;
        p.swirlVy = 0;
      }
    };

    const scheduleBuild = () => {
      if (disposed) return;
      window.clearTimeout(rebuildTimer);
      rebuildTimer = window.setTimeout(() => build('reflow'), 120);
    };

    rebuildRef.current = build;

    const io = new IntersectionObserver(([entry]) => {
      if (disposed) return;
      visible = Boolean(entry?.isIntersecting);
      syncLoop();
    });
    io.observe(canvas);

    const ro = new ResizeObserver(scheduleBuild);
    ro.observe(wrap);

    const mo = new MutationObserver(() => {
      if (disposed) return;
      readColors();
      draw();
      syncLoop();
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-accent', 'data-motion'],
    });

    const onTweaks = () => {
      if (disposed) return;
      const t = loadTweaks();
      const densityChanged = t.density !== density;
      density = t.density;
      readColors();
      if (densityChanged) build('reflow', true);
      else draw();
      syncLoop();
    };
    window.addEventListener(TWEAKS_EVENT, onTweaks);

    const mql = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    mql?.addEventListener('change', syncLoop);

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('click', onClick);

    readColors();
    build('initial', true);
    syncLoop();

    document.fonts?.ready?.then(() => {
      if (disposed) return;
      build('reflow', true);
      syncLoop();
    });

    return () => {
      disposed = true;
      running = false;
      rebuildRef.current = null;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(rebuildTimer);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener(TWEAKS_EVENT, onTweaks);
      mql?.removeEventListener('change', syncLoop);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onClick);
    };
  }, []);

  useEffect(() => {
    if (glyphRef.current === glyph) return;
    glyphRef.current = glyph;
    rebuildRef.current?.('morph', true);
  }, [glyph]);

  return (
    <div className="hero-particle-stage" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="hero-particle-canvas"
        role="img"
        aria-label={`交互粒子雕塑：${glyph}。点击可打散重组。`}
      />
      <div className="hero-glyph-switch" role="group" aria-label="切换首屏粒子字样">
        {(['C++', '测控'] as const).map((word) => (
          <button
            key={word}
            type="button"
            className={`hero-glyph-btn mono-num ${glyph === word ? 'is-active' : ''}`}
            aria-pressed={glyph === word}
            onClick={() => {
              if (word !== glyph) setGlyph(word);
            }}
          >
            {word}
          </button>
        ))}
      </div>
    </div>
  );
}
