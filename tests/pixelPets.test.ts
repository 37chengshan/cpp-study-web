import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TweaksPanel } from '../src/components/layout/TweaksPanel';
import { PixelPetStage } from '../src/components/pets/PixelPetStage';
import { CHAPTER_CATALOG } from '../src/data/chapterCatalog';
import {
  findSweptLandingLedge, resolveTweaksToggleTransition, scanVisibleLedges, shouldDetachDocHost, stepPatrol,
  TWEAKS_DRAWER, TWEAKS_TRIGGER, VIEWPORT_BOTTOM, type LedgeRect,
} from '../src/pets/physics';
import { readPetPalette, renderPetFrame } from '../src/pets/sprites';
import {
  emitPetReaction, NIGHT_GREET_STORAGE_KEY, PET_MISTAKE_TEXT, PET_NIGHT_TEXT,
} from '../src/utils/petCompanion';
import { applyTweaks, DEFAULT_TWEAKS, loadTweaks, parseTweaks, TWEAKS_EVENT, TWEAKS_STORAGE_KEY } from '../src/utils/tweaks';

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', (query: string) => Object.assign(new EventTarget(), { media: query, matches: false }));
});

function docLedge(id: string, top: number, left = 0, right = 250): LedgeRect {
  return { id, kind: 'doc', left, right, top, height: 40, priority: 10, narrow: false };
}

const trigger = { ...docLedge(TWEAKS_TRIGGER, 560, 490, 590), kind: 'fixed', narrow: true } as const;
const drawer = { ...docLedge(TWEAKS_DRAWER, 300, 304, 590), kind: 'fixed', height: 250 } as const;
const floor = { ...docLedge(VIEWPORT_BOTTOM, 620, 8, 602), kind: 'fixed', height: 0, priority: 0 } as const;

describe('desk pet preference', () => {
  afterEach(() => {
    localStorage.removeItem(TWEAKS_STORAGE_KEY);
    delete document.documentElement.dataset.motion;
  });

  it('starts with a crab and migrates older or invalid pet settings', () => {
    expect(DEFAULT_TWEAKS.pet).toBe('crab');
    expect(DEFAULT_TWEAKS.sound).toBe('on');
    expect(DEFAULT_TWEAKS.petBadge).toBe('none');
    expect(parseTweaks(null)).toEqual(DEFAULT_TWEAKS);
    expect(parseTweaks({ accent: 'pine', motion: 'off', density: '1.4' })).toEqual({
      accent: 'pine', motion: 'off', density: 1.4, pet: 'crab', sound: 'on', petBadge: 'none',
    });
    expect(parseTweaks({ sound: 'off', petBadge: 'vptr' })).toMatchObject({ sound: 'off', petBadge: 'vptr' });
    expect(parseTweaks({ sound: 'loud', petBadge: 'invalid' })).toMatchObject({ sound: 'on', petBadge: 'none' });
    expect(parseTweaks({ pet: ['dragon'] }).pet).toBe('crab');
    expect(parseTweaks({ pet: 'rabbit' }).pet).toBe('crab');
    for (const pet of ['off', 'crab', 'cat', 'dragon', 'whale']) {
      expect(parseTweaks({ pet }).pet).toBe(pet);
    }
  });

  it('persists the choice and publishes the parsed single selection', () => {
    const listener = vi.fn();
    window.addEventListener(TWEAKS_EVENT, listener, { once: true });
    const next = applyTweaks({ ...DEFAULT_TWEAKS, pet: 'whale' });
    expect(loadTweaks()).toEqual(next);
    expect(listener).toHaveBeenCalledOnce();
    expect((listener.mock.calls[0][0] as CustomEvent).detail.pet).toBe('whale');
  });
});

describe('pet ledges', () => {
  it('uses visible real route frames and removes duplicate, small and hidden lines', () => {
    const host = document.createElement('div');
    host.innerHTML = `
      <header class="topbar"></header>
      <button class="tweaks-trigger"></button><div class="tweaks-drawer" hidden></div>
      <div class="chapter-card"><div class="callout"></div></div>
      <article class="quiz-card"></article><div class="lab-frame"></div>
      <div hidden><div class="roadmap-card"></div></div><footer class="site-footer"></footer>`;
    document.body.append(host);
    try {
      for (const [selector, x, y, width, height] of [
        ['.topbar', 0, 0, 610, 60], ['.tweaks-trigger', 490, 560, 100, 38], ['.tweaks-drawer', 304, 300, 286, 250],
        ['.chapter-card', 30, 135, 350, 120], ['.callout', 40, 136, 180, 80], ['.quiz-card', 30, 275, 350, 130],
        ['.lab-frame', 30, 440, 86, 100], ['.roadmap-card', 30, 480, 220, 50], ['.site-footer', 0, -40, 610, 100],
      ] as const) {
        host.querySelector(selector)!.getBoundingClientRect = () => new DOMRect(x, y, width, height);
      }
      const ledges = scanVisibleLedges(document, window);
      expect(ledges.map((ledge) => ledge.element?.className)).toEqual(['chapter-card', 'quiz-card', 'tweaks-trigger', undefined]);
      expect(ledges[2].narrow).toBe(true);
      expect(ledges.at(-1)).toMatchObject({ id: VIEWPORT_BOTTOM, top: window.innerHeight });
    } finally {
      host.remove();
    }
  });

  it('uses the horizontal position at the first downwards crossing', () => {
    const upper = docLedge('upper', 140, 70, 190);
    const lower = docLedge('lower', 250, 0, 320);
    expect(findSweptLandingLedge({ x: 80, y: 100 }, { x: 220, y: 300 }, [lower, upper, floor]))
      .toEqual({ ledge: upper, x: 108 });
    expect(findSweptLandingLedge({ x: 120, y: 145 }, { x: 110, y: 100 }, [upper, floor])).toBeNull();
  });

  it('keeps only fixed ledges with a visible top edge and a nonempty clipped width', () => {
    const element = document.createElement('button');
    element.className = TWEAKS_TRIGGER;
    document.body.append(element);
    try {
      const { innerWidth: width, innerHeight: height } = window;
      for (const [x, y, w, h] of [
        [width * 1.4, height - 40, 100, 40], [-100, height - 40, 100, 40],
        [width - 8, height - 40, 100, 40], [100, -1, 100, 40], [100, height, 100, 40],
      ]) {
        element.getBoundingClientRect = () => new DOMRect(x, y, w, h);
        expect(scanVisibleLedges(document, window).map(({ id }) => id)).toEqual([VIEWPORT_BOTTOM]);
      }
      element.getBoundingClientRect = () => new DOMRect(width - 72, height - 40, 100, 40);
      expect(scanVisibleLedges(document, window)[0]).toMatchObject({
        id: TWEAKS_TRIGGER, left: width - 72, right: width - 8, top: height - 40,
      });
    } finally {
      element.remove();
    }
  });

  it('passes through narrow and covered lines and always catches the viewport bottom', () => {
    const occluders = [{ left: 0, right: 610, top: 0, bottom: 64 }, { ...drawer, bottom: 550 }];
    const candidates = [
      docLedge('topbar-covered', 75), docLedge('too-narrow', 150, 85, 125),
      docLedge('drawer-covered', 400, 320, 410), floor,
    ];
    expect(findSweptLandingLedge({ x: 106, y: 40 }, { x: 112, y: 650 }, candidates, occluders)?.ledge).toBe(floor);
    expect(findSweptLandingLedge({ x: 355, y: 380 }, { x: 355, y: 650 }, candidates, occluders)?.ledge).toBe(floor);
    expect(findSweptLandingLedge({ x: 800, y: 630 }, { x: 800, y: 660 }, candidates, occluders)?.x).toBeLessThan(floor.right);
    expect(findSweptLandingLedge({ x: 480, y: 150 }, { x: 480, y: 600 }, [drawer, trigger, floor], occluders)?.ledge).toBe(drawer);
  });

  it('hops to the drawer when perched on the trigger or covered, and returns from the far side', () => {
    expect(resolveTweaksToggleTransition(true, { x: 540, y: 560 }, trigger.id, [trigger, drawer]))
      .toEqual({ type: 'hop', target: { x: 540, ledge: drawer } });
    expect(resolveTweaksToggleTransition(true, { x: 300, y: 400 }, null, [drawer])?.type).toBe('hop');
    expect(resolveTweaksToggleTransition(true, { x: 120, y: 400 }, null, [drawer])).toBeNull();
    expect(resolveTweaksToggleTransition(false, { x: 350, y: 300 }, drawer.id, [trigger]))
      .toEqual({ type: 'drop', target: { x: 540, ledge: trigger } });
  });

  it('turns at either end of a wide line and never patrols a narrow button', () => {
    const wide = docLedge('wide', 300, 200, 350);
    expect(stepPatrol(321, 1, 20, wide)).toEqual({ x: 322, dir: -1 });
    expect(stepPatrol(229, -1, 20, wide)).toEqual({ x: 228, dir: 1 });
    expect(stepPatrol(540, 1, 40, trigger)).toEqual({ x: 540, dir: 1 });
    expect(stepPatrol(245, 1, 40, docLedge('short', 300, 200, 315))).toEqual({ x: 245, dir: 1 });
  });

  it('detaches a document host that scrolls out, folds up, shrinks or unmounts', () => {
    expect(shouldDetachDocHost(docLedge('visible', 160), 620, 60)).toBe(false);
    expect(shouldDetachDocHost(docLedge('under-topbar', 70), 620, 60)).toBe(true);
    expect(shouldDetachDocHost(docLedge('below-viewport', 619), 620, 60)).toBe(true);
    expect(shouldDetachDocHost(docLedge('shrunk', 250, 0, 87), 620, 60)).toBe(true);
    expect(shouldDetachDocHost({ ...docLedge('folded', 250), height: 15 }, 620, 60)).toBe(true);
    expect(shouldDetachDocHost({ ...docLedge('hr-zero', 250, 0, 320), thin: true, height: 0 }, 620, 60)).toBe(true);
    expect(shouldDetachDocHost({ ...docLedge('hr-subpixel', 250, 0, 320), thin: true, height: 0.5 }, 620, 60)).toBe(false);
    expect(shouldDetachDocHost({ ...docLedge('hr-visible', 250, 0, 320), thin: true, height: 2 }, 620, 60)).toBe(false);
    expect(shouldDetachDocHost(null, 620, 60)).toBe(true);
  });

  it('retains wide thin and subpixel <hr> dividers as landing ledges while dropping zero-height rules', () => {
    const host = document.createElement('div');
    host.innerHTML = `<hr class="divider-ok" /><hr class="divider-sub" /><hr class="divider-empty" />`;
    document.body.append(host);
    try {
      host.querySelector('.divider-ok')!.getBoundingClientRect = () => new DOMRect(40, 260, 320, 2);
      host.querySelector('.divider-sub')!.getBoundingClientRect = () => new DOMRect(40, 415, 320, 0.5);
      host.querySelector('.divider-empty')!.getBoundingClientRect = () => new DOMRect(40, 340, 320, 0);
      const ledges = scanVisibleLedges(document, window);
      const hrLedge = ledges.find((l) => l.element?.className === 'divider-ok');
      const subLedge = ledges.find((l) => l.element?.className === 'divider-sub');
      expect(hrLedge).toMatchObject({ thin: true, height: 2, top: 260 });
      expect(subLedge).toMatchObject({ thin: true, height: 0.5, top: 415 });
      expect(ledges.some((l) => l.element?.className === 'divider-empty')).toBe(false);
      expect(findSweptLandingLedge({ x: 180, y: 220 }, { x: 180, y: 400 }, ledges)?.ledge).toBe(hrLedge);
      expect(findSweptLandingLedge({ x: 180, y: 360 }, { x: 180, y: 500 }, ledges)?.ledge).toBe(subLedge);
    } finally {
      host.remove();
    }
  });
});

describe('shared pixel pet stage', () => {
  let container: HTMLDivElement;
  let root: Root;
  const actEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const entitySelector = '[data-pixel-pet-entity="true"]';

  function render(routeKey: string, completedSectionIds: readonly string[] = []) {
    act(() => root.render([
      createElement(TweaksPanel, { key: 'tweaks', theme: 'light', onSetTheme: vi.fn(), completedSectionIds }),
      createElement(PixelPetStage, { key: 'pet', routeKey, completedSectionIds }),
    ]));
  }

  function click(selector: string) {
    act(() => container.querySelector<HTMLButtonElement>(selector)!.click());
  }

  function pointer(target: EventTarget, type: string, x: number, y: number, id = 1) {
    const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
    Object.defineProperty(event, 'pointerId', { value: id });
    act(() => target.dispatchEvent(event));
  }

  function addLandingCard() {
    const card = document.createElement('article');
    card.className = 'quiz-card';
    card.getBoundingClientRect = () => new DOMRect(100, 330, 300, 160);
    container.append(card);
  }

  beforeEach(() => {
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    applyTweaks({ ...DEFAULT_TWEAKS, motion: 'off' });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('tweaks-trigger')) return new DOMRect(490, 560, 100, 38);
      if (this.classList.contains('tweaks-drawer') && !this.hidden) return new DOMRect(304, 300, 286, 250);
      return new DOMRect();
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    localStorage.removeItem(TWEAKS_STORAGE_KEY);
    delete document.documentElement.dataset.motion;
    delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    vi.restoreAllMocks();
  });

  it('keeps one shared entity across all choices and routes, then removes it when switched off', () => {
    render('home');
    const pet = container.querySelector(entitySelector);
    expect(pet?.getAttribute('data-pet-kind')).toBe('crab');
    click('.tweaks-trigger');
    for (const [name, kind] of [['哈基米', 'cat'], ['小白龙', 'dragon'], ['小鲸鱼', 'whale']]) {
      click(`.tweaks-pet-btn[aria-label$="${name}"]`);
      expect(container.querySelectorAll(entitySelector)).toHaveLength(1);
      expect(pet?.getAttribute('data-pet-kind')).toBe(kind);
    }
    render('labs');
    expect(container.querySelector(entitySelector)).toBe(pet);
    click('.tweaks-pet-btn.is-off');
    expect(container.querySelector(entitySelector)).toBeNull();
    expect(loadTweaks().pet).toBe('off');
    click('.tweaks-pet-btn[aria-label$="小白龙"]');
    expect(container.querySelectorAll(`${entitySelector}[data-pet-kind="dragon"]`)).toHaveLength(1);
  });

  it('allows pet presses with the drawer open and settles instantly without requesting frames', () => {
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    render('home');
    const pet = container.querySelector<HTMLElement>(entitySelector)!;
    const panel = container.querySelector<HTMLElement>('.tweaks-drawer')!;
    expect(pet.style.transform).toContain('540px, 560px');
    click('.tweaks-trigger');
    expect(pet.style.transform).toContain('540px, 300px');
    pointer(pet, 'pointerdown', 540, 280);
    pointer(pet, 'pointerup', 544, 280);
    expect(panel.hidden).toBe(false);
    pointer(pet, 'pointerdown', 540, 280);
    pointer(pet, 'pointermove', 535, 280);
    expect(pet.classList.contains('is-dragging')).toBe(true);
    pointer(pet, 'pointerup', 535, 280);
    expect(panel.hidden).toBe(false);
    click('.tweaks-close-btn');
    expect(pet.style.transform).toContain('540px, 560px');
    expect(raf).not.toHaveBeenCalled();
  });

  it('lands on the visible viewport floor when the Tweaks trigger is offscreen', () => {
    vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (this: HTMLElement) {
      return this.classList.contains(TWEAKS_TRIGGER)
        ? new DOMRect(window.innerWidth * 1.4, window.innerHeight - 40, 100, 40)
        : new DOMRect();
    });
    render('home');
    const pet = container.querySelector<HTMLElement>(entitySelector)!;
    expect(pet.style.transform).toBe(`translate3d(36px, ${window.innerHeight}px, 0) rotate(0deg)`);
  });

  it('finishes a drag when the active pointer moves and releases directly on window', () => {
    render('home');
    addLandingCard();
    const pet = container.querySelector<HTMLElement>(entitySelector)!;
    const capture = vi.fn(() => { throw new DOMException('Pointer unavailable', 'NotFoundError'); });
    Object.defineProperty(pet, 'setPointerCapture', { value: capture });
    pointer(pet, 'pointerdown', 540, 543);
    expect(capture).toHaveBeenCalledWith(1);
    pointer(window, 'pointermove', 240, 245);
    expect(pet.classList.contains('is-dragging')).toBe(true);
    expect(pet.style.transform).toContain('240px, 262px');

    pointer(window, 'pointercancel', 60, 500, 2);
    expect(pet.classList.contains('is-dragging')).toBe(true);
    pointer(window, 'pointerup', 240, 245);
    expect(pet.classList.contains('is-dragging')).toBe(false);
    expect(pet.style.transform).toContain('240px, 330px');
  });

  it('lands cleanly on the card edge aimed at with the center of the pet without showing a drag highlight', () => {
    render('home');
    addLandingCard();
    const pet = container.querySelector<HTMLElement>(entitySelector)!;
    expect(container.querySelector('.pet-ledge-highlight')).toBeNull();
    pointer(pet, 'pointerdown', 540, 543);
    pointer(pet, 'pointermove', 240, 330);
    expect(pet.style.transform).toContain('240px, 347px');
    expect(container.querySelector('.pet-ledge-highlight')).toBeNull();
    pointer(pet, 'pointerup', 240, 330);
    expect(pet.style.transform).toContain('240px, 330px');

    pointer(pet, 'pointerdown', 240, 313);
    pointer(pet, 'pointermove', 240, 334);
    pointer(pet, 'pointerup', 240, 334);
    expect(pet.style.transform).toContain(`240px, ${window.innerHeight}px`);
  });

  it('uses no animation frames at idle and cancels an active hop when switched off', () => {
    act(() => applyTweaks(DEFAULT_TWEAKS));
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    render('home');
    expect(raf).not.toHaveBeenCalled();
    click('.tweaks-trigger');
    expect(raf).toHaveBeenCalledOnce();
    const hopFrame = raf.mock.results[0].value;
    click('.tweaks-pet-btn.is-off');
    expect(cancel).toHaveBeenCalledWith(hopFrame);
    expect(raf).toHaveBeenCalledOnce();
    expect(container.querySelector(entitySelector)).toBeNull();
  });

  it('syncs Tweaks sound & badge unlocks and shows non-stacking pet bubbles with zero rAF in reduced motion', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 6, 23, 15, 0));
    vi.stubGlobal('innerWidth', 600);
    sessionStorage.removeItem(NIGHT_GREET_STORAGE_KEY);
    const raf = vi.spyOn(window, 'requestAnimationFrame');

    const ch01Sections = CHAPTER_CATALOG.find((c) => c.id === 'ch01')!.sections.map((s) => s.id);
    render('home', ch01Sections);

    const pet = container.querySelector<HTMLElement>(entitySelector)!;
    const bubble = pet.querySelector<HTMLElement>('.pet-bubble')!;
    expect(bubble.hidden).toBe(false);
    expect(bubble.dataset.mood).toBe('night');
    expect(bubble.textContent).toBe(PET_NIGHT_TEXT);
    expect(pet.dataset.bubbleAlign).toBe('right');

    click('.tweaks-trigger');
    const soundOffBtn = container.querySelector<HTMLButtonElement>('[aria-label="微音效开关"] button:nth-child(2)')!;
    const soundOnBtn = container.querySelector<HTMLButtonElement>('[aria-label="微音效开关"] button:nth-child(1)')!;
    expect(loadTweaks().sound).toBe('on');
    act(() => soundOffBtn.click());
    expect(loadTweaks().sound).toBe('off');
    act(() => soundOnBtn.click());
    expect(loadTweaks().sound).toBe('on');

    const ptrBadgeBtn = container.querySelector<HTMLButtonElement>('[aria-label="桌宠成长徽章"] button:nth-child(2)')!;
    const vptrBadgeBtn = container.querySelector<HTMLButtonElement>('[aria-label="桌宠成长徽章"] button:nth-child(3)')!;
    expect(ptrBadgeBtn.disabled).toBe(false);
    expect(vptrBadgeBtn.disabled).toBe(true);

    act(() => ptrBadgeBtn.click());
    expect(loadTweaks().petBadge).toBe('pointer');
    expect(pet.getAttribute('data-pet-badge')).toBe('pointer');

    act(() => {
      emitPetReaction({ mood: 'cheer', text: 'return 0;', durationMs: 1200 });
      emitPetReaction({ mood: 'mistake', text: PET_MISTAKE_TEXT, durationMs: 1200 });
    });
    expect(pet.querySelectorAll('.pet-bubble')).toHaveLength(1);
    expect(bubble.dataset.mood).toBe('mistake');
    expect(bubble.textContent).toBe(PET_MISTAKE_TEXT);

    act(() => { vi.advanceTimersByTime(1300); });
    expect(bubble.hidden).toBe(true);
    expect(raf).not.toHaveBeenCalled();

    vi.useRealTimers();
    sessionStorage.removeItem(NIGHT_GREET_STORAGE_KEY);
  });

  it('keeps sleep cap visible when cat loafs without vptr crown and omits it when vptr crown is active', () => {
    const drawWithState = (badge: 'none' | 'vptr') => {
      const fills: string[] = [];
      const ctx = {
        canvas: { width: 72, height: 57 },
        imageSmoothingEnabled: true,
        fillStyle: '',
        clearRect: vi.fn(),
        fillRect: vi.fn(() => {
          fills.push(String(ctx.fillStyle));
        }),
      } as unknown as CanvasRenderingContext2D;
      const palette = readPetPalette(document, 'cat');
      renderPetFrame(ctx, 'cat', palette, {
        pose: 'loaf',
        tick: 0,
        dir: 1,
        sleepCap: true,
        sleeping: true,
        badge,
      });
      return { fills, palette };
    };

    const withCap = drawWithState('none');
    expect(withCap.fills).toContain(withCap.palette.c);
    expect(withCap.fills).toContain(withCap.palette.w);

    const withVptr = drawWithState('vptr');
    expect(withVptr.fills).not.toContain(withVptr.palette.c);
    expect(withVptr.fills).not.toContain(withVptr.palette.w);
    expect(withVptr.fills).toContain(withVptr.palette.g);
  });

  it('renders rich 9-pose pixel animations (joy, bonk, dash, stretch, peek) with themed FX tokens across all pets', () => {
    const drawPose = (kind: 'crab' | 'cat' | 'dragon' | 'whale', pose: 'joy' | 'bonk' | 'dash' | 'stretch' | 'peek' | 'action') => {
      const fills: string[] = [];
      const ctx = {
        canvas: { width: 72, height: 57 },
        imageSmoothingEnabled: true,
        fillStyle: '',
        clearRect: vi.fn(),
        fillRect: vi.fn(() => { fills.push(String(ctx.fillStyle)); }),
      } as unknown as CanvasRenderingContext2D;
      const palette = readPetPalette(document, kind);
      renderPetFrame(ctx, kind, palette, { pose, tick: 1, dir: 1 });
      return { fills, palette };
    };

    for (const kind of ['crab', 'cat', 'dragon', 'whale'] as const) {
      const joy = drawPose(kind, 'joy');
      expect(joy.fills).toContain(joy.palette.b);
      expect(joy.fills).toContain(joy.palette.k);

      const bonk = drawPose(kind, 'bonk');
      expect(bonk.fills).toContain(bonk.palette.S);

      const dash = drawPose(kind, 'dash');
      expect(dash.fills).toContain(dash.palette.d);

      const peek = drawPose(kind, 'peek');
      expect(peek.fills).toContain(peek.palette.k);

      const stretch = drawPose(kind, 'stretch');
      expect(stretch.fills.length).toBeGreaterThan(20);
    }

    const crabAction = drawPose('crab', 'action');
    expect(crabAction.fills).toContain(crabAction.palette.B);
  });

  it('triggers peek on hover with zero rAF and upgrades rapid multi-tap petting to joy pose + C++ quip bubble', () => {
    act(() => applyTweaks(DEFAULT_TWEAKS));
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    render('home');
    const pet = container.querySelector<HTMLElement>(entitySelector)!;
    const bubble = pet.querySelector<HTMLElement>('.pet-bubble')!;

    expect(raf).not.toHaveBeenCalled();

    const enter = new MouseEvent('pointerenter', { bubbles: false, clientX: 500, clientY: 540 });
    Object.defineProperty(enter, 'pointerType', { value: 'mouse' });
    act(() => pet.dispatchEvent(enter));
    expect(pet.dataset.petPose).toBe('peek');
    expect(raf).not.toHaveBeenCalled();

    act(() => pet.dispatchEvent(new MouseEvent('pointerleave', { bubbles: false })));
    expect(pet.dataset.petPose).toBe('idle');
    expect(raf).not.toHaveBeenCalled();

    // First tap -> species action; second rapid tap -> joy + pet mood bubble
    pointer(pet, 'pointerdown', 540, 545);
    pointer(pet, 'pointerup', 540, 545);
    expect(pet.dataset.petPose).toBe('action');

    pointer(pet, 'pointerdown', 540, 545);
    pointer(pet, 'pointerup', 540, 545);
    expect(pet.dataset.petPose).toBe('joy');
    expect(bubble.hidden).toBe(false);
    expect(bubble.dataset.mood).toBe('pet');
    expect(bubble.textContent?.length).toBeGreaterThan(0);

    // Mistake reaction switches to bonk pose
    act(() => emitPetReaction({ mood: 'mistake', text: PET_MISTAKE_TEXT, durationMs: 1200 }));
    expect(pet.dataset.petPose).toBe('bonk');
  });
});
