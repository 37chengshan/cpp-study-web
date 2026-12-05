import { act, createElement, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { ChunkErrorBoundary } from '../src/components/common/ChunkErrorBoundary';
import { createLoadableComponent } from '../src/utils/loadableComponent';

it.each(['retry', 'route change'])('preserves the shell and recovers from an import rejection on %s', async (recovery) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  const root = createRoot(host);
  const load = vi.fn<() => Promise<() => string>>()
    .mockRejectedValueOnce(new TypeError('Fixture chunk request failed'))
    .mockResolvedValueOnce(() => '页面已加载');
  const { Component, isReady } = createLoadableComponent(load);
  const render = (resetKey: string) => root.render(createElement('div', null,
    createElement('nav', null, '主导航'),
    createElement(ChunkErrorBoundary, {
      resetKey,
      label: '页面模块',
      children: createElement(Suspense, { fallback: '正在加载' }, createElement(Component)),
    }),
    createElement('footer', null, '页脚'),
  ));
  try {
    await act(async () => render('/quiz'));
    expect(isReady()).toBe(false);
    expect(load).toHaveBeenCalledOnce();
    expect(host.querySelector('[role="alert"]')?.textContent).toBe('页面模块暂时加载失败。');
    const nav = host.querySelector('nav');
    const footer = host.querySelector('footer');
    const retry = host.querySelector<HTMLButtonElement>('.btn-secondary')!;
    expect(retry.textContent).toBe('重试加载');

    await act(async () => {
      if (recovery === 'retry') retry.click();
      else render('/quiz?chapter=ch01');
    });
    expect(load).toHaveBeenCalledTimes(2);
    expect(isReady()).toBe(true);
    expect(host.querySelector('[role="alert"]')).toBeNull();
    expect(host.textContent).toBe('主导航页面已加载页脚');
    expect(host.querySelector('nav')).toBe(nav);
    expect(host.querySelector('footer')).toBe(footer);
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});

it('automatically retries when a suspended page was removed before its import failed', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  const root = createRoot(host);
  type Page = () => string;
  let rejectImport!: (error: Error) => void;
  const pending = new Promise<Page>((_, reject) => { rejectImport = reject; });
  const load = vi.fn<() => Promise<Page>>()
    .mockReturnValueOnce(pending)
    .mockResolvedValueOnce(() => '页面已加载');
  const { Component } = createLoadableComponent(load);
  const render = (inChapter: boolean) => root.render(createElement(ChunkErrorBoundary, {
    resetKey: inChapter ? '/study/ch01/ch01-1' : '/',
    label: '页面模块',
    children: inChapter
      ? createElement(Suspense, { fallback: '正在加载' }, createElement(Component))
      : '课程首页',
  }));
  try {
    await act(async () => render(true));
    expect(host.textContent).toBe('正在加载');
    expect(load).toHaveBeenCalledOnce();
    await act(async () => render(false));
    expect(host.textContent).toBe('课程首页');
    await act(async () => rejectImport(new TypeError('Fixture chunk request failed')));
    expect(host.textContent).toBe('课程首页');
    expect(load).toHaveBeenCalledOnce();

    await act(async () => render(true));
    expect(load).toHaveBeenCalledTimes(2);
    expect(host.querySelector('[role="alert"]')).toBeNull();
    expect(host.textContent).toBe('页面已加载');
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});

it('shows an import error when React retries a nested boundary before its first commit', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  const root = createRoot(host);
  let releaseOuter!: () => void;
  const outerPending = new Promise<void>((resolve) => { releaseOuter = resolve; });
  const { Component: OuterContent } = createLoadableComponent(async () => {
    await outerPending;
    return () => '页面已加载';
  });
  const loadLab = vi.fn<() => Promise<() => string>>()
    .mockRejectedValueOnce(new TypeError('Fixture lab chunk request failed'))
    .mockResolvedValueOnce(() => '实验已加载');
  const { Component: Lab } = createLoadableComponent(loadLab);
  try {
    await act(async () => root.render(createElement(ChunkErrorBoundary, {
      resetKey: '/labs',
      label: '页面模块',
      children: createElement(Suspense, { fallback: '页面正在加载' },
        createElement(OuterContent),
        createElement(ChunkErrorBoundary, {
          resetKey: 'pointer-memory',
          label: '本实验',
          children: createElement(Suspense, { fallback: '实验正在加载' }, createElement(Lab)),
        }),
      ),
    })));
    expect(host.textContent).toBe('页面正在加载');
    expect(loadLab).toHaveBeenCalledOnce();

    await act(async () => releaseOuter());
    expect(loadLab).toHaveBeenCalledOnce();
    expect(host.querySelector('[role="alert"]')?.textContent).toBe('本实验暂时加载失败。');
    await act(async () => host.querySelector<HTMLButtonElement>('.btn-secondary')!.click());
    expect(loadLab).toHaveBeenCalledTimes(2);
    expect(host.textContent).toBe('页面已加载实验已加载');
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});

it('retries a rejected background preload and caches the successful module', async () => {
  const Page = () => '页面已加载';
  const load = vi.fn<() => Promise<typeof Page>>()
    .mockRejectedValueOnce(new TypeError('Fixture chunk request failed'))
    .mockResolvedValueOnce(Page);
  const { preload, isReady } = createLoadableComponent(load);
  const attempt = preload();
  expect(preload()).toBe(attempt);
  await expect(attempt).rejects.toThrow('Fixture chunk request failed');
  expect(isReady()).toBe(false);
  await expect(preload()).resolves.toBe(Page);
  await expect(preload()).resolves.toBe(Page);
  expect(isReady()).toBe(true);
  expect(load).toHaveBeenCalledTimes(2);
});
