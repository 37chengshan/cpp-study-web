import { useEffect, useRef, useState } from 'react';
import { HERO_READY_EVENT } from '../../utils/bootSplash';
import { prefersReducedMotion } from '../../utils/motion';
import { loadTweaks, TWEAKS_EVENT, type ParticleDensity } from '../../utils/tweaks';

type GlyphMode = 'C++' | '测控';
type ParticleScene = 'cpp' | 'cpp-concepts' | 'ck' | 'ck-en';
type BuildMode = 'initial' | 'morph' | 'reflow';
type MorphKind = 'sweep-right' | 'sweep-left' | 'expand' | 'collapse';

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
  accentChance: number;
}

interface ConceptWordSpec {
  text: string;
  rx: number;
  ryFrac: number;
  scale: number;
  accentChance: number;
}

function sceneToMode(scene: ParticleScene): GlyphMode {
  return scene === 'ck' || scene === 'ck-en' ? '测控' : 'C++';
}

function toggleEasterEggScene(scene: ParticleScene): ParticleScene {
  switch (scene) {
    case 'cpp':
      return 'cpp-concepts';
    case 'cpp-concepts':
      return 'cpp';
    case 'ck':
      return 'ck-en';
    case 'ck-en':
      return 'ck';
  }
}

function resolveMorphKind(from: ParticleScene, to: ParticleScene): MorphKind {
  const fromMode = sceneToMode(from);
  const toMode = sceneToMode(to);
  if (fromMode !== toMode) {
    return toMode === '测控' ? 'sweep-right' : 'sweep-left';
  }
  return to === 'cpp-concepts' || to === 'ck-en' ? 'expand' : 'collapse';
}

function defaultMorphKindForScene(scene: ParticleScene): MorphKind {
  if (scene === 'cpp-concepts' || scene === 'ck-en') return 'expand';
  return scene === 'ck' ? 'sweep-right' : 'sweep-left';
}

function getSceneAriaLabel(scene: ParticleScene): string {
  switch (scene) {
    case 'cpp':
      return '交互粒子雕塑：C++。单击打散重组，双击展开 C++ 与 AI 概念词云。';
    case 'cpp-concepts':
      return '交互粒子雕塑：C++ 与 AI 概念词云（Vibe Coding、LLM、Pointer、Class、Prompt、Context、Thread）。单击打散，双击收起回 C++。';
    case 'ck':
      return '交互粒子雕塑：测控。单击打散重组，双击展开测控技术与仪器英文全称。';
    case 'ck-en':
      return '交互粒子雕塑：Measurement & Control Tech & Instrumentation。单击打散，双击切换回测控。';
  }
}

function computeSortKey(
  x: number,
  y: number,
  W: number,
  H: number,
  step: number,
  morphKind: MorphKind,
): number {
  if (morphKind === 'expand' || morphKind === 'collapse') {
    const cx = x - W * 0.5;
    const cy = y - H * 0.5;
    return (
      Math.atan2(cy, cx) * 180 +
      Math.hypot(cx, cy) * 0.12 +
      (Math.random() - 0.5) * step * 2
    );
  }
  return x * 1.15 + y * 0.35 + (Math.random() - 0.5) * step * 6;
}

function sampleConceptConstellation(
  octx: CanvasRenderingContext2D,
  W: number,
  H: number,
  density: ParticleDensity,
  morphKind: MorphKind,
): SamplePoint[] {
  const isCompact = W < 480;
  const safeTop = W < 640 ? 50 : 34;
  const safeBottom = H - (isCompact ? 14 : W < 640 ? 16 : 22);
  const usableH = Math.max(76, safeBottom - safeTop);

  const rows: ConceptWordSpec[][] = isCompact
    ? [
        [
          { text: 'LLM', rx: 0.17, ryFrac: 0.12, scale: 0.88, accentChance: 0.12 },
          { text: 'Pointer', rx: 0.49, ryFrac: 0.12, scale: 0.88, accentChance: 0.08 },
          { text: 'Class', rx: 0.84, ryFrac: 0.12, scale: 0.88, accentChance: 0.08 },
        ],
        [{ text: 'Vibe Coding', rx: 0.5, ryFrac: 0.5, scale: 1.24, accentChance: 0.36 }],
        [
          { text: 'Prompt', rx: 0.18, ryFrac: 0.86, scale: 0.86, accentChance: 0.1 },
          { text: 'Context', rx: 0.52, ryFrac: 0.86, scale: 0.86, accentChance: 0.1 },
          { text: 'Thread', rx: 0.84, ryFrac: 0.86, scale: 0.86, accentChance: 0.08 },
        ],
      ]
    : [
        [
          { text: 'LLM', rx: 0.17, ryFrac: 0.18, scale: 0.9, accentChance: 0.12 },
          { text: 'Pointer', rx: 0.48, ryFrac: 0.11, scale: 0.88, accentChance: 0.08 },
          { text: 'Class', rx: 0.76, ryFrac: 0.24, scale: 0.9, accentChance: 0.08 },
        ],
        [{ text: 'Vibe Coding', rx: 0.5, ryFrac: 0.52, scale: 1.32, accentChance: 0.36 }],
        [
          { text: 'Prompt', rx: 0.2, ryFrac: 0.84, scale: 0.86, accentChance: 0.1 },
          { text: 'Context', rx: 0.52, ryFrac: 0.9, scale: 0.86, accentChance: 0.1 },
          { text: 'Thread', rx: 0.83, ryFrac: 0.82, scale: 0.86, accentChance: 0.08 },
        ],
      ];

  const baseSize = isCompact
    ? Math.min(usableH * 0.21, W * 0.068)
    : Math.min(usableH * 0.19, W * 0.042);

  const fontFamily = isCompact
    ? '"Inter", system-ui, sans-serif'
    : '"JetBrains Mono", "Inter", system-ui, sans-serif';
  const step = isCompact
    ? Math.max(1.35, 1.65 / density)
    : Math.max(W < 640 ? 1.85 : 2.4, (W < 640 ? 2.2 : 3.2) / density);
  const dotFactor = isCompact ? 0.8 : 0.72;
  const targets: SamplePoint[] = [];

  for (const row of rows) {
    let widthsSum = 0;
    const rawSizes = row.map((item) => Math.max(11, baseSize * item.scale));
    for (let i = 0; i < row.length; i++) {
      octx.font = `800 ${rawSizes[i]}px ${fontFamily}`;
      widthsSum += octx.measureText(row[i].text).width;
    }

    const maxAllowed =
      row.length === 1
        ? W * 0.78
        : Math.max(40, W * 0.84 - (row.length - 1) * W * 0.055);
    const rowFit = widthsSum > 0 ? Math.min(1, maxAllowed / widthsSum) : 1;

    for (let i = 0; i < row.length; i++) {
      const item = row[i];
      const fontSize = Math.max(10.5, rawSizes[i] * rowFit);
      octx.font = `800 ${fontSize}px ${fontFamily}`;
      const measured = octx.measureText(item.text);
      const textW = measured.width;
      const halfW = textW * 0.5;
      const cx = Math.max(halfW + 10, Math.min(W - halfW - 10, W * item.rx));
      const cy = Math.max(
        safeTop + fontSize * 0.55,
        Math.min(safeBottom - fontSize * 0.55, safeTop + usableH * item.ryFrac),
      );

      octx.clearRect(0, 0, W, H);
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillText(item.text, cx, cy);

      const bx = Math.max(0, Math.floor(cx - halfW - 4));
      const by = Math.max(0, Math.floor(cy - fontSize * 0.75));
      const bw = Math.min(W - bx, Math.ceil(textW + 8));
      const bh = Math.min(H - by, Math.ceil(fontSize * 1.5));
      if (bw <= 0 || bh <= 0) continue;

      const data = octx.getImageData(bx, by, bw, bh).data;
      const startX = Math.ceil(bx / step) * step;
      const startY = Math.ceil(by / step) * step;

      for (let y = startY; y < by + bh; y += step) {
        const py = Math.min(bh - 1, Math.max(0, Math.round(y) - by));
        for (let x = startX; x < bx + bw; x += step) {
          const px = Math.min(bw - 1, Math.max(0, Math.round(x) - bx));
          if (data[(py * bw + px) * 4 + 3] > 96) {
            targets.push({
              x,
              y,
              size: step * (Math.random() * 0.2 + dotFactor),
              sortKey: computeSortKey(x, y, W, H, step, morphKind),
              accentChance: item.accentChance,
            });
          }
        }
      }
    }
  }

  targets.sort((a, b) => a.sortKey - b.sortKey);
  return targets;
}

const sceneTargetCache = new Map<string, SamplePoint[]>();
const MAX_CACHED_SCENE_TARGETS = 12;

function sampleSceneTargets(
  scene: ParticleScene,
  W: number,
  H: number,
  density: ParticleDensity,
  morphKind: MorphKind,
): SamplePoint[] {
  const key = `${scene}|${W}|${H}|${density}|${morphKind}`;
  const cached = sceneTargetCache.get(key);
  if (cached) {
    sceneTargetCache.delete(key);
    sceneTargetCache.set(key, cached);
    return cached.map((point) => ({ ...point }));
  }

  const targets = rasterizeSceneTargets(scene, W, H, density, morphKind);
  // A font that is still loading can change the glyph mask on the next paint.
  if (targets.length && document.fonts?.status !== 'loading') {
    if (sceneTargetCache.size === MAX_CACHED_SCENE_TARGETS) {
      const oldest = sceneTargetCache.keys().next().value;
      if (oldest !== undefined) sceneTargetCache.delete(oldest);
    }
    sceneTargetCache.set(key, targets);
    return targets.map((point) => ({ ...point }));
  }
  return targets;
}

function rasterizeSceneTargets(
  scene: ParticleScene,
  W: number,
  H: number,
  density: ParticleDensity,
  morphKind: MorphKind,
): SamplePoint[] {
  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const octx = off.getContext('2d', { willReadFrequently: true });
  if (!octx) return [];

  if (scene === 'cpp-concepts') {
    return sampleConceptConstellation(octx, W, H, density, morphKind);
  }

  if (scene === 'ck-en') {
    const isCompact = W < 480;
    const lines = isCompact
      ? ['MEASUREMENT', 'INSTRUMENTATION']
      : ['MEASUREMENT & CONTROL', 'TECH & INSTRUMENTATION'];

    let fontSize = isCompact ? Math.min(H * 0.19, W * 0.088) : Math.min(H * 0.24, W * 0.056);
    const fontFamily = isCompact
      ? '"Inter", system-ui, sans-serif'
      : '"JetBrains Mono", "Inter", system-ui, sans-serif';
    octx.font = `800 ${fontSize}px ${fontFamily}`;
    const maxLineW = Math.max(...lines.map((line) => octx.measureText(line).width));
    if (maxLineW > W * 0.88 && maxLineW > 0) {
      fontSize = Math.max(12, Math.floor(fontSize * ((W * 0.88) / maxLineW)));
    }

    octx.font = `800 ${fontSize}px ${fontFamily}`;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';

    const centerY = isCompact ? H * 0.6 : H * 0.55;
    const lineGap = fontSize * (isCompact ? 1.4 : 1.32);
    octx.fillText(lines[0], W / 2, centerY - lineGap * 0.5);
    octx.fillText(lines[1], W / 2, centerY + lineGap * 0.5);

    const data = octx.getImageData(0, 0, W, H).data;
    const step = isCompact
      ? Math.max(1.4, 1.7 / density)
      : Math.max(W < 640 ? 1.9 : 2.5, (W < 640 ? 2.4 : 3.3) / density);
    const dotFactor = isCompact ? 0.78 : 0.72;
    const targets: SamplePoint[] = [];

    for (let y = 0; y < H; y += step) {
      const py = Math.min(H - 1, Math.round(y));
      for (let x = 0; x < W; x += step) {
        const px = Math.min(W - 1, Math.round(x));
        if (data[(py * W + px) * 4 + 3] > 96) {
          targets.push({
            x,
            y,
            size: step * (Math.random() * 0.2 + dotFactor),
            sortKey: computeSortKey(x, y, W, H, step, morphKind),
            accentChance: 0.09,
          });
        }
      }
    }

    targets.sort((a, b) => a.sortKey - b.sortKey);
    return targets;
  }

  const word: GlyphMode = scene === 'ck' ? '测控' : 'C++';
  const baseGap = W < 640 ? 4 : 5;
  const step = Math.max(2, Math.round(baseGap / density));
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

  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      if (data[(y * W + x) * 4 + 3] > 128) {
        targets.push({
          x,
          y,
          size: step * (Math.random() * 0.32 + 0.52),
          sortKey: computeSortKey(x, y, W, H, step, morphKind),
          accentChance: 0.08,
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
    let density: ParticleDensity = loadTweaks().density;
    let running = false;
    let visible = true;
    let rafId = 0;
    let lastTime = 0;
    let rebuildTimer = 0;
    let clickTimer = 0;
    let lastClick: { time: number; x: number; y: number } | null = null;
    let dblAnchor: { x: number; y: number } | null = null;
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

      const curScene = sceneRef.current;
      const targets = sampleSceneTargets(curScene, W, H, density, morphKind);
      const T = targets.length;
      if (T === 0) {
        pts = [];
        drawBuiltFrame();
        return;
      }

      const reduced = prefersReducedMotion();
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
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      if (dblAnchor) {
        if (Math.hypot(nx - dblAnchor.x, ny - dblAnchor.y) < 18) return;
        dblAnchor = null;
      }
      pointer.x = nx;
      pointer.y = ny;
    };
    const onPointerLeave = () => {
      dblAnchor = null;
      pointer.x = -1e4;
      pointer.y = -1e4;
    };
    const explodeAt = (cx: number, cy: number) => {
      if (disposed || prefersReducedMotion()) return;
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
    const SINGLE_CLICK_DELAY_MS = 115;
    const DOUBLE_CLICK_MAX_MS = 260;
    const DOUBLE_CLICK_MAX_DIST = 28;

    const onClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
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
      if (prefersReducedMotion()) return;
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
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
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
