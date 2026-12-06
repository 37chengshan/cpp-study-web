import { loadTweaks, TWEAKS_EVENT, type TweaksState } from './tweaks';

export type SoundCue =
  | 'enable'
  | 'nav'
  | 'check'
  | 'correct'
  | 'streak'
  | 'error'
  | 'crash'
  | 'bootStep'
  | 'bootReturn';

const COOLDOWN_MS: Record<SoundCue, number> = {
  enable: 180,
  nav: 75,
  check: 75,
  correct: 90,
  streak: 140,
  error: 110,
  crash: 180,
  bootStep: 60,
  bootReturn: 180,
};

const BOOT_STEP_FREQS = [440, 493.88, 554.37, 659.25] as const;

interface ToneSpec {
  freq: number;
  endFreq?: number;
  delay?: number;
  duration: number;
  gain: number;
  type?: OscillatorType;
  cutoff?: number;
  overtoneGain?: number;
}

const CORRECT_TIERS: readonly (readonly ToneSpec[])[] = [
  [
    { freq: 523.25, duration: 0.12, gain: 0.066, overtoneGain: 0.16 },
    { freq: 659.25, delay: 0.055, duration: 0.17, gain: 0.072, overtoneGain: 0.16 },
  ],
  [
    { freq: 659.25, duration: 0.12, gain: 0.066, overtoneGain: 0.14 },
    { freq: 783.99, delay: 0.055, duration: 0.18, gain: 0.074, overtoneGain: 0.14 },
  ],
  [
    { freq: 659.25, duration: 0.11, gain: 0.062, overtoneGain: 0.14 },
    { freq: 783.99, delay: 0.055, duration: 0.14, gain: 0.07, overtoneGain: 0.12 },
    { freq: 1046.5, delay: 0.115, duration: 0.22, gain: 0.066, overtoneGain: 0.08, cutoff: 2300 },
  ],
];

let cachedEnabled: boolean | null = null;
let listenerBound = false;
let audioCtx: AudioContext | null = null;
let lastGlobalPlayedAt = -Infinity;
const lastCuePlayedAt: Partial<Record<SoundCue, number>> = {};

function ensureTweaksSubscription() {
  if (listenerBound || typeof window === 'undefined') return;
  listenerBound = true;
  window.addEventListener(TWEAKS_EVENT, (event: Event) => {
    const detail = (event as CustomEvent<TweaksState>).detail;
    if (detail) {
      cachedEnabled = detail.sound === 'on';
    }
  });
}

ensureTweaksSubscription();

export function isSoundEnabled(): boolean {
  ensureTweaksSubscription();
  if (cachedEnabled === null) {
    cachedEnabled = loadTweaks().sound === 'on';
  }
  return cachedEnabled;
}

function getAudioContextConstructor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  const win = window as Window & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext;
}

function hasUserActivationBlock(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { userActivation?: { hasBeenActive: boolean } };
  return nav.userActivation ? !nav.userActivation.hasBeenActive : false;
}

function acquireContext(cue: SoundCue): AudioContext | null {
  if (hasUserActivationBlock()) return null;
  if (!audioCtx) {
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'closed') {
    audioCtx = null;
    return null;
  }
  if (audioCtx.state === 'suspended') {
    if (cue === 'bootStep' || cue === 'bootReturn') return null;
    try {
      const resumeResult = audioCtx.resume?.();
      if (resumeResult && typeof resumeResult.catch === 'function') {
        void resumeResult.catch(() => undefined);
      }
    } catch {
      return null;
    }
    return null;
  }
  return audioCtx.state === 'running' ? audioCtx : null;
}

function scheduleTone(ctx: AudioContext, destination: AudioNode, spec: ToneSpec) {
  const start = ctx.currentTime + (spec.delay ?? 0);
  const attack = Math.min(0.009, spec.duration * 0.25);
  const stopAt = start + spec.duration + 0.015;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(spec.cutoff ?? 2600, start);
  filter.Q.setValueAtTime(0.7, start);
  filter.connect(destination);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(spec.gain, start + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, start + spec.duration);
  env.connect(filter);

  const osc = ctx.createOscillator();
  osc.type = spec.type ?? 'sine';
  osc.frequency.setValueAtTime(spec.freq, start);
  if (spec.endFreq && spec.endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(spec.endFreq, start + spec.duration);
  }
  osc.connect(env);
  osc.start(start);
  osc.stop(stopAt);

  if (spec.overtoneGain && spec.overtoneGain > 0) {
    const overEnv = ctx.createGain();
    overEnv.gain.setValueAtTime(0.0001, start);
    overEnv.gain.linearRampToValueAtTime(spec.gain * spec.overtoneGain, start + attack);
    overEnv.gain.exponentialRampToValueAtTime(0.0001, start + spec.duration * 0.72);
    overEnv.connect(filter);

    const overOsc = ctx.createOscillator();
    overOsc.type = 'sine';
    overOsc.frequency.setValueAtTime(spec.freq * 2, start);
    overOsc.connect(overEnv);
    overOsc.start(start);
    overOsc.stop(stopAt);
  }
}

export function playSound(
  cue: SoundCue,
  opts?: { stepIndex?: number; force?: boolean },
): boolean {
  const force = opts?.force === true;
  if (!force && !isSoundEnabled()) return false;

  const now = Date.now();
  if (now < lastGlobalPlayedAt) lastGlobalPlayedAt = now;
  const prevCue = lastCuePlayedAt[cue] ?? -Infinity;
  const effectivePrevCue = prevCue > now ? now : prevCue;
  if (now - effectivePrevCue < COOLDOWN_MS[cue] || now - lastGlobalPlayedAt < 24) {
    return false;
  }

  const ctx = acquireContext(cue);
  if (!ctx) return false;

  try {
    const master = ctx.destination;
    switch (cue) {
      case 'enable':
        scheduleTone(ctx, master, { freq: 523.25, duration: 0.14, gain: 0.068, overtoneGain: 0.18 });
        scheduleTone(ctx, master, { freq: 783.99, delay: 0.068, duration: 0.22, gain: 0.074, overtoneGain: 0.16 });
        break;
      case 'nav':
        scheduleTone(ctx, master, { freq: 240, endFreq: 118, duration: 0.026, gain: 0.044, cutoff: 1400 });
        break;
      case 'check':
        scheduleTone(ctx, master, { freq: 659.25, duration: 0.12, gain: 0.066, overtoneGain: 0.14, cutoff: 2400 });
        break;
      case 'correct': {
        const tierIndex = Math.max(0, Math.min(Math.floor(opts?.stepIndex ?? 0), CORRECT_TIERS.length - 1));
        for (const tone of CORRECT_TIERS[tierIndex]) {
          scheduleTone(ctx, master, tone);
        }
        break;
      }
      case 'streak':
        for (const tone of CORRECT_TIERS[CORRECT_TIERS.length - 1]) {
          scheduleTone(ctx, master, tone);
        }
        break;
      case 'error':
        scheduleTone(ctx, master, { freq: 293.66, duration: 0.1, gain: 0.052, cutoff: 1200 });
        scheduleTone(ctx, master, { freq: 261.63, delay: 0.075, duration: 0.15, gain: 0.048, cutoff: 1100 });
        break;
      case 'crash':
        scheduleTone(ctx, master, { freq: 185, endFreq: 120, duration: 0.085, gain: 0.078, type: 'triangle', cutoff: 680 });
        scheduleTone(ctx, master, { freq: 145, endFreq: 92, delay: 0.095, duration: 0.14, gain: 0.074, type: 'triangle', cutoff: 620 });
        break;
      case 'bootStep': {
        const idx = Math.abs(opts?.stepIndex ?? 0) % BOOT_STEP_FREQS.length;
        scheduleTone(ctx, master, {
          freq: BOOT_STEP_FREQS[idx],
          duration: 0.055,
          gain: 0.038,
          type: 'triangle',
          cutoff: 1900,
        });
        break;
      }
      case 'bootReturn':
        scheduleTone(ctx, master, { freq: 523.25, duration: 0.24, gain: 0.06, overtoneGain: 0.12 });
        scheduleTone(ctx, master, { freq: 783.99, delay: 0.055, duration: 0.28, gain: 0.068, overtoneGain: 0.14 });
        scheduleTone(ctx, master, { freq: 1046.5, delay: 0.115, duration: 0.34, gain: 0.05, overtoneGain: 0.08 });
        break;
    }
    lastCuePlayedAt[cue] = now;
    lastGlobalPlayedAt = now;
    return true;
  } catch {
    return false;
  }
}

export function resetSoundEngineForTest() {
  cachedEnabled = null;
  lastGlobalPlayedAt = -Infinity;
  for (const key of Object.keys(lastCuePlayedAt) as SoundCue[]) {
    delete lastCuePlayedAt[key];
  }
  if (audioCtx && audioCtx.state !== 'closed') {
    try {
      const closeRes = audioCtx.close?.();
      if (closeRes && typeof closeRes.catch === 'function') {
        void closeRes.catch(() => undefined);
      }
    } catch {
      // Ignore audio context close errors in tests.
    }
  }
  audioCtx = null;
}
