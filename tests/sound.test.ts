import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isSoundEnabled, playSound, resetSoundEngineForTest, type SoundCue } from '../src/utils/sound';
import { applyTweaks, DEFAULT_TWEAKS, TWEAKS_STORAGE_KEY } from '../src/utils/tweaks';

interface MockAudioEnv {
  constructed: number;
  oscillators: number;
  resumeCalls: number;
  state: AudioContextState;
  failCtor?: boolean;
  freqs?: number[];
}

function installAudioMock(env: MockAudioEnv) {
  const param = (onSet?: (value: number) => void) => ({
    setValueAtTime: vi.fn((value: number) => onSet?.(value)),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });
  class FakeAudioContext {
    currentTime = 0;
    destination = {};
    get state() {
      return env.state;
    }
    constructor() {
      if (env.failCtor) throw new Error('AudioContext blocked');
      env.constructed += 1;
    }
    createBiquadFilter() {
      return { type: 'lowpass', frequency: param(), Q: param(), connect: vi.fn() };
    }
    createGain() {
      return { gain: param(), connect: vi.fn() };
    }
    createOscillator() {
      env.oscillators += 1;
      return {
        type: 'sine',
        frequency: param((value) => env.freqs?.push(value)),
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
    }
    resume() {
      env.resumeCalls += 1;
      return Promise.resolve();
    }
    close() {
      env.state = 'closed';
      return Promise.resolve();
    }
  }
  vi.stubGlobal('AudioContext', FakeAudioContext);
}

describe('pure Web Audio micro-sound engine', () => {
  beforeEach(() => {
    localStorage.removeItem(TWEAKS_STORAGE_KEY);
    applyTweaks(DEFAULT_TWEAKS);
    resetSoundEngineForTest();
  });

  afterEach(() => {
    resetSoundEngineForTest();
    localStorage.removeItem(TWEAKS_STORAGE_KEY);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('defaults to enabled and constructs zero AudioContexts once muted', () => {
    const env: MockAudioEnv = { constructed: 0, oscillators: 0, resumeCalls: 0, state: 'running' };
    installAudioMock(env);

    expect(isSoundEnabled()).toBe(true);
    applyTweaks({ ...DEFAULT_TWEAKS, sound: 'off' });
    expect(isSoundEnabled()).toBe(false);
    expect(playSound('nav')).toBe(false);
    expect(playSound('correct')).toBe(false);
    expect(env.constructed).toBe(0);
    expect(env.oscillators).toBe(0);
  });

  it('plays all 9 cues cleanly when enabled and respects cooldown throttling', () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    const env: MockAudioEnv = { constructed: 0, oscillators: 0, resumeCalls: 0, state: 'running' };
    installAudioMock(env);

    expect(playSound('enable', { force: true })).toBe(true);
    expect(env.constructed).toBe(1);
    expect(env.oscillators).toBeGreaterThan(0);

    applyTweaks({ ...DEFAULT_TWEAKS, sound: 'on' });
    expect(isSoundEnabled()).toBe(true);

    const cues: SoundCue[] = ['nav', 'check', 'correct', 'streak', 'error', 'crash', 'bootStep', 'bootReturn'];
    for (const cue of cues) {
      vi.advanceTimersByTime(300);
      expect(playSound(cue, { stepIndex: 2 }), cue).toBe(true);
    }

    const beforeThrottle = env.oscillators;
    expect(playSound('nav')).toBe(false);
    expect(env.oscillators).toBe(beforeThrottle);
  });

  it('degrades silently when AudioContext is missing, throws, or is suspended on passive boot cues', () => {
    applyTweaks({ ...DEFAULT_TWEAKS, sound: 'on' });
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('webkitAudioContext', undefined);
    expect(() => playSound('correct')).not.toThrow();
    expect(playSound('correct')).toBe(false);

    resetSoundEngineForTest();
    const throwingEnv: MockAudioEnv = { constructed: 0, oscillators: 0, resumeCalls: 0, state: 'running', failCtor: true };
    installAudioMock(throwingEnv);
    expect(() => playSound('check')).not.toThrow();
    expect(playSound('check')).toBe(false);

    resetSoundEngineForTest();
    const suspendedEnv: MockAudioEnv = { constructed: 0, oscillators: 0, resumeCalls: 0, state: 'suspended' };
    installAudioMock(suspendedEnv);
    expect(playSound('bootStep', { stepIndex: 0 })).toBe(false);
    expect(playSound('bootReturn')).toBe(false);
    expect(playSound('nav')).toBe(false);
    expect(playSound('enable', { force: true })).toBe(false);
    expect(playSound('correct')).toBe(false);
    expect(suspendedEnv.oscillators).toBe(0);
    expect(suspendedEnv.resumeCalls).toBeGreaterThan(0);
  });

  it('enforces enable cooldown across force/non-force calls and blocks all cues before browser user activation', () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    const env: MockAudioEnv = { constructed: 0, oscillators: 0, resumeCalls: 0, state: 'running' };
    installAudioMock(env);

    expect(playSound('enable', { force: true })).toBe(true);
    const oscAfterFirst = env.oscillators;
    expect(playSound('enable')).toBe(false);
    expect(playSound('enable', { force: true })).toBe(false);
    expect(env.oscillators).toBe(oscAfterFirst);

    vi.advanceTimersByTime(220);
    expect(playSound('enable', { force: true })).toBe(true);
    expect(env.oscillators).toBeGreaterThan(oscAfterFirst);

    resetSoundEngineForTest();
    const blockedEnv: MockAudioEnv = { constructed: 0, oscillators: 0, resumeCalls: 0, state: 'running' };
    installAudioMock(blockedEnv);
    applyTweaks({ ...DEFAULT_TWEAKS, sound: 'on' });
    vi.stubGlobal('navigator', { userActivation: { hasBeenActive: false } });

    expect(playSound('nav')).toBe(false);
    expect(playSound('check')).toBe(false);
    expect(playSound('enable', { force: true })).toBe(false);
    expect(playSound('bootStep', { stepIndex: 1 })).toBe(false);
    expect(blockedEnv.constructed).toBe(0);
    expect(blockedEnv.oscillators).toBe(0);
  });

  it('plays three strictly ascending pitch tiers across correct stepIndex 0/1/2 and streak', () => {
    vi.useFakeTimers();
    vi.setSystemTime(20_000);
    const tierFreqs = (cue: 'correct' | 'streak', stepIndex?: number) => {
      const freqs: number[] = [];
      resetSoundEngineForTest();
      installAudioMock({ constructed: 0, oscillators: 0, resumeCalls: 0, state: 'running', freqs });
      vi.advanceTimersByTime(300);
      expect(playSound(cue, stepIndex !== undefined ? { stepIndex } : undefined)).toBe(true);
      return freqs;
    };

    const t0 = tierFreqs('correct', 0);
    const t1 = tierFreqs('correct', 1);
    const t2 = tierFreqs('correct', 2);
    const streak = tierFreqs('streak');

    expect(t0).toContain(659.25);
    expect(t1).toContain(783.99);
    expect(t2).toContain(1046.5);
    expect(streak).toEqual(t2);
    expect(Math.max(...t0)).toBeLessThan(Math.max(...t1));
    expect(Math.max(...t1)).toBeLessThan(Math.max(...t2));
  });
});
