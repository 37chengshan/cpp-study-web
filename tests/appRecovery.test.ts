import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import type { Chapter } from '../src/types';

const { deriveSyncKey, pullProgress, loadChapter, quizGate } = vi.hoisted(() => ({
  deriveSyncKey: vi.fn(), pullProgress: vi.fn(), loadChapter: vi.fn(), quizGate: vi.fn(),
}));
vi.mock('../src/store/supabaseSync', async (importOriginal) => ({
  ...await importOriginal<typeof import('../src/store/supabaseSync')>(),
  deriveSyncKey,
  pullProgress,
  pushProgress: async () => true,
}));
vi.mock('../src/data/chapterCatalog', async (importOriginal) => ({
  ...await importOriginal<typeof import('../src/data/chapterCatalog')>(),
  loadChapterById: loadChapter,
}));
vi.mock('../src/pages/HomePage', () => ({ HomePage: () => createElement('h1', null, '课程首页') }));
vi.mock('../src/pages/QuizHubPage', async () => {
  await quizGate();
  return { QuizHubPage: () => createElement('h1', null, '刷题页面') };
});
vi.mock('../src/components/pets/PixelPetStage', () => ({ PixelPetStage: () => createElement('div', { 'data-pet-stage': '' }) }));
vi.mock('../src/components/labs/LabStage', () => ({ LabStage: () => null }));
vi.mock('../src/components/labs/loadTracerPanels', () => ({ EmbeddedTracers: () => null }));
vi.mock('../src/utils/bootSplash', async (importOriginal) => ({
  ...await importOriginal<typeof import('../src/utils/bootSplash')>(),
  shouldShowBootSplash: () => false,
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', (query: string) => Object.assign(new EventTarget(), { media: query, matches: false }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.invalid');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'unit-test-public-placeholder');
  deriveSyncKey.mockResolvedValue('a'.repeat(64));
  pullProgress.mockResolvedValue(null);
  loadChapter.mockReset();
  localStorage.clear();
  history.replaceState(null, '', '/#/');
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function mount(path = '/') {
  history.replaceState(null, '', `/#${path}`);
  await act(async () => {
    root.render(createElement(App));
  });
  await act(async () => { await vi.dynamicImportSettled(); });
}

function button(label: string) {
  const match = Array.from(host.querySelectorAll('button')).find((item) =>
    item.getAttribute('aria-label') === label || item.textContent?.trim() === label);
  expect(match, label).toBeDefined();
  return match!;
}

function input(value: string) {
  const field = host.querySelector<HTMLInputElement>('input[aria-label="个人云同步口令"]')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return field;
}

async function click(label: string) {
  await act(async () => button(label).click());
}

function press(key: string, target: EventTarget, ctrlKey = false) {
  act(() => target.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey, bubbles: true })));
}

it('commits a cold quiz URL and its accessible placeholder while the module is pending', async () => {
  const loading = deferred<void>();
  quizGate.mockReturnValue(loading.promise);
  const transition = vi.fn();
  Object.defineProperty(document, 'startViewTransition', { configurable: true, value: transition });
  try {
    await mount();
    const link = host.querySelector<HTMLAnchorElement>('nav a[href="#/quiz"]')!;
    await act(async () => link.click());
    expect(location.hash).toBe('#/quiz');
    expect(link.getAttribute('aria-current')).toBe('page');
    expect(host.querySelector('.route-stage [role="status"][aria-busy="true"]')).not.toBeNull();
    expect(transition).not.toHaveBeenCalled();
  } finally {
    await act(async () => { loading.resolve(); await vi.dynamicImportSettled(); });
    Reflect.deleteProperty(document, 'startViewTransition');
  }
  expect(host.querySelector('h1')?.textContent).toBe('刷题页面');
});

it('uses in-shell route-stage slide without startViewTransition on warm tab switches', async () => {
  quizGate.mockResolvedValue(undefined);
  const transition = vi.fn();
  Object.defineProperty(document, 'startViewTransition', { configurable: true, value: transition });
  try {
    await mount('/');
    const quizLink = host.querySelector<HTMLAnchorElement>('nav a[href="#/quiz"]')!;
    await act(async () => quizLink.click());
    await act(async () => { await vi.dynamicImportSettled(); });

    expect(location.hash).toBe('#/quiz');
    expect(transition).not.toHaveBeenCalled();
    expect(document.documentElement.dataset.vtDir).toBeUndefined();
    expect(host.querySelector<HTMLElement>('.route-stage')?.dataset.navDir).toBe('forward');

    const homeLink = host.querySelector<HTMLAnchorElement>('nav a[href="#/"]')!;
    await act(async () => homeLink.click());
    await act(async () => { await vi.dynamicImportSettled(); });

    expect(location.hash).toBe('#/');
    expect(transition).not.toHaveBeenCalled();
    expect(document.documentElement.dataset.vtDir).toBeUndefined();
    expect(host.querySelector<HTMLElement>('.route-stage')?.dataset.navDir).toBe('backward');
  } finally {
    Reflect.deleteProperty(document, 'startViewTransition');
  }
});

it.each([
  { scenario: 'unchanged draft', edits: [], expected: '' },
  { scenario: 'different text', edits: ['test-replacement'], expected: 'test-replacement' },
  { scenario: 'added surrounding whitespace', edits: [' test-submitted '], expected: ' test-submitted ' },
  { scenario: 'edited back to the submitted text', edits: ['test-replacement', 'test-submitted'], expected: 'test-submitted' },
])('clears only the submitted draft after switching modals ($scenario)', async ({ edits, expected }) => {
  const key = deferred<string>();
  const pull = deferred<null>();
  deriveSyncKey.mockReturnValueOnce(key.promise);
  pullProgress.mockReturnValueOnce(pull.promise);
  await mount();
  await click('云同步');
  await act(async () => { await vi.dynamicImportSettled(); });
  input('test-submitted');
  await click('连接并同步');
  for (const edit of edits) input(edit);
  const syncDialog = host.querySelector('dialog')!;
  press('Escape', syncDialog);
  press('k', window, true);
  await act(async () => { await vi.dynamicImportSettled(); });
  expect(syncDialog.isConnected).toBe(false);
  expect(host.querySelector('input[type="search"]')).not.toBeNull();
  await act(async () => { key.resolve('a'.repeat(64)); });
  await act(async () => { pull.resolve(null); });
  await vi.waitFor(() => expect(button('已同步')).toBeDefined());
  press('Escape', host.querySelector('dialog')!);
  await click('已同步');
  await click('断开 / 更换口令');
  const field = host.querySelector<HTMLInputElement>('input[aria-label="个人云同步口令"]');
  expect(field?.value).toBe(expected);
});

it('remeasures reading progress after a redirect, chapter load, and article resize', async () => {
  const resizeCallbacks = new Map<Element, () => void>();
  vi.stubGlobal('ResizeObserver', class {
    private targets = new Set<Element>();
    constructor(private callback: () => void) {}
    observe(target: Element) {
      this.targets.add(target);
      resizeCallbacks.set(target, this.callback);
    }
    disconnect() {
      for (const target of this.targets) resizeCallbacks.delete(target);
    }
  });
  const pending = deferred<Chapter>();
  loadChapter.mockReturnValueOnce(pending.promise);
  const viewport = window.innerHeight;
  let height = viewport - 50;
  let scroll = 0;
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  const originalRect = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return this.matches('.study-article') ? new DOMRect(0, -scroll, 600, height) : originalRect.call(this);
  });

  await mount('/study/invalid/invalid');
  expect(location.hash).toBe('#/study/ch01/ch01-1');
  const bar = host.querySelector<HTMLElement>('.reading-progress span')!;
  expect(bar.dataset.scrollable).toBe('false');
  expect(bar.style.transform).toBe('scaleX(0)');

  const { ch01 } = await import('../src/data/chapters/ch01');
  height = viewport + 1000;
  await act(async () => { pending.resolve(ch01); });
  expect(host.querySelector('[aria-label="核心讲义内容"]')).not.toBeNull();
  expect(bar.dataset.scrollable).toBe('true');
  scroll = 500;
  await act(async () => {
    window.dispatchEvent(new Event('scroll'));
    await vi.waitFor(() => expect(bar.style.transform).toBe('scaleX(0.5)'));
  });

  const article = host.querySelector('.study-article')!;
  const notifyResize = resizeCallbacks.get(article);
  expect(notifyResize).toBeDefined();
  height = viewport + 2000;
  await act(async () => {
    notifyResize!();
    await vi.waitFor(() => expect(bar.style.transform).toBe('scaleX(0.25)'));
  });
});

it('automatically retries a failed chapter when returning through the study directory', async () => {
  const { ch01 } = await import('../src/data/chapters/ch01');
  const { ch02 } = await import('../src/data/chapters/ch02');
  loadChapter.mockRejectedValueOnce(new Error('503 Service Unavailable'))
    .mockResolvedValueOnce(ch02)
    .mockResolvedValueOnce(ch01);

  await mount('/study/ch01/ch01-1');
  const directory = host.querySelector<HTMLElement>('[aria-label="章节与小节目录"]')!;
  const article = () => host.querySelector('[aria-label="核心讲义内容"]');
  expect(button('重新加载')).toBeDefined();
  expect(article()).toBeNull();

  const chapterTwo = Array.from(directory.querySelectorAll('button'))
    .find((item) => item.textContent?.trim().startsWith('02 ·'))!;
  await act(async () => chapterTwo.click());
  expect(loadChapter.mock.calls).toEqual([['ch01']]);

  await act(async () => directory.querySelector<HTMLAnchorElement>('a[href="#/study/ch02/ch02-1"]')!.click());
  expect(location.hash).toBe('#/study/ch02/ch02-1');
  expect(article()).not.toBeNull();
  expect(loadChapter.mock.calls).toEqual([['ch01'], ['ch02']]);

  await act(async () => directory.querySelector<HTMLAnchorElement>('a[href="#/study/ch01/ch01-1"]')!.click());
  expect(location.hash).toBe('#/study/ch01/ch01-1');
  expect(loadChapter.mock.calls).toEqual([['ch01'], ['ch02'], ['ch01']]);
  expect(article()).not.toBeNull();
  expect(host.textContent).not.toContain('重新加载');
});
