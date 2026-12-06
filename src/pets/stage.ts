import { prefersReducedMotion, subscribeToMotionPreference } from '../utils/motion';
import {
  getPetPatQuip, isLateNightHour, NIGHT_GREET_STORAGE_KEY, PET_NIGHT_TEXT, PET_REACTION_EVENT,
  type PetReactionDetail, type PetReactionMood,
} from '../utils/petCompanion';
import { playSound } from '../utils/sound';
import { TWEAKS_OPEN_EVENT, type PetBadgeId } from '../utils/tweaks';
import {
  canPatrol, clamp, clampToLedge, findSweptLandingLedge, getVisibleRect, measureLedge,
  PET_BODY_HEIGHT, resolveTweaksToggleTransition, scanVisibleLedges, stepPatrol,
  TWEAKS_DRAWER, TWEAKS_TRIGGER, viewportLedge,
  type Bounds, type Landing, type PetPoint, type ScannedLedge,
} from './physics';
import { readPetPalette, renderPetFrame, type ActivePetKind, type SpritePose } from './sprites';

interface Drag {
  id: number;
  start: PetPoint;
  offset: PetPoint;
  lastX: number;
  lastTime: number;
  moved: boolean;
}

type Flight =
  | { type: 'fall'; vx: number; vy: number }
  | { type: 'drop'; target: Landing<ScannedLedge>; from: PetPoint; vy: number }
  | { type: 'lift'; target: Landing<ScannedLedge>; from: PetPoint; start: number; duration: number; arc: number };

const HOP_DURATION = 270;
const DROP_SNAP_DISTANCE = 20;
const DROP_SNAP_DURATION = 110;
const ACTION_DURATION = 1100;
const JOY_DURATION = 1350;
const STRETCH_DURATION = 1050;
const DASH_DURATION = 420;
const SHAKE_DURATION = 460;
const CLICK_COMBO_WINDOW = 1600;
const SLEEP_DELAY = 4500;
const LOAF_DELAY = 7400;
const STRETCH_INTERVAL = 11_500;
const POSE_MS = 120;
const FRAME_MS = 1000 / 60;

export interface PetStageOptions {
  bubbleEl?: HTMLSpanElement | null;
  initialBadge?: PetBadgeId;
}

export function createPetStage(
  entity: HTMLButtonElement,
  canvas: HTMLCanvasElement,
  kind: ActivePetKind,
  options?: PetStageOptions,
) {
  const doc = entity.ownerDocument;
  const win = doc.defaultView!;
  const ctx = canvas.getContext('2d');
  const bubbleEl = options?.bubbleEl ?? null;
  const point = { x: 0, y: 0 };
  let palette = readPetPalette(doc, kind);
  let badge: PetBadgeId = options?.initialBadge ?? 'none';
  let lateNight = isLateNightHour();
  let reduced = prefersReducedMotion();
  let ledges: ScannedLedge[] = [];
  let topbar: Bounds | null = null;
  let drawer: ScannedLedge | undefined;
  const occluders: Bounds[] = [];
  let scrollAtScan = 0;
  let host: ScannedLedge | null = null;
  let flight: Flight | null = null;
  let drag: Drag | null = null;
  let bearing: -1 | 1 = 1;
  let tilt = 0;
  let dragSpeed = 0;
  let actionStart = -Infinity;
  let joyStart = -Infinity;
  let stretchStart = -Infinity;
  let dashUntil = 0;
  let shakeStart = -Infinity;
  let restStart = win.performance.now();
  let nextStretchAt = restStart + STRETCH_INTERVAL;
  let patrolStart = Infinity;
  let patrolUntil = 0;
  let hovered = false;
  let clickStreak = 0;
  let lastClickAt = -Infinity;
  let lastScrollY = win.scrollY;
  let frame: number | null = null;
  let timer: number | null = null;
  let bubbleTimer: number | null = null;
  let nightTimer: number | null = null;
  let lastFrame = 0;
  let spriteKey = '';
  let awaitingRoute = false;
  const routeView = doc.querySelector('.route-stage-viewport');

  const hostResize = typeof ResizeObserver === 'function' ? new ResizeObserver(() => followHost()) : null;
  if (routeView) hostResize?.observe(routeView);
  const routeObserver = routeView ? new MutationObserver(() => {
    if (awaitingRoute && !routeView.querySelector('[data-route-loading]')) refreshRoute();
    else if (host?.kind === 'doc' && !host.element?.isConnected) followHost();
  }) : null;
  routeObserver?.observe(routeView!, { childList: true, subtree: true });

  function scan() {
    topbar = getVisibleRect(doc.querySelector('.topbar'), win);
    ledges = scanVisibleLedges(doc, win, topbar?.bottom ?? 0);
    scrollAtScan = win.scrollY;
    drawer = ledges.find(({ id }) => id === TWEAKS_DRAWER);
    occluders.length = 0;
    if (topbar) occluders.push(topbar);
    if (drawer) occluders.push({ ...drawer, bottom: drawer.top + drawer.height });
  }

  function getFloor(): Landing<ScannedLedge> {
    const floor = viewportLedge(win);
    return { ledge: floor, x: clampToLedge(point.x, floor) };
  }

  function setHost(next: ScannedLedge | null) {
    if (host?.element && host.element !== next?.element) hostResize?.unobserve(host.element);
    if (next?.element && next.element !== host?.element) hostResize?.observe(next.element);
    host = next;
  }

  function land({ ledge, x }: Landing<ScannedLedge>, now: number) {
    point.x = x;
    point.y = ledge.top;
    flight = null;
    tilt = 0;
    setHost(ledge);
    restStart = now;
    nextStretchAt = now + STRETCH_INTERVAL;
    patrolStart = canPatrol(ledge) ? now + 5500 : Infinity;
    patrolUntil = 0;
    dashUntil = 0;
  }

  function landAtDock(now: number) {
    const ledge = drawer ?? ledges.find(({ id }) => id === TWEAKS_TRIGGER);
    land(ledge ? { ledge, x: (ledge.left + ledge.right) / 2 } : getFloor(), now);
  }

  function findLanding(from: PetPoint, to: PetPoint) {
    const offset = win.scrollY - scrollAtScan;
    let candidates = offset ? ledges.map((ledge) => ledge.kind === 'doc'
      ? { ...ledge, top: ledge.top - offset }
      : ledge) : ledges;
    let hit = findSweptLandingLedge(from, to, candidates, occluders);
    if (hit?.ledge.kind !== 'doc') return hit;
    if (candidates === ledges) candidates = ledges.slice();
    const checked = new Set<string>();
    // A cached line can move or disappear behind a nested scroller or an accordion.
    // Verify only the document line the pet is actually about to land on.
    while (hit?.ledge.kind === 'doc' && !checked.has(hit.ledge.id)) {
      const { ledge } = hit;
      checked.add(ledge.id);
      const index = candidates.indexOf(ledge);
      const measured = measureLedge(ledge, win, topbar?.bottom ?? 0);
      if (measured) candidates[index] = measured;
      else candidates.splice(index, 1);
      hit = findSweptLandingLedge(from, to, candidates, occluders);
    }
    return hit;
  }

  function settleFlight(now: number) {
    if (!flight) return;
    if (flight.type !== 'fall') {
      const { target } = flight;
      const cached = ledges.find(({ id }) => id === target.ledge.id);
      const ledge = cached?.kind === 'doc' ? measureLedge(cached, win, topbar?.bottom ?? 0) : cached;
      if (ledge) {
        const x = ledge.kind === 'doc' ? target.x + ledge.left - target.ledge.left : target.x;
        land({ ledge, x: clampToLedge(x, ledge) }, now);
        return;
      }
      if (!reduced && target.ledge.kind === 'doc') {
        scan();
        beginFall(now);
        return;
      }
    }
    land(findLanding(point, { x: point.x, y: win.innerHeight }) ?? getFloor(), now);
  }

  function beginFall(now: number, vx = 0) {
    setHost(null);
    actionStart = -Infinity;
    joyStart = -Infinity;
    stretchStart = -Infinity;
    dashUntil = 0;
    flight = { type: 'fall', vx, vy: 0.6 };
    if (reduced) settleFlight(now);
  }

  function updateHost(rescanOnDetach: boolean, now: number) {
    if (!host) return;
    const updated = measureLedge(host, win, topbar?.bottom ?? 0);
    if (!updated) {
      // Normal scrolling only remeasures the current host. When that host is lost,
      // capture the newly visible landing lines once as the falling phase starts.
      if (rescanOnDetach) scan();
      beginFall(now);
      return 'detached';
    }
    const x = host.narrow ? (updated.left + updated.right) / 2 : clampToLedge(point.x + updated.left - host.left, updated);
    if (x === point.x && updated.top === point.y && updated.right === host.right && updated.left === host.left) return;
    point.x = x;
    point.y = updated.top;
    setHost(updated);
    return 'moved';
  }

  function followHost(rescanOnDetach = true) {
    const now = win.performance.now();
    const change = updateHost(rescanOnDetach, now);
    if (change === 'detached') wake();
    else if (change === 'moved') render(now);
  }

  function refreshRoute() {
    awaitingRoute = Boolean(routeView?.querySelector('[data-route-loading]'));
    scan();
    followHost(false);
  }

  function onResize() {
    const now = win.performance.now();
    scan();
    const change = updateHost(false, now);
    const shouldWake = flight !== null || change === 'detached';
    if (flight) {
      point.x = clampToLedge(point.x, viewportLedge(win));
      if (point.y > win.innerHeight) settleFlight(now);
    }
    if (shouldWake) wake();
    else if (change === 'moved') render(now);
  }

  function onScroll() {
    const nextScrollY = win.scrollY;
    const deltaY = nextScrollY - lastScrollY;
    lastScrollY = nextScrollY;
    if (host?.kind === 'doc') {
      if (!reduced && !drag && !flight && Math.abs(deltaY) >= 44 && !actionActive(win.performance.now()) && !joyActive(win.performance.now())) {
        const now = win.performance.now();
        dashUntil = now + DASH_DURATION;
        restStart = now;
        bearing = deltaY > 0 ? 1 : -1;
        followHost();
        wake();
        return;
      }
      followHost();
    }
  }

  function onDrawerChange(event: Event) {
    const { open } = (event as CustomEvent<{ open: boolean }>).detail;
    scan();
    if (drag?.moved) return;
    const hostId = flight && flight.type !== 'fall' ? flight.target.ledge.id : host?.id ?? null;
    const transition = resolveTweaksToggleTransition(open, point, hostId, ledges);
    if (!transition) {
      followHost(false);
      return;
    }
    const now = win.performance.now();
    const { type, target } = transition;
    setHost(null);
    actionStart = -Infinity;
    if (reduced) land(target, now);
    else if (type === 'hop') flight = { type: 'lift', target, from: { ...point }, start: now, duration: HOP_DURATION, arc: 48 };
    else flight = { type, target, from: { ...point }, vy: 0.6 };
    wake();
  }

  function stepFlight(now: number, dt: number) {
    if (!flight) return;
    if (flight.type === 'lift') {
      const { target, from, start, duration, arc } = flight;
      const progress = clamp((now - start) / duration, 0, 1);
      const upward = 1 - (1 - progress) ** 2;
      point.x = from.x + (target.x - from.x) * upward;
      point.y = from.y + (target.ledge.top - from.y) * upward - arc * progress * (1 - progress);
      if (progress === 1) settleFlight(now);
      return;
    }

    flight.vy = Math.min(14, flight.vy + 0.5 * dt);
    const nextY = point.y + flight.vy * dt;
    if (flight.type === 'drop') {
      const { target, from } = flight;
      if (nextY >= target.ledge.top) {
        settleFlight(now);
        return;
      }
      const progress = (nextY - from.y) / Math.max(1, target.ledge.top - from.y);
      point.y = nextY;
      point.x = from.x + (target.x - from.x) * progress;
      return;
    }

    const next = { x: clampToLedge(point.x + flight.vx * dt, viewportLedge(win)), y: nextY };
    const hit = findLanding(point, next);
    if (hit) land(hit, now);
    else if (next.y >= win.innerHeight) land(getFloor(), now);
    else {
      Object.assign(point, next);
      flight.vx *= 0.91 ** dt;
    }
  }

  function updateBubbleAlign() {
    if (point.x > win.innerWidth - 150) entity.dataset.bubbleAlign = 'right';
    else if (point.x < 150) entity.dataset.bubbleAlign = 'left';
    else entity.dataset.bubbleAlign = 'center';
  }

  function clearBubble() {
    if (bubbleTimer !== null) {
      win.clearTimeout(bubbleTimer);
      bubbleTimer = null;
    }
    if (bubbleEl) {
      bubbleEl.classList.remove('is-visible');
      bubbleEl.hidden = true;
    }
  }

  function showBubble(text: string, mood: PetReactionMood, durationMs = 1700) {
    if (!bubbleEl) return;
    if (bubbleTimer !== null) {
      win.clearTimeout(bubbleTimer);
      bubbleTimer = null;
    }
    updateBubbleAlign();
    bubbleEl.dataset.mood = mood;
    bubbleEl.textContent = text;
    bubbleEl.hidden = false;
    bubbleEl.classList.remove('is-visible');
    if (!reduced) void bubbleEl.offsetWidth;
    bubbleEl.classList.add('is-visible');
    bubbleTimer = win.setTimeout(() => {
      bubbleTimer = null;
      bubbleEl.classList.remove('is-visible');
      bubbleEl.hidden = true;
    }, durationMs);
  }

  function actionActive(now: number) {
    return now - actionStart < ACTION_DURATION;
  }

  function joyActive(now: number) {
    return now - joyStart < JOY_DURATION;
  }

  function stretchActive(now: number) {
    return now - stretchStart < STRETCH_DURATION;
  }

  function dashActive(now: number) {
    return now < dashUntil;
  }

  function shakeActive(now: number) {
    return now - shakeStart < SHAKE_DURATION;
  }

  function render(now: number) {
    const joyful = !drag && joyActive(now);
    const acting = !drag && !joyful && actionActive(now);
    const shaking = !drag && !joyful && !acting && shakeActive(now);
    const dashing = !reduced && !drag && !joyful && !acting && !shaking && Boolean(host) && dashActive(now);
    const walking = !reduced && !drag && !joyful && !acting && !shaking && !dashing && host && canPatrol(host) && now < patrolUntil;
    const stretching = !reduced && !drag && !joyful && !acting && !shaking && !dashing && !walking && Boolean(host) && stretchActive(now);
    const loafing = kind === 'cat' && host && !joyful && !acting && !shaking && !dashing && !walking && !stretching && now - restStart >= LOAF_DELAY;
    const sleeping = lateNight && Boolean(host) && !drag && !joyful && !acting && !shaking && !dashing && !walking && !stretching && now - restStart >= SLEEP_DELAY;
    const peeking = !drag && !joyful && !acting && !shaking && !dashing && !walking && !stretching && !sleeping && !loafing && hovered;
    const sleepCap = lateNight && badge !== 'vptr';
    let pose: SpritePose['pose'] = 'idle';
    if (drag?.moved) pose = 'drag';
    else if (joyful) pose = 'joy';
    else if (acting) pose = 'action';
    else if (shaking) pose = 'bonk';
    else if (dashing) pose = 'dash';
    else if (walking) pose = 'walk';
    else if (stretching) pose = 'stretch';
    else if (loafing) pose = 'loaf';
    else if (peeking) pose = 'peek';

    const hop = joyful && host && !reduced
      ? 9 * Math.abs(Math.sin((now - joyStart) * Math.PI / 320))
      : acting && host && !reduced
        ? 4.5 * Math.abs(Math.sin((now - actionStart) * Math.PI / 350))
        : 0;
    const joyTilt = joyful && !reduced ? Math.sin(((now - joyStart) / JOY_DURATION) * Math.PI * 4) * 5.5 : 0;
    const dashTilt = dashing && !reduced ? bearing * 4.5 : 0;
    const shakeTilt = shaking && !reduced ? Math.sin(((now - shakeStart) / SHAKE_DURATION) * Math.PI * 4) * 7.5 : 0;
    const displayTilt = drag?.moved ? tilt : joyful ? joyTilt : shaking ? shakeTilt : dashTilt;
    entity.style.transform = `translate3d(${Math.round(point.x)}px, ${Math.round(point.y - hop)}px, 0) rotate(${displayTilt.toFixed(2).replace(/\.?0+$/, '')}deg)`;
    entity.dataset.petPose = pose;
    if (bubbleEl && !bubbleEl.hidden) updateBubbleAlign();
    const animOrigin = joyful ? joyStart : acting ? actionStart : stretching ? stretchStart : now;
    const tick = reduced ? 0 : Math.floor((joyful || acting || stretching ? now - animOrigin : now) / POSE_MS);
    const noShadow = Boolean(drag?.moved || flight);
    const key = `${kind}:${pose}:${bearing}:${noShadow}:${badge}:${sleepCap}:${sleeping}:${pose === 'loaf' && !sleeping ? 0 : tick}`;
    if (ctx && spriteKey !== key) {
      spriteKey = key;
      renderPetFrame(ctx, kind, palette, {
        pose, tick, dir: bearing, noShadow,
        badge, sleepCap, sleeping,
        blink: !reduced && tick % 32 === 0,
        breath: !reduced && tick % 14 >= 7,
        earTwitch: !reduced && tick % 23 === 0,
      });
    }
  }

  function cancelSchedule() {
    if (frame !== null) win.cancelAnimationFrame(frame);
    if (timer !== null) win.clearTimeout(timer);
    frame = timer = null;
    lastFrame = 0;
  }

  function schedule(now: number) {
    if (doc.hidden || frame !== null || timer !== null) return;
    if (reduced) {
      if (joyActive(now)) timer = win.setTimeout(tick, joyStart + JOY_DURATION - now);
      else if (actionActive(now)) timer = win.setTimeout(tick, actionStart + ACTION_DURATION - now);
      else if (shakeActive(now)) timer = win.setTimeout(tick, shakeStart + SHAKE_DURATION - now);
      else if (lateNight && host && now - restStart < SLEEP_DELAY) timer = win.setTimeout(tick, restStart + SLEEP_DELAY - now);
      else if (kind === 'cat' && host && now - restStart < LOAF_DELAY) timer = win.setTimeout(tick, restStart + LOAF_DELAY - now);
      return;
    }
    if (flight || (!drag && (joyActive(now) || actionActive(now) || shakeActive(now) || stretchActive(now) || dashActive(now) || now < patrolUntil))) {
      frame = win.requestAnimationFrame(update);
    } else {
      lastFrame = 0;
      timer = win.setTimeout(tick, POSE_MS);
    }
  }

  function tick() {
    timer = null;
    update(win.performance.now());
  }

  function update(now: number) {
    frame = null;
    const dt = lastFrame ? clamp((now - lastFrame) / FRAME_MS, 0, 2.2) : 1;
    lastFrame = now;
    if (flight) stepFlight(now, dt);
    else if (!reduced && !drag && !joyActive(now) && !actionActive(now) && !shakeActive(now) && host) {
      if (canPatrol(host) && now >= patrolStart) {
        patrolUntil = now + 1350;
        patrolStart = now + 9800;
        restStart = now;
        nextStretchAt = now + STRETCH_INTERVAL;
      } else if (!lateNight && now >= nextStretchAt && now >= patrolUntil && (kind !== 'cat' || now - restStart < LOAF_DELAY)) {
        stretchStart = now;
        nextStretchAt = now + STRETCH_INTERVAL + 5000;
      }
      if (canPatrol(host) && now < patrolUntil) {
        const step = stepPatrol(point.x, bearing, 0.44 * dt, host);
        point.x = step.x;
        bearing = step.dir;
      }
    }
    render(now);
    schedule(now);
  }

  function wake() {
    cancelSchedule();
    const now = win.performance.now();
    render(now);
    schedule(now);
  }

  function onMotionChange() {
    const next = prefersReducedMotion();
    if (reduced === next) return;
    reduced = next;
    tilt = 0;
    if (reduced) settleFlight(win.performance.now());
    wake();
  }

  function startAction(fromClick = false) {
    if (drag) return;
    const now = win.performance.now();
    shakeStart = -Infinity;
    stretchStart = -Infinity;
    dashUntil = 0;
    restStart = now;
    nextStretchAt = now + STRETCH_INTERVAL;
    if (fromClick) {
      clickStreak = now - lastClickAt <= CLICK_COMBO_WINDOW ? clickStreak + 1 : 1;
      lastClickAt = now;
    }
    if (fromClick && clickStreak >= 2) {
      actionStart = -Infinity;
      joyStart = now;
      playSound('correct');
      showBubble(getPetPatQuip(kind, clickStreak), 'pet', 1950);
    } else {
      joyStart = -Infinity;
      actionStart = now;
      if (fromClick) playSound('check');
      if (fromClick && lateNight && (!bubbleEl || bubbleEl.hidden || bubbleEl.dataset.mood === 'night')) {
        showBubble(PET_NIGHT_TEXT, 'night', 2800);
      }
    }
    wake();
  }

  function onReaction(event: Event) {
    const detail = (event as CustomEvent<PetReactionDetail>).detail;
    if (!detail) return;
    const now = win.performance.now();
    if (detail.mood === 'cheer' || detail.mood === 'pet') {
      if (!drag) {
        shakeStart = -Infinity;
        stretchStart = -Infinity;
        dashUntil = 0;
        restStart = now;
        if (detail.mood === 'pet' || (detail.combo && detail.combo >= 2) || detail.text.includes('徽章')) {
          actionStart = -Infinity;
          joyStart = now;
        } else {
          joyStart = -Infinity;
          actionStart = now;
        }
        wake();
      }
      showBubble(detail.text, detail.mood, detail.durationMs ?? 1750);
    } else if (detail.mood === 'mistake') {
      if (!drag) {
        actionStart = -Infinity;
        joyStart = -Infinity;
        stretchStart = -Infinity;
        dashUntil = 0;
        shakeStart = restStart = now;
        wake();
      }
      showBubble(detail.text, 'mistake', detail.durationMs ?? 1550);
    } else if (detail.mood === 'night') {
      showBubble(detail.text, 'night', detail.durationMs ?? 2800);
    }
  }

  function onPointerEnter(event: PointerEvent) {
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    hovered = true;
    if (!drag && !flight) {
      bearing = event.clientX < point.x ? -1 : 1;
      render(win.performance.now());
    }
  }

  function onPointerLeave() {
    if (!hovered) return;
    hovered = false;
    render(win.performance.now());
  }

  function onPointerDown(event: PointerEvent) {
    if (drag || event.button !== 0 || event.isPrimary === false) return;
    scan();
    drag = {
      id: event.pointerId, start: { x: event.clientX, y: event.clientY },
      offset: { x: event.clientX - point.x, y: event.clientY - point.y },
      lastX: event.clientX, lastTime: event.timeStamp, moved: false,
    };
    dragSpeed = 0;
    try {
      entity.setPointerCapture?.(event.pointerId);
    } catch {
      // Window listeners keep tracking the active pointer if capture is unavailable.
    }
  }

  function findDropLanding(toY: number) {
    const from = { x: point.x, y: Math.max(PET_BODY_HEIGHT, point.y - DROP_SNAP_DISTANCE) };
    return findLanding(from, { x: point.x, y: toY });
  }

  function onPointerMove(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.start.x, event.clientY - drag.start.y) < 5) return;
      drag.moved = true;
      entity.classList.add('is-dragging');
      setHost(null);
      flight = null;
      actionStart = -Infinity;
    }
    const dx = event.clientX - drag.lastX;
    if (dx !== 0) {
      const speed = dx * FRAME_MS / Math.max(event.timeStamp - drag.lastTime, 8);
      dragSpeed = clamp(speed * 0.45, -11, 11);
      if (Math.abs(speed) > 1) bearing = speed < 0 ? -1 : 1;
      tilt = reduced ? 0 : clamp(speed * 0.85, -18, 18);
      drag.lastX = event.clientX;
      drag.lastTime = event.timeStamp;
    }
    point.x = clampToLedge(event.clientX - drag.offset.x, viewportLedge(win));
    point.y = clamp(event.clientY - drag.offset.y, PET_BODY_HEIGHT, win.innerHeight);
    wake();
  }

  function finishPointer(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return;
    if (event.type === 'pointerup') onPointerMove(event);
    const { moved, lastTime } = drag;
    drag = null;
    entity.classList.remove('is-dragging');
    tilt = 0;
    if (entity.hasPointerCapture?.(event.pointerId)) entity.releasePointerCapture(event.pointerId);
    if (moved) {
      scan();
      const now = win.performance.now();
      const target = event.type === 'pointerup' ? findDropLanding(point.y) : null;
      if (!target) beginFall(now, event.timeStamp - lastTime < 95 ? dragSpeed : 0);
      else if (reduced || target.ledge.top === point.y) land(target, now);
      else flight = { type: 'lift', target, from: { ...point }, start: now, duration: DROP_SNAP_DURATION, arc: 0 };
      wake();
    } else if (event.type === 'pointerup') startAction(true);
  }

  function onClick(event: MouseEvent) {
    if (event.detail === 0) startAction(true);
  }

  const unsubscribeMotion = subscribeToMotionPreference(onMotionChange);
  const themeObserver = new MutationObserver(() => {
    palette = readPetPalette(doc, kind);
    spriteKey = '';
    onMotionChange();
    render(win.performance.now());
  });
  themeObserver.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent', 'data-motion'] });
  entity.addEventListener('pointerdown', onPointerDown);
  entity.addEventListener('pointerenter', onPointerEnter);
  entity.addEventListener('pointerleave', onPointerLeave);
  entity.addEventListener('lostpointercapture', finishPointer);
  entity.addEventListener('click', onClick);
  win.addEventListener('pointermove', onPointerMove, true);
  win.addEventListener('pointerup', finishPointer, true);
  win.addEventListener('pointercancel', finishPointer, true);
  win.addEventListener(TWEAKS_OPEN_EVENT, onDrawerChange);
  win.addEventListener(PET_REACTION_EVENT, onReaction);
  win.addEventListener('resize', onResize);
  win.visualViewport?.addEventListener('resize', onResize);
  win.addEventListener('scroll', onScroll, { capture: true, passive: true });
  doc.addEventListener('visibilitychange', wake);
  nightTimer = win.setInterval(() => {
    const nextLate = isLateNightHour();
    if (nextLate !== lateNight) {
      lateNight = nextLate;
      render(win.performance.now());
    }
  }, 60_000);

  refreshRoute();
  landAtDock(win.performance.now());
  wake();
  if (lateNight) {
    try {
      if (!win.sessionStorage?.getItem(NIGHT_GREET_STORAGE_KEY)) {
        win.sessionStorage?.setItem(NIGHT_GREET_STORAGE_KEY, '1');
        showBubble(PET_NIGHT_TEXT, 'night', 2800);
      }
    } catch {
      showBubble(PET_NIGHT_TEXT, 'night', 2800);
    }
  }

  return {
    refreshRoute,
    setKind(next: ActivePetKind) {
      if (kind === next) return;
      kind = next;
      palette = readPetPalette(doc, kind);
      restStart = win.performance.now();
      wake();
    },
    setBadge(next: PetBadgeId) {
      if (badge === next) return;
      badge = next;
      spriteKey = '';
      render(win.performance.now());
    },
    destroy() {
      cancelSchedule();
      clearBubble();
      if (nightTimer !== null) {
        win.clearInterval(nightTimer);
        nightTimer = null;
      }
      unsubscribeMotion();
      themeObserver.disconnect();
      hostResize?.disconnect();
      routeObserver?.disconnect();
      entity.removeEventListener('pointerdown', onPointerDown);
      entity.removeEventListener('pointerenter', onPointerEnter);
      entity.removeEventListener('pointerleave', onPointerLeave);
      entity.removeEventListener('lostpointercapture', finishPointer);
      entity.removeEventListener('click', onClick);
      win.removeEventListener('pointermove', onPointerMove, true);
      win.removeEventListener('pointerup', finishPointer, true);
      win.removeEventListener('pointercancel', finishPointer, true);
      win.removeEventListener(TWEAKS_OPEN_EVENT, onDrawerChange);
      win.removeEventListener(PET_REACTION_EVENT, onReaction);
      win.removeEventListener('resize', onResize);
      win.visualViewport?.removeEventListener('resize', onResize);
      win.removeEventListener('scroll', onScroll, true);
      doc.removeEventListener('visibilitychange', wake);
    },
  };
}
