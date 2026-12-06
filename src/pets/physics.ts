export const TWEAKS_TRIGGER = 'tweaks-trigger';
export const TWEAKS_DRAWER = 'tweaks-drawer';
export const VIEWPORT_BOTTOM = 'viewport-bottom';

const VIEWPORT_MARGIN = 8;
export const PET_HALF_WIDTH = 24;
export const PET_BODY_HEIGHT = 34;
const MIN_DOC_WIDTH = 88;
const MIN_DOC_HEIGHT = 16;
const MIN_PATROL_WIDTH = 120;

export interface PetPoint {
  x: number;
  y: number;
}

export interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface LedgeRect {
  id: string;
  kind: 'fixed' | 'doc';
  left: number;
  right: number;
  top: number;
  height: number;
  priority: number;
  narrow: boolean;
  thin?: boolean;
}

export interface ScannedLedge extends LedgeRect {
  element?: Element;
}

export interface Landing<L extends LedgeRect = LedgeRect> {
  ledge: L;
  x: number;
}

const DOC_LEDGE_SELECTORS = [
  '.hero-particle-stage', '.chapter-card', '.editorial-chart-card', '.weight-chart-shell',
  '.roadmap-tile', '.roadmap-card', '.lab-frame', '.question-card', '.quiz-card', '.callout',
  '.site-footer', 'hr',
].join(',');

const ledgeIds = new WeakMap<Element, string>();
let nextLedgeId = 0;

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

export function getVisibleRect(element: Element | null, win: Window): DOMRect | null {
  if (!element?.isConnected || element.closest('[hidden], [aria-hidden="true"]')) return null;
  if (element.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) return null;
  const style = win.getComputedStyle(element);
  if (style.visibility === 'hidden' || style.visibility === 'collapse' || style.display === 'none' || style.opacity === '0') return null;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? rect : null;
}

export function viewportLedge(win: Window): ScannedLedge {
  const inset = Math.min(VIEWPORT_MARGIN, Math.max(0, (win.innerWidth - PET_HALF_WIDTH * 2) / 2));
  return {
    id: VIEWPORT_BOTTOM, kind: 'fixed', left: inset, right: win.innerWidth - inset,
    top: win.innerHeight, height: 0, priority: 0, narrow: false,
  };
}

export function shouldDetachDocHost(ledge: LedgeRect | null, viewportHeight: number, safeTop = 0) {
  return !ledge || ledge.top < safeTop + PET_BODY_HEIGHT || ledge.top >= viewportHeight - VIEWPORT_MARGIN ||
    ledge.right - ledge.left < MIN_DOC_WIDTH || (ledge.thin ? ledge.height <= 0 : ledge.height < MIN_DOC_HEIGHT);
}

export function measureLedge(ledge: ScannedLedge, win: Window, safeTop: number): ScannedLedge | null {
  if (ledge.id === VIEWPORT_BOTTOM) return viewportLedge(win);
  const rect = getVisibleRect(ledge.element ?? null, win);
  if (!rect) return null;
  const measured = {
    ...ledge,
    left: Math.max(VIEWPORT_MARGIN, rect.left),
    right: Math.min(win.innerWidth - VIEWPORT_MARGIN, rect.right),
    top: rect.top,
    height: rect.height,
  };
  if (measured.right <= measured.left || measured.top < 0 || measured.top >= win.innerHeight) return null;
  if (measured.kind === 'doc' && shouldDetachDocHost(measured, win.innerHeight, safeTop)) return null;
  return measured;
}

export function getTweaksLedgeCandidates(doc: Document): ScannedLedge[] {
  const candidates: ScannedLedge[] = [];
  for (const [id, narrow, priority] of [[TWEAKS_DRAWER, false, 30], [TWEAKS_TRIGGER, true, 20]] as const) {
    const element = doc.querySelector(`.${id}`);
    if (element) candidates.push({ id, kind: 'fixed', left: 0, right: 0, top: 0, height: 0, priority, narrow, element });
  }
  return candidates;
}

export function scanVisibleLedges(
  doc: Document, win: Window, safeTop = getVisibleRect(doc.querySelector('.topbar'), win)?.bottom ?? 0,
): ScannedLedge[] {
  const fixed: ScannedLedge[] = [];
  for (const candidate of getTweaksLedgeCandidates(doc)) {
    const ledge = measureLedge(candidate, win, safeTop);
    if (ledge) fixed.push(ledge);
  }

  const candidates: ScannedLedge[] = [];
  for (const element of doc.querySelectorAll(DOC_LEDGE_SELECTORS)) {
    let id = ledgeIds.get(element);
    if (!id) {
      id = `doc-ledge-${++nextLedgeId}`;
      ledgeIds.set(element, id);
    }
    const ledge = measureLedge(
      { id, kind: 'doc', left: 0, right: 0, top: 0, height: 0, priority: 10, narrow: false, thin: element.tagName === 'HR', element },
      win,
      safeTop,
    );
    if (ledge) candidates.push(ledge);
  }

  candidates.sort((a, b) => (b.right - b.left) - (a.right - a.left));
  const unique: ScannedLedge[] = [];
  for (const candidate of candidates) {
    if (!unique.some((other) => Math.abs(candidate.top - other.top) <= 2 &&
      candidate.left >= other.left - 2 && candidate.right <= other.right + 2)) unique.push(candidate);
  }
  return [...fixed, ...unique, viewportLedge(win)].sort((a, b) => a.top - b.top || b.priority - a.priority);
}

export function clampToLedge(x: number, ledge: LedgeRect) {
  const inset = PET_HALF_WIDTH + (ledge.narrow ? 0 : 4);
  if (ledge.right - ledge.left <= inset * 2) return (ledge.left + ledge.right) / 2;
  return clamp(x, ledge.left + inset, ledge.right - inset);
}

function petOverlaps({ x, y }: PetPoint, bounds: Bounds) {
  return x + PET_HALF_WIDTH > bounds.left && x - PET_HALF_WIDTH < bounds.right &&
    y > bounds.top && y - PET_BODY_HEIGHT < bounds.bottom;
}

export function findSweptLandingLedge<L extends LedgeRect>(
  from: PetPoint,
  to: PetPoint,
  ledges: readonly L[],
  occluders: readonly Bounds[] = [],
): Landing<L> | null {
  if (to.y < from.y) return null;
  let hit: Landing<L> | null = null;
  for (const ledge of ledges) {
    if (to.y < ledge.top) continue;
    if (ledge.id === VIEWPORT_BOTTOM) {
      hit ??= { ledge, x: clampToLedge(to.x, ledge) };
      continue;
    }
    if (ledge.top < from.y || ledge.right - ledge.left < PET_HALF_WIDTH * 2) continue;
    if (hit && (ledge.top > hit.ledge.top || (ledge.top === hit.ledge.top && ledge.priority <= hit.ledge.priority))) continue;

    // Test horizontally at the time the feet cross the ledge, not at the end of the step.
    const fraction = to.y === from.y ? 0 : (ledge.top - from.y) / (to.y - from.y);
    const x = from.x + (to.x - from.x) * fraction;
    if (x - PET_HALF_WIDTH < ledge.left || x + PET_HALF_WIDTH > ledge.right) continue;
    const restingX = clampToLedge(x, ledge);
    if (occluders.some((bounds) => petOverlaps({ x: restingX, y: ledge.top }, bounds))) continue;
    hit = { ledge, x: restingX };
  }
  return hit;
}

export function resolveTweaksToggleTransition<L extends LedgeRect>(
  open: boolean,
  point: PetPoint,
  hostId: string | null,
  ledges: readonly L[],
): { type: 'hop' | 'drop'; target: Landing<L> } | null {
  if (open) {
    const drawer = ledges.find(({ id }) => id === TWEAKS_DRAWER);
    if (!drawer) return null;
    const covered = petOverlaps(point, { ...drawer, bottom: drawer.top + drawer.height });
    if (hostId === TWEAKS_TRIGGER || covered) {
      return { type: 'hop', target: { ledge: drawer, x: clampToLedge(point.x, drawer) } };
    }
  } else if (hostId === TWEAKS_DRAWER) {
    const trigger = ledges.find(({ id }) => id === TWEAKS_TRIGGER);
    if (trigger) return { type: 'drop', target: { ledge: trigger, x: (trigger.left + trigger.right) / 2 } };
  }
  return null;
}

export function canPatrol(ledge: LedgeRect) {
  return !ledge.narrow && ledge.right - ledge.left >= MIN_PATROL_WIDTH;
}

export function stepPatrol(x: number, dir: -1 | 1, distance: number, ledge: LedgeRect): { x: number; dir: -1 | 1 } {
  if (!canPatrol(ledge)) return { x, dir };
  const nextX = x + dir * distance;
  const safeX = clampToLedge(nextX, ledge);
  return { x: safeX, dir: nextX === safeX ? dir : dir === 1 ? -1 : 1 };
}
