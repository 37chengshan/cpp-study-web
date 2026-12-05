import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../utils/motion';
import { loadTweaks, TWEAKS_EVENT, type ParticleDensity } from '../../utils/tweaks';

type GlyphWord = 'C++' | '测控';

interface Particle {
  x: number;
  y: number;
  hx: number;
  hy: number;
  vx: number;
  vy: number;
  s: number;
  acc: boolean;
}

export function HeroParticleCanvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [glyph, setGlyph] = useState<GlyphWord>('C++');
  const glyphRef = useRef<GlyphWord>('C++');

  useEffect(() => {
    glyphRef.current = glyph;
  }, [glyph]);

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
      if (disposed) return;
      ctx.clearRect(0, 0, W, H);
      for (const isAccent of [false, true]) {
        ctx.fillStyle = isAccent ? colors.accent : colors.ink;
        for (const p of pts) {
          if (p.acc === isAccent) {
            ctx.fillRect(p.x, p.y, p.s, p.s);
          }
        }
      }
    };

    const build = () => {
      if (disposed) return;
      const rect = canvas.getBoundingClientRect();
      W = Math.floor(rect.width);
      H = Math.floor(rect.height);
      if (W < 40 || H < 40) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const off = document.createElement('canvas');
      off.width = W;
      off.height = H;
      const octx = off.getContext('2d', { willReadFrequently: true });
      if (!octx) return;

      const word = glyphRef.current;
      const size = word === 'C++' ? Math.min(H * 0.86, W * 0.34) : Math.min(H * 0.82, W * 0.42);
      octx.font =
        word === 'C++'
          ? `800 ${size}px "JetBrains Mono", "Inter", system-ui, sans-serif`
          : `900 ${size}px "Noto Serif SC", "Songti SC", "Microsoft YaHei", serif`;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillText(word, W / 2, H / 2 + size * 0.03);

      const data = octx.getImageData(0, 0, W, H).data;
      const baseGap = W < 640 ? 4 : 5;
      const gap = Math.max(2, Math.round(baseGap / density));
      const old = pts;
      const next: Particle[] = [];

      for (let y = 0; y < H; y += gap) {
        for (let x = 0; x < W; x += gap) {
          if (data[(y * W + x) * 4 + 3] > 128) {
            const prev = old[next.length];
            next.push({
              x: prev ? prev.x : x + (Math.random() - 0.5) * Math.min(W * 0.25, 120),
              y: prev ? prev.y : y + (Math.random() - 0.5) * Math.min(H * 0.25, 80),
              hx: x,
              hy: y,
              vx: prev ? prev.vx * 0.35 : 0,
              vy: prev ? prev.vy * 0.35 : 0,
              s: gap * (Math.random() * 0.32 + 0.52),
              acc: prev ? prev.acc : Math.random() < 0.08,
            });
          }
        }
      }

      pts = next;
      if (prefersReducedMotion()) {
        for (const p of pts) {
          p.x = p.hx;
          p.y = p.hy;
          p.vx = 0;
          p.vy = 0;
        }
      }
      draw();
    };

    const step = () => {
      const radius = 105;
      const r2 = radius * radius;
      for (const p of pts) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < r2) {
          const dist = Math.sqrt(d2) || 1;
          const force = (1 - dist / radius) * 4.8;
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force;
        }
        p.vx = (p.vx + (p.hx - p.x) * 0.048) * 0.85;
        p.vy = (p.vy + (p.hy - p.y) * 0.048) * 0.85;
        p.x += p.vx;
        p.y += p.vy;
      }
      draw();
    };

    const loop = () => {
      if (disposed || !running) return;
      step();
      rafId = window.requestAnimationFrame(loop);
    };

    const syncLoop = () => {
      if (disposed) return;
      const shouldRun = visible && !prefersReducedMotion();
      if (shouldRun && !running) {
        running = true;
        rafId = window.requestAnimationFrame(loop);
      } else if (!shouldRun) {
        running = false;
        window.cancelAnimationFrame(rafId);
        if (prefersReducedMotion()) {
          for (const p of pts) {
            p.x = p.hx;
            p.y = p.hy;
            p.vx = 0;
            p.vy = 0;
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
      }
    };

    const scheduleBuild = () => {
      if (disposed) return;
      window.clearTimeout(rebuildTimer);
      rebuildTimer = window.setTimeout(build, 120);
    };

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
      if (densityChanged) build();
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
    build();
    syncLoop();

    document.fonts?.ready?.then(() => {
      if (disposed) return;
      build();
      syncLoop();
    });

    return () => {
      disposed = true;
      running = false;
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
            onClick={() => setGlyph(word)}
          >
            {word}
          </button>
        ))}
      </div>
    </div>
  );
}
