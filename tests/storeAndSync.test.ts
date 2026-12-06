import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHOICE_QUESTIONS, CODING_QUESTIONS } from '../src/data/questions';
import { FIXED_EXAM_DATE, getExamCountdown, getMistakeQueue, parseProgressBackup, serializeProgressBackup } from '../src/engine';
import {
  DEFAULT_PROGRESS_STATE, deriveSyncKey, getInitialSyncStatus, PROGRESS_STORAGE_KEY, StudyStoreProvider,
  SYNC_KEY_STORAGE_KEY, SYNC_PASSPHRASE_KEY, THEME_STORAGE_KEY, useStudyProgress, useStudyStore,
} from '../src/store';
import type { StudyProgressState, StudyStoreContextValue } from '../src/types';
import { attempt, EARLIER, LATER, progress } from './fixtures';

const { createClient, rpc } = vi.hoisted(() => {
  const rpc = vi.fn();
  return { rpc, createClient: vi.fn(() => ({ rpc })) };
});
vi.mock('@supabase/supabase-js', () => ({ createClient }));

let root: Root | undefined;
let store: StudyStoreContextValue;

function mountStore(onThemeRender?: () => void, child?: ReactNode) {
  const node = document.createElement('div');
  root = createRoot(node);
  function Probe() {
    store = useStudyStore();
    return null;
  }
  function ThemeProbe() {
    useStudyProgress((state) => state.theme);
    onThemeRender?.();
    return null;
  }
  act(() => root?.render(createElement(StudyStoreProvider, null, createElement(Probe), createElement(ThemeProbe), child)));
  return node;
}

function storedDraft(id: string): string | undefined {
  const progress = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) ?? '{}') as StudyProgressState;
  return progress.questionRecords?.[id]?.lastDraft;
}

function configureCloud() {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.invalid');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'unit-test-public-placeholder');
}

function rpcResult(data: unknown, error: { code: string } | null = null) {
  return { abortSignal: async () => ({ data, error }) };
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubEnv('VITE_SUPABASE_URL', '');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
  localStorage.clear();
  rpc.mockReset();
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('云同步', () => {
  it('未配置或使用占位符时返回可用的本地状态，不初始化客户端', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://YOUR_PROJECT_ID.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'YOUR_SUPABASE_ANON_KEY');
    expect(getInitialSyncStatus()).toEqual({ configured: false, connected: false, state: 'unconfigured' });
    localStorage.setItem(SYNC_PASSPHRASE_KEY, 'legacy plaintext');
    mountStore();
    expect(store.syncStatus.state).toBe('unconfigured');
    await expect(store.connectCloudSync('test only')).resolves.toMatchObject({ ok: false });
    await expect(store.syncNow()).resolves.toMatchObject({ ok: false });
    expect(localStorage.getItem(SYNC_PASSPHRASE_KEY)).toBeNull();
    expect(createClient).not.toHaveBeenCalled();
  });

  it('去除首尾空格后确定性地产生 64 位小写 SHA-256，拒绝空口令', async () => {
    const key = await deriveSyncKey(' sample phrase ');
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(await deriveSyncKey('sample phrase')).toBe(key);
    expect(await deriveSyncKey('another phrase')).not.toBe(key);
    await expect(deriveSyncKey(' \t ')).rejects.toThrow('口令');
  });

  it('在没有 Web Crypto subtle 的测试环境回退到 Node SHA-256', async () => {
    const expected = await deriveSyncKey('回退测试');
    vi.stubGlobal('crypto', {});
    await expect(deriveSyncKey('回退测试')).resolves.toBe(expected);
  });

  it('Web Crypto 采用同一域盐和 UTF-8 字节，得到与 Node 相同的密钥', async () => {
    vi.stubGlobal('crypto', {});
    const expected = await deriveSyncKey('跨端同步');
    const moduleName = 'node:crypto';
    const { webcrypto } = await import(/* @vite-ignore */ moduleName);
    const digest = vi.fn((algorithm: string, data: Uint8Array) => webcrypto.subtle.digest(algorithm, data));
    vi.stubGlobal('crypto', { subtle: { digest } });
    await expect(deriveSyncKey(' 跨端同步 ')).resolves.toBe(expected);
    expect(digest).toHaveBeenCalledWith('SHA-256', new TextEncoder().encode('cpp-study-web::sync-v1::跨端同步'));
  });

  it('写入遇并发冲突时拉取新版本，合并后重试并保存本地', async () => {
    configureCloud();
    const remote = progress({ completedDays: [3], updatedAt: EARLIER });
    const newer = progress({ completedDays: [3, 4], updatedAt: LATER });
    rpc.mockReturnValueOnce(rpcResult([{ payload: remote, updated_at: EARLIER }]))
      .mockReturnValueOnce(rpcResult(null, { code: '40001' }))
      .mockReturnValueOnce(rpcResult([{ payload: newer, updated_at: LATER }]))
      .mockReturnValueOnce(rpcResult(null));
    mountStore();
    act(() => store.toggleRoadmapDay(1));
    await act(async () => {
      expect(await store.connectCloudSync(' local study only ')).toMatchObject({ ok: true });
    });

    const syncKey = await deriveSyncKey('local study only');
    expect(store.state.completedDays).toEqual([1, 3, 4]);
    expect(store.syncStatus).toMatchObject({ configured: true, connected: true, state: 'synced' });
    expect(store.passphraseSet).toBe(true);
    expect(localStorage.getItem(SYNC_PASSPHRASE_KEY)).toBeNull();
    expect(localStorage.getItem(SYNC_KEY_STORAGE_KEY)).toBe(syncKey);
    expect(store.exportBackupJson()).not.toContain('local study only');
    expect(rpc.mock.calls.map(([name]) => name)).toEqual([
      'get_study_sync_record', 'upsert_study_sync_record', 'get_study_sync_record', 'upsert_study_sync_record',
    ]);
    expect(rpc).toHaveBeenNthCalledWith(4, 'upsert_study_sync_record', {
      p_sync_key: syncKey, p_payload: expect.objectContaining({
        completedDays: [1, 3, 4], _syncExpectedUpdatedAt: LATER,
      }),
    });
    act(() => store.disconnectCloudSync());
    expect(store.syncStatus).toEqual({ configured: true, connected: false, state: 'disconnected' });
    expect(localStorage.getItem(SYNC_PASSPHRASE_KEY)).toBeNull();
    expect(localStorage.getItem(SYNC_KEY_STORAGE_KEY)).toBeNull();
  });

  it('后台防抖合并变更，网络异常时保留本地并支持手动重试', async () => {
    configureCloud();
    rpc.mockReturnValueOnce(rpcResult([])).mockReturnValueOnce(rpcResult(null));
    mountStore();
    await act(async () => { await store.connectCloudSync('debounce test'); });
    vi.useFakeTimers();
    rpc.mockReturnValueOnce(rpcResult(null, { code: 'network-error' }));

    act(() => {
      store.markSectionComplete('section-1');
      store.markExerciseComplete('exercise-1');
    });
    expect(rpc).toHaveBeenCalledTimes(2);
    await act(async () => { await vi.advanceTimersByTimeAsync(1_200); });
    expect(rpc).toHaveBeenCalledTimes(3);
    expect(store.syncStatus.state).toBe('error');
    const saved = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) ?? 'null') as StudyProgressState;
    expect(saved.completedSectionIds).toEqual(['section-1']);
    expect(saved.completedExerciseIds).toEqual(['exercise-1']);

    rpc.mockReturnValueOnce(rpcResult([])).mockReturnValueOnce(rpcResult(null));
    await act(async () => { expect(await store.syncNow()).toMatchObject({ ok: true }); });
    expect(store.syncStatus.state).toBe('synced');
  });

  it('打开页面后恢复派生密钥连接（并清理旧版明文口令），取消打卡在同步后保持取消', async () => {
    configureCloud();
    const key = await deriveSyncKey('reconnect test');
    const saved = progress({ completedDays: [2, 6], updatedAt: EARLIER });
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(saved));
    localStorage.setItem(SYNC_PASSPHRASE_KEY, 'reconnect test');
    rpc.mockReturnValueOnce(rpcResult([{ payload: saved, updated_at: EARLIER }]));
    mountStore();
    await act(async () => { await Promise.resolve(); });
    await act(async () => { await vi.waitFor(() => expect(rpc).toHaveBeenCalledTimes(1)); });
    expect(store.syncStatus.state).toBe('synced');
    expect(store.passphraseSet).toBe(true);
    expect(localStorage.getItem(SYNC_PASSPHRASE_KEY)).toBeNull();
    expect(localStorage.getItem(SYNC_KEY_STORAGE_KEY)).toBe(key);
    expect(store.state.completedDays).toEqual([2, 6]);

    // Uncheck day 2 locally and verify syncing against remote (which still had [2, 6]) keeps day 2 unchecked.
    act(() => store.toggleRoadmapDay(2));
    expect(store.state.completedDays).toEqual([6]);
    rpc.mockReturnValueOnce(rpcResult([{ payload: saved, updated_at: EARLIER }]))
      .mockReturnValueOnce(rpcResult(null));
    await act(async () => {
      expect(await store.syncNow()).toMatchObject({ ok: true });
    });
    expect(store.state.completedDays).toEqual([6]);
  });
});

describe('StudyStoreProvider', () => {
  it('updates drafts in memory immediately and writes once after typing stops', () => {
    vi.useFakeTimers();
    const renderTheme = vi.fn();
    mountStore(renderTheme);
    const id = CODING_QUESTIONS[0].id;
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    try {
      act(() => store.saveCodingDraft(id, 'int'));
      expect(store.state.questionRecords[id]?.lastDraft).toBe('int');
      act(() => vi.advanceTimersByTime(200));
      act(() => store.saveCodingDraft(id, 'int* p;'));
      expect(store.state.questionRecords[id]?.lastDraft).toBe('int* p;');
      expect(renderTheme).toHaveBeenCalledTimes(1);
      act(() => vi.advanceTimersByTime(299));
      expect(storedDraft(id)).toBeUndefined();
      act(() => vi.advanceTimersByTime(1));
      expect(storedDraft(id)).toBe('int* p;');
      expect(writes.mock.calls.filter(([key]) => key === PROGRESS_STORAGE_KEY)).toHaveLength(1);
    } finally {
      writes.mockRestore();
    }
  });

  it.each(['beforeunload', 'pagehide', 'blur'] as const)('flushes pending drafts synchronously on %s', (event) => {
    vi.useFakeTimers();
    mountStore();
    const id = CODING_QUESTIONS[0].id;
    act(() => store.saveCodingDraft(id, event));
    expect(storedDraft(id)).toBeUndefined();
    window.dispatchEvent(new Event(event));
    expect(storedDraft(id)).toBe(event);
  });

  it('flushes the latest draft when focus moves away from a child textarea', () => {
    vi.useFakeTimers();
    const node = mountStore(undefined, createElement('textarea'));
    document.body.append(node);
    const textarea = node.querySelector('textarea')!;
    const id = CODING_QUESTIONS[0].id;
    try {
      textarea.focus();
      expect(document.activeElement).toBe(textarea);
      act(() => store.saveCodingDraft(id, 'int* pointer = nullptr;'));
      expect(storedDraft(id)).toBeUndefined();

      textarea.blur();

      expect(document.activeElement).not.toBe(textarea);
      expect(storedDraft(id)).toBe('int* pointer = nullptr;');
    } finally {
      node.remove();
    }
  });

  it('flushes when the tab is hidden and on provider unmount', () => {
    vi.useFakeTimers();
    mountStore();
    const id = CODING_QUESTIONS[0].id;
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    try {
      act(() => store.saveCodingDraft(id, 'visibility'));
      document.dispatchEvent(new Event('visibilitychange'));
      expect(storedDraft(id)).toBeUndefined();
      hidden.mockReturnValue(true);
      document.dispatchEvent(new Event('visibilitychange'));
      expect(storedDraft(id)).toBe('visibility');

      act(() => store.saveCodingDraft(id, 'unmount'));
      act(() => root?.unmount());
      root = undefined;
      expect(storedDraft(id)).toBe('unmount');
    } finally {
      hidden.mockRestore();
    }
  });

  it('flushes for backup, manual sync, and ordinary progress changes', async () => {
    vi.useFakeTimers();
    mountStore();
    const id = CODING_QUESTIONS[0].id;
    act(() => {
      store.saveCodingDraft(id, 'backup');
      expect(parseProgressBackup(store.exportBackupJson()).questionRecords[id]?.lastDraft).toBe('backup');
      expect(storedDraft(id)).toBe('backup');
      store.saveCodingDraft(id, 'sync');
    });
    const sync = store.syncNow();
    expect(storedDraft(id)).toBe('sync');
    await sync;
    act(() => {
      store.saveCodingDraft(id, 'roadmap');
      store.toggleRoadmapDay(1);
      expect(storedDraft(id)).toBe('roadmap');
    });
  });

  it('加载已有本地进度和主题，并在同一批次即时持久化动作', () => {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress({ completedDays: [1] })));
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    mountStore();

    expect(store.state.completedDays).toEqual([1]);
    expect(document.documentElement.dataset.theme).toBe('dark');
    act(() => {
      store.toggleTheme();
      store.toggleClosedBookMode();
      store.setExamDate('2027-01-05');
      store.setLastVisitedPath('/study/ch01');
      store.toggleSectionComplete('s1');
      store.markSectionComplete('s1');
      store.markExerciseComplete('ex1');
      store.toggleChecklistItem('c1');
      store.toggleRoadmapDay(2);
      store.toggleRoadmapDay(1);
      expect(JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) ?? 'null').completedDays).toEqual([2]);
    });

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(store.state).toMatchObject({
      examDate: '2027-01-05', lastVisitedPath: '/study/ch01', closedBookMode: true, completedSectionIds: ['s1'],
      completedExerciseIds: ['ex1'], checklistDoneIds: ['c1'], completedDays: [2],
    });
  });

  it('本地数据损坏时恢复默认进度和固定考试日期', () => {
    localStorage.setItem(PROGRESS_STORAGE_KEY, '{invalid');
    mountStore();
    expect(store.state.completedDays).toEqual([]);
    expect(store.state.examDate).toBe(FIXED_EXAM_DATE);
    expect(getExamCountdown(new Date('2026-12-22T03:00:00-08:00')).expired).toBe(true);
  });

  it('记录选择答题、大题草稿、采分、自评状态和错次', () => {
    mountStore();
    const choice = CHOICE_QUESTIONS[0];
    const coding = CODING_QUESTIONS[0];
    const ids = coding.rubric.map(({ id }) => id);
    act(() => {
      expect(store.recordChoiceAnswer(choice, 0)).toEqual({ correct: false, status: 'mistake' });
      expect(store.recordChoiceAnswer(choice, choice.answerIndex)).toEqual({ correct: true, status: 'mastered' });
      expect(store.recordChoiceAnswer(choice, 4)).toEqual({ correct: false, status: 'mistake' });
      store.saveCodingDraft(coding.id, 'draft');
      expect(store.recordCodingEvaluation(coding, []).recommendedStatus).toBe('mistake');
      expect(store.recordCodingEvaluation(coding, [...ids, ids[0], 'unknown'], 'review')).toMatchObject({
        ratio: 1, recommendedStatus: 'mastered',
      });
    });
    expect(store.state.questionRecords).toMatchObject({
      [choice.id]: { status: 'mastered', wrongCount: 1, lastSelectedOption: choice.answerIndex },
      [coding.id]: { status: 'review', wrongCount: 1, lastDraft: 'draft', checkedRubricIds: ids },
    });
    act(() => store.setQuestionStatus(coding.id, 'mastered'));
    expect(store.state.questionRecords[coding.id].wrongCount).toBe(1);
  });

  it('模拟交卷记录可区分，JSON 导入保留现有进度合并恢复，重置后立即清空', () => {
    mountStore();
    const { id: _id, submittedAt: _submittedAt, ...draft } = attempt();
    const firstCoding = CODING_QUESTIONS[0];
    act(() => {
      const first = store.recordMockExamAttempt(draft);
      const second = store.recordMockExamAttempt(draft);
      expect(second.id).not.toBe(first.id);
      store.toggleRoadmapDay(17);
      store.saveCodingDraft(firstCoding.id, 'int* p = nullptr;');
    });
    expect(parseProgressBackup(store.exportBackupJson()).mockExamHistory).toHaveLength(2);

    act(() => {
      expect(store.importBackupJson('{ invalid')).toMatchObject({ ok: false });
      expect(parseProgressBackup(store.exportBackupJson()).mockExamHistory).toHaveLength(2);
      expect(store.importBackupJson(serializeProgressBackup(progress({
        theme: 'dark', closedBookMode: true, completedDays: [2],
      })))).toEqual({ ok: true });
    });
    expect(store.state.completedDays).toEqual([2, 17]);
    expect(store.state.questionRecords[firstCoding.id]?.lastDraft).toBe('int* p = nullptr;');
    expect(store.state.theme).toBe('dark');
    act(() => store.resetProgress());
    expect(store.state).toMatchObject({ ...DEFAULT_PROGRESS_STATE, updatedAt: expect.any(String), examDate: expect.any(String) });
    expect(JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) ?? 'null').completedDays).toEqual([]);
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('练习不自动入本，单题重做和移出错题本互不影响', () => {
    mountStore();
    const choice = CHOICE_QUESTIONS[0];
    const coding = CODING_QUESTIONS[0];
    const questions = [choice, coding];
    const wrongOption = (choice.answerIndex + 1) % choice.options.length;
    act(() => {
      store.recordChoiceAnswer(choice, wrongOption);
      store.saveCodingDraft(coding.id, 'draft');
      store.recordCodingEvaluation(coding, []);
      store.recordCodingEvaluation(coding, []);
    });
    expect(getMistakeQueue(questions, store.state.questionRecords)).toEqual([]);
    expect(store.state.questionRecords[coding.id].wrongCount).toBe(1);

    act(() => {
      store.setMistakeBook(choice.id, true);
      store.setMistakeBook(coding.id, true);
      store.resetQuestionAttempt(choice.id);
    });
    expect(store.state.questionRecords[choice.id]).toMatchObject({ status: 'unseen', wrongCount: 1 });
    expect(store.state.questionRecords[choice.id]).not.toHaveProperty('lastSelectedOption');
    expect(getMistakeQueue(questions, store.state.questionRecords)).toHaveLength(2);

    act(() => store.setMistakeBook(coding.id, false));
    expect(getMistakeQueue(questions, store.state.questionRecords)).toEqual([choice]);
    expect(store.state.questionRecords[coding.id]).toMatchObject({ lastDraft: 'draft', checkedRubricIds: [] });
    act(() => store.resetQuestionAttempt(coding.id));
    const restored = parseProgressBackup(store.exportBackupJson());
    expect(restored.questionRecords[coding.id]).toMatchObject({ status: 'unseen', wrongCount: 1, mistakeBook: { checked: false } });
    expect(restored.questionRecords[coding.id]).not.toHaveProperty('lastDraft');
    expect(restored.questionRecords[coding.id]).not.toHaveProperty('checkedRubricIds');
    expect(getMistakeQueue(questions, restored.questionRecords)).toEqual([choice]);

    act(() => {
      store.recordCodingEvaluation(coding, [], 'mistake', { countAttempt: true });
      store.recordCodingEvaluation(coding, [], 'mistake', { countAttempt: true });
    });
    expect(store.state.questionRecords[coding.id].wrongCount).toBe(3);
  });
});
