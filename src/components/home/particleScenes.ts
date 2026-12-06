import type { ParticleDensity } from '../../utils/tweaks';

type GlyphMode = 'C++' | '测控';
export type ParticleScene = 'cpp' | 'cpp-concepts' | 'ck' | 'ck-en';
export type MorphKind = 'sweep-right' | 'sweep-left' | 'expand' | 'collapse';

export interface SamplePoint {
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

export function sceneToMode(scene: ParticleScene): GlyphMode {
  return scene === 'ck' || scene === 'ck-en' ? '测控' : 'C++';
}

export function toggleEasterEggScene(scene: ParticleScene): ParticleScene {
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

export function resolveMorphKind(from: ParticleScene, to: ParticleScene): MorphKind {
  const fromMode = sceneToMode(from);
  const toMode = sceneToMode(to);
  if (fromMode !== toMode) {
    return toMode === '测控' ? 'sweep-right' : 'sweep-left';
  }
  return to === 'cpp-concepts' || to === 'ck-en' ? 'expand' : 'collapse';
}

export function defaultMorphKindForScene(scene: ParticleScene): MorphKind {
  if (scene === 'cpp-concepts' || scene === 'ck-en') return 'expand';
  return scene === 'ck' ? 'sweep-right' : 'sweep-left';
}

export function getSceneAriaLabel(scene: ParticleScene): string {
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

function appendMaskPoints(
  targets: SamplePoint[], data: ImageData, W: number, H: number, morphKind: MorphKind,
  step: number, dotFactor: number, spread: number, threshold: number, accentChance: number,
  bx = 0, by = 0,
) {
  const { width, height, data: pixels } = data;
  for (let y = Math.ceil(by / step) * step; y < by + height; y += step) {
    const row = Math.min(height - 1, Math.round(y) - by) * width;
    for (let x = Math.ceil(bx / step) * step; x < bx + width; x += step) {
      const column = Math.min(width - 1, Math.round(x) - bx);
      if (pixels[(row + column) * 4 + 3] > threshold) {
        targets.push({
          x, y, size: step * (Math.random() * spread + dotFactor),
          sortKey: computeSortKey(x, y, W, H, step, morphKind), accentChance,
        });
      }
    }
  }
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

      appendMaskPoints(targets, octx.getImageData(bx, by, bw, bh), W, H, morphKind,
        step, dotFactor, 0.2, 96, item.accentChance, bx, by);
    }
  }

  return targets;
}

const sceneTargetCache = new Map<string, SamplePoint[]>();
const MAX_CACHED_SCENE_TARGETS = 12;

export function sampleSceneTargets(
  scene: ParticleScene,
  W: number,
  H: number,
  density: ParticleDensity,
  morphKind: MorphKind,
): readonly SamplePoint[] {
  const key = `${scene}|${W}|${H}|${density}|${morphKind}`;
  const cached = sceneTargetCache.get(key);
  if (cached) {
    sceneTargetCache.delete(key);
    sceneTargetCache.set(key, cached);
    return cached;
  }

  const targets = rasterizeSceneTargets(scene, W, H, density, morphKind);
  targets.sort((a, b) => a.sortKey - b.sortKey);
  // A font that is still loading can change the glyph mask on the next paint.
  if (targets.length && document.fonts?.status !== 'loading') {
    if (sceneTargetCache.size === MAX_CACHED_SCENE_TARGETS) {
      const oldest = sceneTargetCache.keys().next().value;
      if (oldest !== undefined) sceneTargetCache.delete(oldest);
    }
    sceneTargetCache.set(key, targets);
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

    const step = isCompact
      ? Math.max(1.4, 1.7 / density)
      : Math.max(W < 640 ? 1.9 : 2.5, (W < 640 ? 2.4 : 3.3) / density);
    const dotFactor = isCompact ? 0.78 : 0.72;
    const targets: SamplePoint[] = [];

    appendMaskPoints(targets, octx.getImageData(0, 0, W, H), W, H, morphKind, step, dotFactor, 0.2, 96, 0.09);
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

  const targets: SamplePoint[] = [];
  appendMaskPoints(targets, octx.getImageData(0, 0, W, H), W, H, morphKind, step, 0.52, 0.32, 128, 0.08);
  return targets;
}
