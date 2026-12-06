import type { PetBadgeId, PetKind } from '../utils/tweaks';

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
  fixedX?: boolean;
}

function expand(rows: string[], ox: number, oy: number, fixedX = false): Layer {
  return { ox, oy, fixedX, rows: rows.map((row) => row.replace(/(\d+)(.)/g, (_, count, pixel) => pixel.repeat(Number(count)))) };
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
      dizzy: expand(['o.o4.o.o', '.o6.o.'], 3, 2),
    },
    stretchBody: expand(['.14s.', ...Array(5).fill('16#')], 0, 3),
    blush: expand(['bb6.bb'], 3, 4),
    bubbles: [
      expand(['..A..', '.A.A.', '..A..'], 12, -4),
      expand(['.B...', 'B.B.A', '.B.A.'], 11, -5),
      expand(['A..B.', '..B.B', '.A.B.'], 10, -6),
    ],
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
      dizzy: expand(['o.o4.o.o', '.o6.o.'], 3, 3),
    },
    stretchBody: expand(['..10#..', '.13#.', '15#', '15#', '15#'], 0, 3),
    stretchLegs: expand(['##10.##', '##10.##'], 0, 8),
    blush: expand(['bb6.bb'], 3, 5),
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
      dizzy: expand(['o.o4.o.o', '.o6.o.'], 3, 3),
    },
    blush: expand(['bb6.bb'], 3, 5),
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
      dizzy: expand(['o.o4.o.o', '.o6.o.'], 3, 3),
    },
    blush: expand(['bb6.bb'], 3, 5),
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

const NIGHT_CAP = expand([
  '.....ccw.',
  '...ccccC.',
  '..cccccC.',
  '.ccccccC.',
  '8w.',
], 3, -4);

const NIGHT_CAP_LOAF: Layer = { ...NIGHT_CAP, oy: NIGHT_CAP.oy + 3 };

const ZZZ_FRAMES = [
  expand(['.3z', '..z.', '.3z'], 14, -5, true),
  expand(['4z', '..z.', '.z..', '4z'], 14, -6, true),
];

const JOY_FX_FRAMES = [
  expand(['.k9.r.r.', 'k.k7.3r', '.k9..r..'], 1, -6, true),
  expand(['r.r7..k.', '3r7.k.k', '.r9..k.'], 2, -7, true),
  expand(['..k4.r.r..k.', '.k.k3.3r.k.k', '..k5.r3.k.'], 1, -6, true),
];

const SWEAT_FRAMES = [
  expand(['.S', 'SS', 'SS'], 15, -1, true),
  expand(['.S', 'SS', '.S'], 15, 1, true),
];

const DUST_FRAMES = [
  expand(['.d.', 'dd.'], -3, 8),
  expand(['d..', '.dd'], -4, 7),
];

const PEEK_SPARK = expand(['.k.', 'k.k', '.k.'], 14, -4, true);

const BADGE_LAYERS: Record<Exclude<PetBadgeId, 'none'>, Layer> = {
  pointer: expand(['a.a.aa.', '.a..a.a', 'a.a.aa.', '4.a..', '4.a..'], -3, -5, true),
  vptr: expand(['g..gg..g', 'g.gGGg.g', '8g', '8G'], 4, -4, true),
  mutex: expand(['.3g.', 'g...g', '5G', 'GGaGG', '5G'], 13, -5, true),
};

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
  c: ['cap-body', 'steelblue'],
  C: ['cap-shade', 'darkslateblue'],
  w: ['cap-trim', 'cornsilk'],
  g: ['badge-gold', 'goldenrod'],
  G: ['badge-gold-shade', 'darkgoldenrod'],
  a: ['badge-accent', 'coral'],
  z: ['zzz', 'slategray'],
  b: ['blush', 'lightcoral'],
  k: ['sparkle', 'gold'],
  d: ['dust', 'silver'],
  S: ['sweat', 'deepskyblue'],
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
  pose: 'idle' | 'drag' | 'action' | 'walk' | 'loaf' | 'stretch' | 'joy' | 'peek' | 'bonk' | 'dash';
  tick: number;
  dir: -1 | 1;
  blink?: boolean;
  breath?: boolean;
  earTwitch?: boolean;
  noShadow?: boolean;
  badge?: PetBadgeId;
  sleepCap?: boolean;
  sleeping?: boolean;
}

type Layers = Array<Layer | null>;

function getSpriteFrame(kind: ActivePetKind, state: SpritePose): { layers: Layers; mirrorX?: boolean; lift?: number } {
  const { pose, tick, dir, blink, breath, earTwitch, noShadow, badge = 'none', sleepCap = false, sleeping = false } = state;
  const alternating = tick % 2 === 0;
  const stride = tick % 4;
  const shadow = noShadow ? null : pose === 'loaf' || pose === 'stretch' ? FRAMES.shadowWide : FRAMES.shadow;
  const closedEyes = blink || sleeping;
  const joyFx = JOY_FX_FRAMES[tick % JOY_FX_FRAMES.length];
  const sweatFx = SWEAT_FRAMES[tick % SWEAT_FRAMES.length];
  const dustFx = DUST_FRAMES[tick % DUST_FRAMES.length];

  let base: { layers: Layers; mirrorX?: boolean; lift?: number };
  switch (kind) {
    case 'crab': {
      const { body, legs, clawL, clawR, eyes, stretchBody, blush, bubbles } = FRAMES.crab;
      switch (pose) {
        case 'drag':
          base = { layers: [shadow, alternating ? legs.dangleB : legs.dangleA, alternating ? body.turnR : body.turnL, eyes.wide, clawL.up, clawR.up] };
          break;
        case 'action':
          base = {
            lift: stride === 1 || stride === 3 ? 1 : 0,
            layers: [
              shadow,
              alternating ? legs.stand : legs.crouch,
              alternating ? body.stand : body.squash,
              eyes.happy,
              stride % 2 === 0 ? clawL.up : clawL.open,
              stride % 2 === 0 ? clawR.open : clawR.up,
              bubbles[tick % bubbles.length],
            ],
          };
          break;
        case 'joy':
          base = {
            lift: alternating ? 2 : 0,
            layers: [shadow, alternating ? legs.dangleA : legs.stand, alternating ? body.stand : body.squash, blush, eyes.happy, clawL.up, clawR.up, joyFx],
          };
          break;
        case 'stretch':
          base = {
            layers: [shadow, legs.crouch, stretchBody, closedEyes ? eyes.blink : eyes.happy, clawL.open, clawR.open],
          };
          break;
        case 'peek':
          base = {
            layers: [shadow, legs.stand, dir === -1 ? body.turnL : body.turnR, eyes.wide, dir === -1 ? clawL.up : clawL.stub, dir === -1 ? clawR.stub : clawR.up, PEEK_SPARK],
          };
          break;
        case 'bonk':
          base = {
            layers: [shadow, legs.crouch, body.squash, eyes.dizzy, clawL.open, clawR.open, sweatFx],
          };
          break;
        case 'dash':
          base = {
            mirrorX: dir === -1,
            lift: alternating ? 1 : 0,
            layers: [shadow, dustFx, alternating ? legs.walkB : legs.walkA, body.turnR, eyes.wide, clawL.open, clawR.up],
          };
          break;
        case 'walk':
          base = {
            lift: stride === 1 ? 1 : 0,
            layers: [
              shadow,
              stride < 2 ? legs.walkA : legs.walkB,
              dir === -1 ? body.turnL : body.turnR,
              eyes.open,
              stride === 2 ? clawL.open : clawL.stub,
              stride === 0 ? clawR.open : clawR.stub,
            ],
          };
          break;
        default:
          base = { layers: [shadow, breath ? legs.crouch : legs.stand, body.stand, closedEyes ? eyes.blink : eyes.open, clawL.stub, clawR.stub] };
          break;
      }
      break;
    }
    case 'cat': {
      const { body, legs, ears, tail, eyes, paws, symHeart, stretchBody, stretchLegs, blush } = FRAMES.cat;
      const idleTail = tick % 4 < 2 ? tail.up : tail.sway;
      switch (pose) {
        case 'drag':
          base = { layers: [shadow, tail.puff, alternating ? legs.dangleB : legs.dangleA, body.stand, ears.airplane, eyes.wide] };
          break;
        case 'action':
          base = {
            lift: alternating ? 1 : 0,
            layers: [shadow, tail.puff, legs.stand, alternating ? body.stand : body.squash, ears.nod, blush, eyes.happy, alternating ? paws.cheer : paws.up, symHeart],
          };
          break;
        case 'joy':
          base = {
            lift: alternating ? 2 : 0,
            layers: [shadow, tail.puff, alternating ? legs.dangleA : legs.stand, alternating ? body.stand : body.squash, ears.stand, blush, eyes.happy, alternating ? paws.up : paws.cheer, joyFx],
          };
          break;
        case 'stretch':
          base = {
            layers: [shadow, tail.puff, stretchLegs, stretchBody, ears.nod, eyes.happy],
          };
          break;
        case 'peek':
          base = {
            layers: [shadow, tail.up, legs.stand, dir === -1 ? body.turnL : body.turnR, ears.twitch, eyes.wide, PEEK_SPARK],
          };
          break;
        case 'bonk':
          base = {
            layers: [shadow, tail.puff, legs.crouch, body.squash, ears.airplane, eyes.dizzy, sweatFx],
          };
          break;
        case 'dash':
          base = {
            mirrorX: dir === -1,
            lift: alternating ? 1 : 0,
            layers: [shadow, dustFx, tail.puff, alternating ? legs.walkB : legs.walkA, body.turnR, ears.airplane, eyes.wide, paws.cheer],
          };
          break;
        case 'walk':
          base = {
            lift: stride === 1 ? 1 : 0,
            layers: [shadow, idleTail, stride < 2 ? legs.walkA : legs.walkB, dir === -1 ? body.turnL : body.turnR, ears.stand, eyes.open],
          };
          break;
        case 'loaf':
          base = { layers: [shadow, ...CAT_LOAF] };
          break;
        default:
          base = { layers: [shadow, idleTail, legs.stand, body.stand, earTwitch ? ears.twitch : ears.stand, closedEyes ? eyes.blink : eyes.open] };
          break;
      }
      break;
    }
    case 'dragon': {
      const { body, legs, ears, tail, eyes, paws, flame, blush } = FRAMES.dragon;
      const mirrorX = dir === -1;
      const idleTail = tick % 4 < 2 ? tail.up : tail.sway;
      switch (pose) {
        case 'drag':
          base = { mirrorX, layers: [shadow, tail.puff, alternating ? legs.dangleB : legs.dangleA, body.stand, ears.airplane, eyes.wide, paws.up] };
          break;
        case 'action':
          base = {
            mirrorX,
            lift: alternating ? 1 : 0,
            layers: [shadow, tail.puff, legs.stand, body.turnR, ears.stand, tick % 3 === 2 ? eyes.squint : eyes.happy, alternating ? paws.cheer : paws.up, flame[tick % flame.length]],
          };
          break;
        case 'joy':
          base = {
            mirrorX,
            lift: alternating ? 2 : 1,
            layers: [shadow, tail.puff, alternating ? legs.dangleA : legs.stand, body.stand, ears.stand, blush, eyes.happy, alternating ? paws.up : paws.cheer, flame[0], joyFx],
          };
          break;
        case 'stretch':
          base = {
            mirrorX,
            layers: [shadow, tail.puff, legs.crouch, body.squash, ears.nod, eyes.happy, paws.up],
          };
          break;
        case 'peek':
          base = {
            mirrorX,
            layers: [shadow, tail.up, legs.stand, body.turnR, ears.stand, eyes.wide, paws.cheer, PEEK_SPARK],
          };
          break;
        case 'bonk':
          base = {
            mirrorX,
            layers: [shadow, tail.puff, legs.crouch, body.squash, ears.airplane, eyes.dizzy, paws.none, sweatFx],
          };
          break;
        case 'dash':
          base = {
            mirrorX,
            lift: alternating ? 2 : 1,
            layers: [shadow, dustFx, tail.puff, alternating ? legs.walkB : legs.walkA, body.turnR, ears.airplane, eyes.wide, alternating ? paws.up : paws.cheer],
          };
          break;
        case 'walk':
          base = {
            mirrorX,
            lift: stride === 1 ? 1 : 0,
            layers: [shadow, idleTail, stride < 2 ? legs.walkA : legs.walkB, body.turnR, ears.stand, eyes.open, alternating ? paws.none : paws.cheer],
          };
          break;
        default:
          base = { mirrorX, layers: [shadow, idleTail, legs.stand, body.stand, ears.stand, closedEyes ? eyes.blink : eyes.open, paws.none] };
          break;
      }
      break;
    }
    case 'whale': {
      const { body, tail, eyes, paws, spout, blush } = FRAMES.whale;
      const mirrorX = dir === -1;
      const idleTail = tick % 4 < 2 ? tail.up : tail.sway;
      switch (pose) {
        case 'drag':
          base = { mirrorX, layers: [shadow, tail.puff, body.stand, eyes.wide, ...paws.flap] };
          break;
        case 'action':
          base = {
            mirrorX,
            lift: alternating ? 1 : 0,
            layers: [shadow, tail.puff, alternating ? body.stand : body.squash, eyes.happy, ...paws.cheer, spout[tick % spout.length]],
          };
          break;
        case 'joy':
          base = {
            mirrorX,
            lift: alternating ? 2 : 0,
            layers: [shadow, tail.puff, alternating ? body.stand : body.squash, blush, eyes.happy, ...paws.cheer, spout[tick % spout.length], joyFx],
          };
          break;
        case 'stretch':
          base = {
            mirrorX,
            layers: [shadow, tail.puff, body.squash, eyes.happy, ...paws.flap],
          };
          break;
        case 'peek':
          base = {
            mirrorX,
            lift: 1,
            layers: [shadow, tail.up, body.turnR, eyes.wide, ...paws.cheer, PEEK_SPARK],
          };
          break;
        case 'bonk':
          base = {
            mirrorX,
            layers: [shadow, tail.sway, body.squash, eyes.dizzy, ...paws.none, sweatFx],
          };
          break;
        case 'dash':
          base = {
            mirrorX,
            lift: alternating ? 2 : 1,
            layers: [shadow, dustFx, tail.puff, body.turnR, eyes.wide, ...paws.flap],
          };
          break;
        case 'walk':
          base = {
            mirrorX,
            lift: stride === 1 || stride === 2 ? 1 : 0,
            layers: [shadow, idleTail, body.turnR, eyes.open, ...(alternating ? paws.none : paws.flap)],
          };
          break;
        default:
          base = { mirrorX, layers: [shadow, idleTail, body.stand, closedEyes ? eyes.blink : eyes.open, ...paws.none] };
          break;
      }
      break;
    }
  }

  const extras: Layers = [];
  if (sleepCap && badge !== 'vptr') {
    extras.push(pose === 'loaf' ? NIGHT_CAP_LOAF : NIGHT_CAP);
  }
  if (badge !== 'none') {
    const badgeLayer = BADGE_LAYERS[badge];
    extras.push(badge === 'vptr' && pose === 'loaf' ? { ...badgeLayer, oy: badgeLayer.oy + 3 } : badgeLayer);
  }
  if (sleeping && (pose === 'idle' || pose === 'loaf')) {
    extras.push(ZZZ_FRAMES[Math.floor(tick / 4) % ZZZ_FRAMES.length]);
  }

  return extras.length > 0 ? { ...base, layers: [...base.layers, ...extras] } : base;
}

function drawLayers(ctx: CanvasRenderingContext2D, layers: Layers, palette: Palette, ox: number, oy: number, size: number, mirrorX = false) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.imageSmoothingEnabled = false;
  for (const layer of layers) {
    if (!layer) continue;
    const useMirror = mirrorX && !layer.fixedX;
    layer.rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const color = palette[row[x]];
        if (!color) continue;
        const gridX = layer.ox + x;
        ctx.fillStyle = color;
        ctx.fillRect((ox + (useMirror ? 15 - gridX : gridX)) * size, (oy + layer.oy + y) * size, size, size);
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
