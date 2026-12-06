import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { measureLedge, TWEAKS_DRAWER, TWEAKS_TRIGGER } from '../../pets/physics';
import {
  PET_CANVAS_FOOT, PET_CANVAS_HEIGHT, PET_CANVAS_WIDTH, readPetPalette, renderPetFrame,
  type ActivePetKind, type SpritePose,
} from '../../pets/sprites';
import {
  BOOT_CODE_LINES, BOOT_SPLASH_SLOTS, HERO_READY_EVENT,
  formatBootReadyStatus, getBootStepDelayMs, sampleBootGlide, stepBootScan,
  type BootGlideFrame, type BootGlideStart, type BootScan, type BootScanPhase,
} from '../../utils/bootSplash';
import { prefersReducedMotion, subscribeToMotionPreference } from '../../utils/motion';
import { playSound } from '../../utils/sound';

const READINESS_TIMEOUT_MS = 2400;
const TAKEOFF_MS = 135;
const CURTAIN_DELAY_MS = 95;
const GLIDE_MS = 960;
const TOTAL_EXIT_MS = TAKEOFF_MS + GLIDE_MS;
const RETURN_BADGE_MS = 1050;
const SPRITE_TICK_MS = 145;
// Vertical distance from 72x57 canvas center (28.5) to sprite visual body center (36).
const PET_BODY_OFFSET_Y = PET_CANVAS_FOOT - 15 - PET_CANVAS_HEIGHT / 2;

const ACTIVE_LINE_IDX: Record<BootScanPhase, number> = {
  'intro-1': 0,
  'intro-2': 1,
  scanning: 2,
  docking: 3,
  returning: 4,
  exiting: 4,
};

interface BootSplashProps {
  isHome: boolean;
  openingPet: ActivePetKind;
  onExiting: () => void;
  onLanded: (pet: ActivePetKind) => void;
  onComplete: () => void;
}

interface DockTarget {
  x: number;
  y: number;
  element: Element;
  isTrigger: boolean;
}

function measureDock(doc: Document, win: Window): DockTarget | null {
  for (const [selector, id, narrow, priority] of [
    ['.tweaks-drawer', TWEAKS_DRAWER, false, 30],
    ['.tweaks-trigger', TWEAKS_TRIGGER, true, 20],
  ] as const) {
    const element = doc.querySelector(selector);
    if (!element) continue;
    const ledge = measureLedge(
      { id, kind: 'fixed', left: 0, right: 0, top: 0, height: 0, priority, narrow, element },
      win,
      0,
    );
    if (ledge) {
      return {
        element,
        isTrigger: id === TWEAKS_TRIGGER,
        x: Math.round((ledge.left + ledge.right) / 2),
        y: Math.round(ledge.top) - PET_CANVAS_FOOT + PET_CANVAS_HEIGHT / 2,
      };
    }
  }
  return null;
}

function drawSprite(
  canvas: HTMLCanvasElement,
  kind: ActivePetKind,
  palette: ReturnType<typeof readPetPalette>,
  state: SpritePose,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  renderPetFrame(ctx, kind, palette, state);
}

export function BootSplash({ isHome, openingPet, onExiting, onLanded, onComplete }: BootSplashProps) {
  const [scan, setScan] = useState<BootScan>({ phase: 'intro-1', currentIdx: 0, hops: 0 });
  const [settled, setSettled] = useState(false);
  const [curtainFading, setCurtainFading] = useState(false);
  const [spriteTick, setSpriteTick] = useState(0);
  const [readiness, setReadiness] = useState({ fonts: false, page: false });
  const [timedOut, setTimedOut] = useState(false);
  const [landing, setLanding] = useState<DockTarget | null>(null);
  const pageReady = useRef(false);
  const deadlineReached = useRef(false);
  const curtain = useRef<HTMLDivElement>(null);
  const canvases = useRef<Array<HTMLCanvasElement | null>>([]);
  const slotSpriteKeys = useRef<string[]>([]);
  const flyingPet = useRef<HTMLCanvasElement>(null);
  const trail = useRef<SVGPolylineElement>(null);
  const targetIdx = Math.max(0, BOOT_SPLASH_SLOTS.findIndex(({ kind }) => kind === openingPet));
  const exiting = scan.phase === 'exiting';

  useLayoutEffect(() => {
    const token = curtain.current?.querySelector('.boot-splash-token');
    // Commit the scattered style before enabling the alignment transition on the next frame.
    if (token) window.getComputedStyle(token).opacity;
    const frame = window.requestAnimationFrame(() => setSettled(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (exiting) return;
    const timer = window.setInterval(() => {
      setSpriteTick((current) => current + 1);
    }, SPRITE_TICK_MS);
    return () => window.clearInterval(timer);
  }, [exiting]);

  useLayoutEffect(() => {
    const locked = scan.phase === 'docking' || scan.phase === 'returning' || exiting;
    BOOT_SPLASH_SLOTS.forEach(({ kind }, index) => {
      const canvas = canvases.current[index];
      if (!canvas) return;
      const isPointed = scan.currentIdx === index;
      const isFarewell = exiting && index !== targetIdx;
      const pose: SpritePose['pose'] = isFarewell
        ? 'idle'
        : !isPointed
          ? 'idle'
          : locked
            ? 'action'
            : scan.phase === 'scanning'
              ? 'walk'
              : 'idle';
      const frameTick = isFarewell ? 0 : spriteTick + index;
      const blink = isFarewell || (pose === 'idle' && (spriteTick + index * 5) % 16 === 0);
      const breath = !isFarewell && pose === 'idle' && (spriteTick + index) % 6 >= 3;
      const key = `${kind}:${pose}:${frameTick}:${blink ? 1 : 0}:${breath ? 1 : 0}`;
      if (slotSpriteKeys.current[index] === key) return;
      slotSpriteKeys.current[index] = key;
      drawSprite(canvas, kind, readPetPalette(canvas.ownerDocument, kind), {
        pose,
        tick: frameTick,
        dir: 1,
        blink,
        breath,
        noShadow: true,
      });
    });
  }, [scan.phase, scan.currentIdx, spriteTick, exiting]);

  useEffect(() => {
    if (exiting) return;
    const fonts = document.fonts;
    let fontsReady = !fonts || fonts.status === 'loaded';
    let disposed = false;
    const check = () => {
      const fontStatus = fontsReady;
      const page = fontStatus && !document.querySelector('[data-route-loading]') &&
        (!isHome || document.documentElement.dataset.heroReady === '1');
      pageReady.current = page;
      setReadiness((previous) => previous.fonts === fontStatus && previous.page === page
        ? previous : { fonts: fontStatus, page });
    };
    const waitForFonts = () => {
      if (!fonts) return;
      if (fonts.status === 'loaded') {
        fontsReady = true;
        check();
        return;
      }
      const ready = fonts.ready;
      fontsReady = false;
      check();
      void ready.then(() => {
        if (disposed || fonts.ready !== ready) return;
        fontsReady = true;
        check();
      });
    };
    const routeStage = document.querySelector('.route-stage-viewport');
    const observer = routeStage ? new MutationObserver(check) : null;
    observer?.observe(routeStage!, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-route-loading'],
    });
    window.addEventListener(HERO_READY_EVENT, check);
    fonts?.addEventListener('loading', waitForFonts);
    if (fonts) waitForFonts();
    else check();
    return () => {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener(HERO_READY_EVENT, check);
      fonts?.removeEventListener('loading', waitForFonts);
    };
  }, [isHome, exiting]);

  useEffect(() => {
    const deadline = window.setTimeout(() => {
      deadlineReached.current = true;
      setTimedOut(true);
    }, READINESS_TIMEOUT_MS);
    const onMotionChange = () => {
      if (prefersReducedMotion()) onComplete();
    };
    const unsubscribe = subscribeToMotionPreference(onMotionChange);
    onMotionChange();
    return () => {
      window.clearTimeout(deadline);
      unsubscribe();
    };
  }, [onComplete]);

  useEffect(() => {
    if (scan.phase === 'scanning') {
      playSound('bootStep', { stepIndex: scan.currentIdx });
    }
  }, [scan.phase, scan.hops, scan.currentIdx]);

  useEffect(() => {
    if (scan.phase === 'exiting') return;
    const effectiveReady = readiness.page || timedOut;
    const delay = getBootStepDelayMs(scan, effectiveReady, targetIdx);
    const timer = window.setTimeout(() => {
      const domReady = pageReady.current && !document.querySelector('[data-route-loading]') &&
        (!isHome || document.documentElement.dataset.heroReady === '1');
      const ready = domReady || deadlineReached.current;
      setScan((current) => stepBootScan(current, ready, targetIdx));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [scan, targetIdx, isHome, readiness.page, timedOut]);

  useLayoutEffect(() => {
    if (!exiting) return;

    const source = canvases.current[targetIdx];
    const start = source?.getBoundingClientRect();
    const end = measureDock(document, window);
    const pet = flyingPet.current;
    const line = trail.current;
    if (!source || !start?.width || !end || !pet || !line) {
      setCurtainFading(true);
      onExiting();
      const timer = window.setTimeout(() => {
        onLanded(openingPet);
        onComplete();
      }, GLIDE_MS);
      return () => window.clearTimeout(timer);
    }

    const sx = start.left + start.width / 2;
    const sy = start.top + start.height / 2;
    const scale = start.width / PET_CANVAS_WIDTH;
    const palette = readPetPalette(pet.ownerDocument, openingPet);
    let lastFlightKey = '';
    const startedAt = window.performance.now();
    let frame = 0;
    let badgeTimer = 0;
    let flightTimeout = 0;
    let landed = false;
    let segFrom: BootGlideStart = { x: sx, y: sy, scale };
    let segTarget = end;
    let segStartMs = TAKEOFF_MS;
    let segDurationMs = GLIDE_MS;

    const beginCurtainFade = () => {
      setCurtainFading(true);
      onExiting();
    };
    const curtainTimer = window.setTimeout(beginCurtainFade, CURTAIN_DELAY_MS);

    const renderTakeoff = (elapsedMs: number) => {
      const p = Math.max(0, elapsedMs) / TAKEOFF_MS;
      let sxScale: number;
      let syScale: number;
      let dy: number;
      if (p < 0.55) {
        const sq = Math.sin((p / 0.55) * (Math.PI / 2));
        sxScale = scale * (1 + 0.08 * sq);
        syScale = scale * (1 - 0.08 * sq);
        dy = 2.5 * sq;
      } else {
        const sp = (p - 0.55) / 0.45;
        sxScale = scale * (1.08 - 0.13 * sp);
        syScale = scale * (0.92 + 0.14 * sp);
        dy = 2.5 * (1 - sp);
      }
      pet.style.transform =
        `translate3d(${sx - PET_CANVAS_WIDTH / 2}px, ${sy - PET_CANVAS_HEIGHT / 2 + dy}px, 0) scale(${sxScale}, ${syScale})`;
      if (lastFlightKey !== 'takeoff:action') {
        lastFlightKey = 'takeoff:action';
        drawSprite(pet, openingPet, palette, { pose: 'action', tick: 0, dir: 1, noShadow: true });
      }
      line.style.opacity = '0';
      line.setAttribute('points', '');
    };

    const renderGlide = ({ x, y, tilt, scaleX, scaleY, progress, direction, trail: points }: BootGlideFrame) => {
      pet.style.transform =
        `translate3d(${x - PET_CANVAS_WIDTH / 2}px, ${y - PET_CANVAS_HEIGHT / 2}px, 0) rotate(${tilt}deg) scale(${scaleX}, ${scaleY})`;

      const pose: SpritePose['pose'] = progress > 0.82 ? 'action' : 'walk';
      const tick = Math.floor(progress * 7);
      const spriteKey = `${pose}:${tick}:${direction}`;
      if (spriteKey !== lastFlightKey) {
        lastFlightKey = spriteKey;
        drawSprite(pet, openingPet, palette, { pose, tick, dir: direction, noShadow: true });
      }

      line.setAttribute('points', points.map((point) => `${point.x},${point.y}`).join(' '));
      line.style.opacity = String(Math.min(0.75, Math.sin(Math.PI * progress) * 1.15) * (1 - progress * 0.65));
    };

    const finishFlight = (dock: DockTarget | null) => {
      if (landed) return;
      landed = true;
      window.clearTimeout(curtainTimer);
      window.cancelAnimationFrame(frame);
      window.clearTimeout(flightTimeout);
      beginCurtainFade();
      playSound('bootReturn');
      if (!dock) {
        onLanded(openingPet);
        onComplete();
        return;
      }
      renderGlide(sampleBootGlide(segFrom, dock, 1, PET_BODY_OFFSET_Y));
      setLanding(dock);
      onLanded(openingPet);
      badgeTimer = window.setTimeout(onComplete, RETURN_BADGE_MS);
    };
    const fly = (now: number) => {
      if (landed) return;
      const liveDock = measureDock(document, window);
      const elapsed = Math.max(0, now - startedAt);
      if (elapsed < TAKEOFF_MS) {
        if (liveDock) segTarget = liveDock;
        renderTakeoff(elapsed);
      } else {
        let fraction = (elapsed - segStartMs) / segDurationMs;
        if (liveDock && (Math.abs(liveDock.x - segTarget.x) > 0.5 || Math.abs(liveDock.y - segTarget.y) > 0.5)) {
          segFrom = sampleBootGlide(segFrom, segTarget, fraction, PET_BODY_OFFSET_Y);
          segTarget = liveDock;
          segStartMs = elapsed;
          segDurationMs = Math.max(260, TOTAL_EXIT_MS - elapsed);
          fraction = 0;
          scheduleFlightTimeout(elapsed);
        } else if (fraction >= 1) {
          finishFlight(liveDock);
          return;
        }
        renderGlide(sampleBootGlide(segFrom, segTarget, fraction, PET_BODY_OFFSET_Y));
      }
      frame = window.requestAnimationFrame(fly);
    };
    const scheduleFlightTimeout = (elapsed: number) => {
      window.clearTimeout(flightTimeout);
      flightTimeout = window.setTimeout(() => {
        window.cancelAnimationFrame(frame);
        fly(window.performance.now());
      }, segStartMs + segDurationMs - elapsed + 32);
    };

    renderTakeoff(0);
    source.style.visibility = 'hidden';
    pet.style.visibility = 'visible';
    frame = window.requestAnimationFrame(fly);
    scheduleFlightTimeout(0);
    return () => {
      window.clearTimeout(curtainTimer);
      window.cancelAnimationFrame(frame);
      window.clearTimeout(flightTimeout);
      window.clearTimeout(badgeTimer);
      source.style.removeProperty('visibility');
      pet.style.removeProperty('visibility');
    };
  }, [exiting, targetIdx, openingPet, onExiting, onLanded, onComplete]);

  useLayoutEffect(() => {
    if (!landing?.isTrigger) return;
    landing.element.classList.add('is-boot-landed');
    return () => landing.element.classList.remove('is-boot-landed');
  }, [landing]);

  const activeLineIdx = ACTIVE_LINE_IDX[scan.phase];
  const locked = scan.phase === 'docking' || scan.phase === 'returning' || exiting;
  const isReturning = scan.phase === 'returning' || exiting;
  const status = isReturning ? formatBootReadyStatus(openingPet)
    : (readiness.page || timedOut || locked) ? 'SEEKING PET...' : 'WHILE (!READY)';
  const badgeX = landing ? Math.min(window.innerWidth - 48, Math.max(48, landing.x)) : 0;

  return (
    <div className="boot-splash-layer" aria-hidden="true">
      <div
        className={`boot-splash-curtain${curtainFading ? ' is-exiting' : ''}`}
        ref={curtain}
        aria-hidden="true"
      >
        <div className="boot-splash-card">
          <div className="boot-splash-header">
            <span className="boot-splash-title">
              <span className="boot-splash-dots" aria-hidden="true"><i /><i /><i /></span>
              <span>boot.cpp<span className="boot-splash-title-detail"> · C++复习系统</span></span>
            </span>
            <span className="boot-splash-pointer">p = {BOOT_SPLASH_SLOTS[scan.currentIdx].addr}</span>
          </div>

          <div className={`boot-splash-code${settled ? ' is-settled' : ''}`}>
            <div
              className={`boot-splash-exec-bar${isReturning ? ' is-return' : ''}`}
              style={{ transform: `translateY(${activeLineIdx * 100}%)` }}
              aria-hidden="true"
            />
            {BOOT_CODE_LINES.map(({ number, tokens }, lineIdx) => {
              const isLineCurrent = lineIdx === activeLineIdx;
              const lineClass = lineIdx === 4 && isReturning
                ? ' is-return'
                : isLineCurrent
                  ? ' is-current'
                  : lineIdx < activeLineIdx
                    ? ' is-done'
                    : '';
              const condReady = readiness.page || timedOut;
              return (
                <div className={`boot-splash-line${lineClass}`} key={number}>
                  <span className="boot-splash-line-number">{number}</span>
                  <span className="boot-splash-code-row">
                    <code>
                      {tokens.map(([token, x, y, rotation, delay, isKeyword], index) => {
                        let innerClass = 'boot-splash-token-inner';
                        let innerKey = 'tok';
                        if (lineIdx === 0 && index === 1 && scan.phase === 'intro-1' && settled) {
                          innerClass += ' is-tok-pop';
                        } else if (lineIdx === 1 && index === 3 && scan.phase === 'intro-2') {
                          innerClass += ' is-tok-bind';
                        } else if (lineIdx === 2 && index === 1 && condReady) {
                          innerClass += ' is-cond-ready';
                        } else if (lineIdx === 2 && index === 2 && scan.phase === 'scanning' && scan.hops > 0) {
                          innerClass += ' is-hop-kick';
                          innerKey = `hop-${scan.hops}`;
                        } else if (lineIdx === 3 && scan.phase === 'docking') {
                          innerClass += index === 0 ? ' is-dock-left' : ' is-dock-right';
                        } else if (lineIdx === 4 && isReturning) {
                          innerClass += ' is-return-pop';
                        }
                        return (
                          <Fragment key={token}>
                            {index > 0 ? ' ' : null}
                            <span
                              className={`boot-splash-token${isKeyword ? ' is-keyword' : ''}`}
                              style={{
                                '--sx': `${x}px`,
                                '--sy': `${y}px`,
                                '--sr': `${rotation}deg`,
                                '--sd': `${delay}ms`,
                              } as CSSProperties}
                            >
                              <span key={innerKey} className={innerClass}>{token}</span>
                            </span>
                          </Fragment>
                        );
                      })}
                      {isLineCurrent && <span className="boot-splash-caret" aria-hidden="true" />}
                    </code>
                    {lineIdx === 2 && scan.phase === 'scanning' && (
                      <span className={`boot-splash-inline-note${condReady ? ' is-ready' : ''}`} aria-hidden="true">
                        {condReady ? '// ready → seek' : `// ${BOOT_SPLASH_SLOTS[scan.currentIdx].addr}`}
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="boot-splash-slots">
            {BOOT_SPLASH_SLOTS.map(({ kind, addr, label }, index) => {
              const isPointed = scan.currentIdx === index;
              const isFarewell = exiting && index !== targetIdx;
              const isScanned = locked || scan.phase === 'scanning' && index <= scan.hops;
              const slotLabel = isPointed && locked ? '✓ 选中出队' : isScanned ? `✓ ${label}` : label;
              return (
                <div
                  className={`boot-splash-slot${isScanned ? ' is-scanned' : ''}${isPointed ? ' is-pointed' : ''}${isFarewell ? ' is-farewell' : ''}`}
                  key={kind}
                >
                  <span className="boot-splash-slot-pointer">*p</span>
                  <canvas
                    ref={(node) => { canvases.current[index] = node; }}
                    width={PET_CANVAS_WIDTH}
                    height={PET_CANVAS_HEIGHT}
                  />
                  <span className="boot-splash-slot-address">{addr}</span>
                  <span className="boot-splash-slot-label">{slotLabel}</span>
                </div>
              );
            })}
          </div>

          <div className="boot-splash-footer">
            <div className="boot-splash-checks">
              <span className={readiness.fonts ? 'is-ready' : ''}>✓ 字体</span>
              <span className={readiness.page ? 'is-ready' : ''}>✓ 页面就绪</span>
            </div>
            <span className={`boot-splash-status${isReturning ? ' is-done' : ''}`}>{status}</span>
          </div>
        </div>
      </div>
      {!landing && (
        <>
          <svg className="boot-splash-trail"><polyline ref={trail} /></svg>
          <canvas ref={flyingPet} className="boot-splash-flight" width={PET_CANVAS_WIDTH} height={PET_CANVAS_HEIGHT} />
        </>
      )}
      {landing && (
        <div className="boot-splash-return" style={{ transform: `translate(${badgeX}px, ${landing.y - 24}px)` }}>
          <code>return 0;</code>
        </div>
      )}
    </div>
  );
}
