import type { PetKind } from '../utils/tweaks';

export type ActivePetKind = Exclude<PetKind, 'off'>;

export const PET_LABELS = {
  off: '关闭桌宠',
  crab: 'Claude 小螃蟹',
  cat: 'Gemini 哈基米',
  dragon: 'GPT 小白龙',
  whale: 'DeepSeek 小鲸鱼',
} satisfies Record<PetKind, string>;

export const PET_CANVAS_WIDTH = 72;
export const PET_CANVAS_HEIGHT = 57;
export const PET_CANVAS_FOOT = 51;

interface Layer {
  ox: number;
  oy: number;
  rows: string[];
}

function expand(rows: string[], ox: number, oy: number): Layer {
  return { ox, oy, rows: rows.map((row) => row.replace(/(\d+)(.)/g, (_, count, pixel) => pixel.repeat(Number(count)))) };
}

function mirror(layer: Layer): Layer {
  const width = Math.max(...layer.rows.map((row) => row.length));
  return {
    ox: 16 - layer.ox - width,
    oy: layer.oy,
    rows: layer.rows.map((row) => row.padEnd(width, '.').split('').reverse().join('')),
  };
}

// The approved Tweaks prototype uses these obsidian-prism-inspired layers on a 16 × 10 body grid.
// Numerals repeat the next pixel, dots are transparent, and offsets place legs and props beyond the body.
const FRAMES = {
  shadow: expand(['12h'], 2, 10),
  shadowWide: expand(['14h'], 1, 10),
  crab: {
    body: {
      stand: expand(Array(8).fill('12#'), 2, 0),
      squash: expand(['.12s.', ...Array(6).fill('14#')], 1, 2),
      turnL: expand(Array(8).fill('11#s'), 2, 0),
      turnR: mirror(expand(Array(8).fill('11#s'), 2, 0)),
    },
    legs: {
      stand: expand(['.#.#4.#.#.', '.#.#4.#.#.'], 2, 8),
      crouch: expand(['.#.#4.#.#.'], 2, 9),
      walkA: expand(['.#.s4.#.s.', '.#6.#3.'], 2, 8),
      walkB: mirror(expand(['.#.s4.#.s.', '.#6.#3.'], 2, 8)),
      dangleA: expand(['.#.#4.#.#.', '.#.#8.', '.#.#8.'], 2, 8),
      dangleB: expand(['..#.#..#.#..', '4.#..#4.'], 2, 8),
    },
    clawL: {
      stub: expand(['##', '##'], 0, 5),
      up: expand(['##', '##', '#.'], 0, -2),
      open: expand(['##', '.#', '##'], 0, 4),
    },
    clawR: {
      stub: expand(['##', '##'], 14, 5),
      up: expand(['##', '##', '.#'], 14, -2),
      open: expand(['##', '#.', '##'], 14, 4),
    },
    eyes: {
      open: expand(['o6.o', 'o6.o'], 4, 2),
      blink: expand(['s6.s'], 4, 3),
      happy: expand(['.o6.o.', 'o.o4.o.o'], 3, 2),
      wide: expand(['oo6.oo', 'oo6.oo'], 3, 2),
    },
  },
  cat: {
    ears: {
      stand: expand(['#10.#', '##8.##'], 2, -1),
      nod: expand(['#10.#', '##8.##'], 2, 0),
      airplane: expand(['##12.##', '3#10.3#'], 0, 0),
      twitch: expand(['11.#', '##8.##'], 2, -1),
    },
    body: {
      stand: expand(Array(7).fill('12#'), 2, 1),
      squash: expand(['.12s.', ...Array(5).fill('14#')], 1, 3),
      turnL: expand(Array(7).fill('11#s'), 2, 1),
      turnR: mirror(expand(Array(7).fill('11#s'), 2, 1)),
    },
    legs: {
      stand: expand(['.#.#4.#.#.', '.#.#4.#.#.'], 2, 8),
      crouch: expand(['.#.#4.#.#.'], 2, 9),
      walkA: expand(['.#.s4.#.s.', '.#6.#3.'], 2, 8),
      walkB: mirror(expand(['.#.s4.#.s.', '.#6.#3.'], 2, 8)),
      dangleA: expand(['.#.#4.#.#.', '.#.#8.'], 2, 8),
      dangleB: expand(['..#.#..#.#..', '4.#..#4.'], 2, 8),
    },
    paws: {
      none: null,
      cheer: expand(['#14.#', '#14.#'], 0, 2),
      up: expand(['##12.##', '##12.##'], 0, -1),
    },
    tail: {
      up: expand(['.s', '.#', '.#', '##'], 14, 3),
      sway: expand(['.#', '.#', 's#', '#.'], 14, 3),
      puff: expand(['.#', '##', '##', 's#', '#.'], 14, 2),
    },
    eyes: {
      open: expand(['o6.o', 'o6.o'], 4, 3),
      blink: expand(['s6.s'], 4, 4),
      happy: expand(['.o6.o.', 'o.o4.o.o'], 3, 3),
      wide: expand(['oo6.oo', 'oo6.oo'], 3, 3),
    },
    symHeart: expand(['.r.r.', '5r', '.3r.', '..r..'], 5, -6),
  },
  dragon: {
    ears: {
      stand: expand(['.T12.T.', '..XT8.TX..'], 1, -1),
      nod: expand(['.T12.T.', '..XT8.TX..'], 1, 0),
      airplane: expand(['T14.T', '.XT10.TX.'], 1, -1),
    },
    body: {
      stand: expand(['12#', '12#', '12#', '12#', '3#6U3#', '3#6q3#', '3#6U3#'], 2, 1),
      squash: expand(['.12s.', '14#', '14#', '4#6U4#', '4#6q4#', '4#6U4#'], 1, 2),
      turnL: expand(['11#s', '11#s', '11#s', '11#s', '##6U3#s', '##6q3#s', '##6U3#s'], 2, 1),
      turnR: mirror(expand(['11#s', '11#s', '11#s', '11#s', '##6U3#s', '##6q3#s', '##6U3#s'], 2, 1)),
    },
    legs: {
      stand: expand(['.##6.##.', '.##6.##.'], 2, 8),
      crouch: expand(['.##6.##.'], 2, 9),
      walkA: expand(['.##6.ss.', '.##9.'], 2, 8),
      walkB: mirror(expand(['.##6.ss.', '.##9.'], 2, 8)),
      dangleA: expand(['.##6.##.', '.##9.'], 2, 8),
      dangleB: expand(['..##4.##..', '3.##..##3.'], 2, 8),
    },
    paws: {
      none: expand(['X14.X', 'Xq12.qX', '.X12.X.'], 0, 2),
      cheer: expand(['X14.X', 'Xq12.qX', '.XX10.XX.'], 0, 0),
      up: expand(['XX14.XX', 'Xqq12.qqX', '.XX12.XX.'], -1, 1),
    },
    tail: {
      up: expand(['3.T', '..XT', '.##.', '##s.'], 14, 4),
      sway: expand(['3.T', '.##T', '##s.'], 14, 5),
      puff: expand(['3.T', '..#T', '.##.', '##s.'], 14, 3),
    },
    eyes: {
      open: expand(['o6.o', 'o6.o'], 4, 3),
      blink: expand(['s6.s'], 4, 4),
      happy: expand(['.o6.o.', 'o.o4.o.o'], 3, 3),
      squint: expand(['o6.o', '.o4.o.', 'o6.o'], 4, 3),
      wide: expand(['oo6.oo', 'oo6.oo'], 3, 3),
    },
    flame: [
      expand(['.f.', 'YVf', '.f.'], 14, 3),
      expand(['..fF.', '.YVfF', 'VYYfF', '.fF..'], 14, 2),
      expand(['3.fF.', '.fYVfF', 'VYYfF.', '..fF..'], 14, 2),
    ],
  },
  whale: {
    body: {
      stand: expand(['.10#.', '12#', '12#', '12#', '12#', '##8U##', '#10U#', '.#8U#.', '..8T..'], 2, 1),
      squash: expand(['..10s..', '.12#.', '14#', '14#', '##10U##', '.#10U#.', '..10T..'], 1, 3),
      turnL: expand(['.9#s.', '11#s', '11#s', '11#s', '11#s', '#8U##s', '10U#s', '.8U#s.', '..8T..'], 2, 1),
      turnR: mirror(expand(['.9#s.', '11#s', '11#s', '11#s', '11#s', '#8U##s', '10U#s', '.8U#s.', '..8T..'], 2, 1)),
    },
    paws: {
      none: [expand(['.s', 'ss'], 0, 6), expand(['s.', 'ss'], 14, 6)],
      flap: [expand(['ss', '.s'], 0, 5), expand(['ss', 's.'], 14, 5)],
      cheer: [expand(['ss', '.s'], 0, 4), expand(['ss', 's.'], 14, 4)],
    },
    tail: {
      up: expand(['..#..#', '..4#', '3.##.', '..3#.', '.3#..', '##s3.'], 13, 1),
      sway: expand(['3.#..#', '..4#.', '..3#..', '.3#3.', '##s4.'], 13, 2),
      puff: expand(['..#..#', '..4#', '..3#.', '.3#..', '3#3.', '##s3.'], 13, 0),
    },
    eyes: {
      open: expand(['o6.o', 'o6.o'], 4, 3),
      blink: expand(['s6.s'], 4, 4),
      happy: expand(['.o6.o.', 'o.o4.o.o'], 3, 3),
      wide: expand(['oo6.oo', 'oo6.oo'], 3, 3),
    },
    spout: [
      expand(['.B..B.', '..AA..', '..BA..', '..AA..'], 5, -3),
      expand(['.B4.B.', 'B.A..A.B', '..AB.BA.', '3.AA3.', '3.BA3.', '3.AA3.'], 4, -5),
      expand(['..B4.B..', '.A6.A.', 'B3.BB3.B', '4.AA4.', '.B..BA..B.', '4.AA4.'], 3, -5),
    ],
  },
};

const CAT_LOAF = [
  expand(['.#', 's#', '#.'], 14, 6),
  expand(['.12s.', ...Array(5).fill('14#')], 1, 4),
  expand(['#10.#', '##8.##'], 2, 3),
  expand(['s6.s'], 4, 6),
];

type ColorTokens = Record<string, [token: string, fallback: string]>;

const SHARED = {
  h: ['shadow', 'transparent'],
  F: ['flame-dark', 'firebrick'],
  f: ['flame-warm', 'chocolate'],
  Y: ['flame-mid', 'goldenrod'],
  V: ['flame-core', 'cornsilk'],
  A: ['spout-a', 'dodgerblue'],
  B: ['spout-b', 'steelblue'],
  r: ['heart', 'indianred'],
} satisfies ColorTokens;

const PALETTE_TOKENS = {
  crab: {
    ...SHARED, '#': ['crab-body', 'coral'], s: ['crab-shade', 'sienna'], o: ['crab-eye', 'black'],
  },
  cat: {
    ...SHARED, '#': ['cat-body', 'mediumpurple'], s: ['cat-shade', 'slateblue'], o: ['cat-eye', 'black'],
  },
  dragon: {
    ...SHARED, '#': ['dragon-body', 'aliceblue'], s: ['dragon-shade', 'lightsteelblue'], o: ['dragon-eye', 'midnightblue'],
    U: ['dragon-belly', 'ghostwhite'], q: ['dragon-belly-mid', 'lavender'], T: ['dragon-horn', 'thistle'],
    X: ['dragon-horn-dark', 'lightslategray'],
  },
  whale: {
    ...SHARED, '#': ['whale-body', 'royalblue'], s: ['whale-shade', 'mediumblue'], o: ['whale-eye', 'black'],
    U: ['whale-belly', 'aliceblue'], T: ['whale-fin', 'lightskyblue'],
  },
} satisfies Record<ActivePetKind, ColorTokens>;

type Palette = Record<string, string>;

export function readPetPalette(doc: Document, kind: ActivePetKind): Palette {
  const style = doc.defaultView?.getComputedStyle(doc.documentElement);
  return Object.fromEntries(Object.entries(PALETTE_TOKENS[kind]).map(([pixel, [token, fallback]]) => [
    pixel, style?.getPropertyValue(`--pet-${token}`).trim() || fallback,
  ]));
}

export interface SpritePose {
  pose: 'idle' | 'drag' | 'action' | 'walk' | 'loaf';
  tick: number;
  dir: -1 | 1;
  blink?: boolean;
  breath?: boolean;
  earTwitch?: boolean;
  noShadow?: boolean;
}

type Layers = Array<Layer | null>;

function getSpriteFrame(kind: ActivePetKind, state: SpritePose): { layers: Layers; mirrorX?: boolean; lift?: number } {
  const { pose, tick, dir, blink, breath, earTwitch, noShadow } = state;
  const alternating = tick % 2 === 0;
  const shadow = noShadow ? null : pose === 'loaf' ? FRAMES.shadowWide : FRAMES.shadow;

  switch (kind) {
    case 'crab': {
      const { body, legs, clawL, clawR, eyes } = FRAMES.crab;
      switch (pose) {
        case 'drag':
          return { layers: [shadow, alternating ? legs.dangleB : legs.dangleA, alternating ? body.turnR : body.turnL, eyes.wide, clawL.up, clawR.up] };
        case 'action':
          return { layers: [shadow, alternating ? legs.stand : legs.crouch, alternating ? body.stand : body.squash, eyes.happy, clawL.up, clawR.up] };
        case 'walk':
          return { layers: [shadow, alternating ? legs.walkB : legs.walkA, dir === -1 ? body.turnL : body.turnR, eyes.open, clawL.stub, clawR.stub] };
        default:
          return { layers: [shadow, breath ? legs.crouch : legs.stand, body.stand, blink ? eyes.blink : eyes.open, clawL.stub, clawR.stub] };
      }
    }
    case 'cat': {
      const { body, legs, ears, tail, eyes, paws, symHeart } = FRAMES.cat;
      const idleTail = tick % 4 < 2 ? tail.up : tail.sway;
      switch (pose) {
        case 'drag':
          return { layers: [shadow, tail.puff, alternating ? legs.dangleB : legs.dangleA, body.stand, ears.airplane, eyes.wide] };
        case 'action':
          return { layers: [shadow, tail.puff, legs.stand, alternating ? body.stand : body.squash, ears.nod, eyes.happy, paws.cheer, symHeart] };
        case 'walk':
          return { layers: [shadow, idleTail, alternating ? legs.walkB : legs.walkA, dir === -1 ? body.turnL : body.turnR, ears.stand, eyes.open] };
        case 'loaf':
          return { layers: [shadow, ...CAT_LOAF] };
        default:
          return { layers: [shadow, idleTail, legs.stand, body.stand, earTwitch ? ears.twitch : ears.stand, blink ? eyes.blink : eyes.open] };
      }
    }
    case 'dragon': {
      const { body, legs, ears, tail, eyes, paws, flame } = FRAMES.dragon;
      const mirrorX = dir === -1;
      const idleTail = tick % 4 < 2 ? tail.up : tail.sway;
      switch (pose) {
        case 'drag':
          return { mirrorX, layers: [shadow, tail.puff, alternating ? legs.dangleB : legs.dangleA, body.stand, ears.airplane, eyes.wide, paws.up] };
        case 'action':
          return { mirrorX, layers: [shadow, tail.puff, legs.stand, body.turnR, ears.stand, tick % 3 === 2 ? eyes.squint : eyes.happy, alternating ? paws.cheer : paws.up, flame[tick % flame.length]] };
        case 'walk':
          return { mirrorX, layers: [shadow, idleTail, alternating ? legs.walkB : legs.walkA, body.turnR, ears.stand, eyes.open, alternating ? paws.none : paws.cheer] };
        default:
          return { mirrorX, layers: [shadow, idleTail, legs.stand, body.stand, ears.stand, blink ? eyes.blink : eyes.open, paws.none] };
      }
    }
    case 'whale': {
      const { body, tail, eyes, paws, spout } = FRAMES.whale;
      const mirrorX = dir === -1;
      const idleTail = tick % 4 < 2 ? tail.up : tail.sway;
      switch (pose) {
        case 'drag':
          return { mirrorX, layers: [shadow, tail.puff, body.stand, eyes.wide, ...paws.flap] };
        case 'action':
          return { mirrorX, layers: [shadow, tail.puff, alternating ? body.stand : body.squash, eyes.happy, ...paws.cheer, spout[tick % spout.length]] };
        case 'walk':
          return { mirrorX, lift: alternating ? 1 : 0, layers: [shadow, idleTail, body.turnR, eyes.open, ...(alternating ? paws.none : paws.flap)] };
        default:
          return { mirrorX, layers: [shadow, idleTail, body.stand, blink ? eyes.blink : eyes.open, ...paws.none] };
      }
    }
  }
}

function drawLayers(ctx: CanvasRenderingContext2D, layers: Layers, palette: Palette, ox: number, oy: number, size: number, mirrorX = false) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.imageSmoothingEnabled = false;
  for (const layer of layers) {
    if (!layer) continue;
    layer.rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const color = palette[row[x]];
        if (!color) continue;
        const gridX = layer.ox + x;
        ctx.fillStyle = color;
        ctx.fillRect((ox + (mirrorX ? 15 - gridX : gridX)) * size, (oy + layer.oy + y) * size, size, size);
      }
    });
  }
}

export function renderPetFrame(ctx: CanvasRenderingContext2D, kind: ActivePetKind, palette: Palette, state: SpritePose) {
  const { layers, mirrorX, lift = 0 } = getSpriteFrame(kind, state);
  drawLayers(ctx, layers, palette, 4, 7 - lift, 3, mirrorX);
}

export function renderMiniPet(canvas: HTMLCanvasElement, kind: ActivePetKind) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { layers } = getSpriteFrame(kind, { pose: 'idle', tick: 0, dir: 1, noShadow: true });
  const ox = kind === 'whale' ? 0 : kind === 'dragon' ? 1 : 2;
  drawLayers(ctx, layers, readPetPalette(canvas.ownerDocument, kind), ox, 2, 1);
}
