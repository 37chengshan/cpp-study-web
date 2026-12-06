import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { pointerGate, recursionGate, tracerGate } = vi.hoisted(() => ({
  pointerGate: vi.fn(),
  recursionGate: vi.fn(),
  tracerGate: vi.fn(),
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
vi.mock('../src/components/labs/TracerPanels', async () => {
  await tracerGate();
  return {
    TracerHubPanel: ({ tracerId }: { tracerId: string }) =>
      createElement('div', { className: 'tracer-frame' }, `追踪器:${tracerId}`),
    EmbeddedTracers: () => null,
  };
});

import { App } from '../src/App';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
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
  tracerGate.mockReset();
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

describe('LabsHubPage deep-link isolation and mode-switch Suspense stability', () => {
  it('renders an unrelated ?lab=recursion-stack deep link without waiting on or requesting PointerMemoryLab', async () => {
    pointerGate.mockRejectedValue(new Error('PointerMemoryLab chunk unavailable'));
    recursionGate.mockResolvedValue(undefined);

    await mount('/labs?lab=recursion-stack');

    expect(pointerGate).not.toHaveBeenCalled();
    expect(recursionGate).toHaveBeenCalledOnce();
    expect(host.querySelector('.labs-hub')).not.toBeNull();
    expect(host.querySelector('.route-stage [role="alert"]')).toBeNull();
    expect(host.querySelector('.lab-title')?.textContent).toBe('递归调用栈实验已加载');
  });

  it('keeps the labs hub rail mounted and shows a scoped retry alert if default PointerMemoryLab fails', async () => {
    pointerGate.mockRejectedValue(new Error('PointerMemoryLab chunk unavailable'));

    await mount('/labs');

    expect(host.querySelector('.labs-hub')).not.toBeNull();
    expect(host.querySelector('.hub-selector-rail')).not.toBeNull();
    expect(host.querySelector('.lab-frame [role="alert"]')?.textContent).toBe('本实验暂时加载失败。');
  });

  it('keeps the selector rail and active lab visible while switching to a delayed TracerPanels chunk', async () => {
    pointerGate.mockResolvedValue(undefined);
    const pendingTracer = deferred<void>();
    tracerGate.mockReturnValueOnce(pendingTracer.promise);

    await mount('/labs');

    expect(host.querySelector('.hub-selector-rail')).not.toBeNull();
    expect(host.querySelector('.lab-title')?.textContent).toBe('指针内存实验已加载');

    const tracerModeBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('.hub-mode-switch button'))
      .find((btn) => btn.textContent?.includes('逐行代码追踪器'))!;

    await act(async () => {
      tracerModeBtn.click();
    });

    expect(host.textContent).not.toContain('正在加载追踪器...');
    expect(host.querySelector('.hub-selector-rail')).not.toBeNull();
    expect(host.querySelector('.lab-title')?.textContent).toBe('指针内存实验已加载');

    await act(async () => {
      pendingTracer.resolve();
      await vi.dynamicImportSettled();
    });

    expect(host.querySelector('.tracer-frame')?.textContent).toContain('追踪器:tracer-pointer-const');
  });
});
