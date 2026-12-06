import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { pointerGate, recursionGate } = vi.hoisted(() => ({
  pointerGate: vi.fn(),
  recursionGate: vi.fn(),
}));

vi.mock('../src/pages/HomePage', () => ({
  HomePage: () => createElement('h1', null, '课程首页'),
}));
vi.mock('../src/components/pets/PixelPetStage', () => ({
  PixelPetStage: () => createElement('div', { 'data-pet-stage': '' }),
}));
vi.mock('../src/utils/bootSplash', async (importOriginal) => ({
  ...await importOriginal<typeof import('../src/utils/bootSplash')>(),
  shouldShowBootSplash: () => false,
}));
vi.mock('../src/components/labs/PointerMemoryLab', async () => {
  await pointerGate();
  return { PointerMemoryLab: () => createElement('h3', { className: 'lab-title' }, '指针内存实验已加载') };
});
vi.mock('../src/components/labs/RecursionStackLab', async () => {
  await recursionGate();
  return { RecursionStackLab: () => createElement('h3', { className: 'lab-title' }, '递归调用栈实验已加载') };
});

import { App } from '../src/App';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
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
  pointerGate.mockReset();
  recursionGate.mockReset();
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
  vi.unstubAllGlobals();
});

async function mount(path: string) {
  history.replaceState(null, '', `/#${path}`);
  await act(async () => {
    root.render(createElement(App));
  });
  await act(async () => {
    await vi.dynamicImportSettled();
  });
}

describe('LabsHubPage hover prefetch isolation', () => {
  it('does not block a recursion deep link on an earlier /labs nav hover when PointerMemoryLab is pending', async () => {
    const heldPointer = deferred<void>();
    pointerGate.mockReturnValue(heldPointer.promise);
    recursionGate.mockResolvedValue(undefined);

    await mount('/');

    const labsNavLink = host.querySelector<HTMLAnchorElement>('nav a[href="#/labs"]')!;
    await act(async () => {
      labsNavLink.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(pointerGate).toHaveBeenCalledOnce();

    await act(async () => {
      history.pushState(null, '', '/#/labs?lab=recursion-stack');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await act(async () => {
      await vi.dynamicImportSettled();
    });

    expect(recursionGate).toHaveBeenCalledOnce();
    expect(host.querySelector('.lab-title')?.textContent).toBe('递归调用栈实验已加载');
    expect(host.querySelector('.route-stage [role="status"]')).toBeNull();
    expect(host.querySelector('.route-stage [role="alert"]')).toBeNull();
  });
});
