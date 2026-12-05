import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import {
  getMistakeBookStatus, gradeChoiceQuestion, mergeProgressStates, parseProgressBackup, scoreCodingRubric,
  serializeProgressBackup,
} from '../engine';
import { createDefaultProgressState, isExamDate, parseProgressState } from '../engine/progress';
import type { QuestionProgressRecord, StudyProgressState, StudyStoreContextValue } from '../types';
import {
  deriveSyncKey, getInitialSyncStatus, isDerivedSyncKey, pullProgress, pushProgress,
  SYNC_KEY_STORAGE_KEY, SYNC_PASSPHRASE_KEY,
} from './supabaseSync';

export const PROGRESS_STORAGE_KEY = 'cpp-study-web:progress:v1';
export const THEME_STORAGE_KEY = 'cpp-study-web:theme';
export const DEFAULT_PROGRESS_STATE = createDefaultProgressState();
const SYNC_DELAY_MS = 1_200;
const SYNC_TIMEOUT_MS = 15_000;
const NO_ANSWER_TIMESTAMP = new Date(0).toISOString();
const LEGACY_BOOK_TIMESTAMP = new Date(1).toISOString();

function nextWrongEventId(now: string): string {
  const suffix = globalThis.crypto?.randomUUID?.().slice(0, 8) ?? Math.random().toString(36).slice(2, 10);
  return `${now}:${suffix}`;
}
const StudyStoreContext = createContext<StudyStoreContextValue | null>(null);

function readStorage(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, value);
  } catch {
    // 存储不可用时继续保留本次页面会话的状态。
  }
}

function loadProgress(): StudyProgressState {
  let state = createDefaultProgressState();
  const raw = readStorage(PROGRESS_STORAGE_KEY);
  try {
    if (raw !== null) state = parseProgressState(JSON.parse(raw));
  } catch {
    // 损坏的本地数据回退到初始进度。
  }
  const theme = readStorage(THEME_STORAGE_KEY);
  return theme === 'light' || theme === 'dark' ? { ...state, theme } : state;
}

function persistProgress(state: StudyProgressState) {
  writeStorage(PROGRESS_STORAGE_KEY, JSON.stringify(state));
  writeStorage(THEME_STORAGE_KEY, state.theme);
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = state.theme;
}

function toggle<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((entry) => entry !== value) : [...values, value];
}

function addOnce<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values : [...values, value];
}

function nextTimestamp(previous: string): string {
  return new Date(Math.max(Date.now(), Date.parse(previous) + 1)).toISOString();
}

const SYNC_UNAVAILABLE = { ok: false, message: '尚未配置云同步' };
const SYNC_DISCONNECTED = { ok: false, message: '尚未连接云同步' };

function retainedMistakeBook(record: QuestionProgressRecord) {
  if (record.mistakeBook) return record.mistakeBook;
  const checked = getMistakeBookStatus(record) !== undefined;
  return { checked, updatedAt: checked ? LEGACY_BOOK_TIMESTAMP : NO_ANSWER_TIMESTAMP };
}

export function StudyStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(loadProgress);
  const [syncStatus, setSyncStatus] = useState(getInitialSyncStatus);
  const [passphraseSet, setPassphraseSet] = useState(false);
  const current = useRef(state);
  const syncKey = useRef<string | null>(null);
  const connection = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const activeRequest = useRef<AbortController | null>(null);

  const replaceProgress = useCallback((value: StudyProgressState) => {
    current.current = value;
    persistProgress(value);
    setState(value);
  }, []);

  const syncNow = useCallback<StudyStoreContextValue['syncNow']>(() => {
    if (!getInitialSyncStatus().configured) return Promise.resolve(SYNC_UNAVAILABLE);
    const key = syncKey.current;
    if (!key) return Promise.resolve(SYNC_DISCONNECTED);
    const generation = connection.current;
    clearTimeout(timer.current);

    const operation = queue.current.then(async () => {
      if (generation !== connection.current) return SYNC_DISCONNECTED;
      setSyncStatus((status) => ({ ...status, connected: true, state: 'syncing', message: undefined }));

      const request = new AbortController();
      activeRequest.current = request;
      const timeout = setTimeout(() => request.abort(), SYNC_TIMEOUT_MS);
      try {
        for (let attempt = 0; attempt < 3; ++attempt) {
          const remote = await pullProgress(key, request.signal);
          if (generation !== connection.current) return SYNC_DISCONNECTED;
          const latest = current.current;
          const merged = remote ? mergeProgressStates(latest, remote.state) : latest;
          const serialized = JSON.stringify(merged);
          if (remote && serialized !== JSON.stringify(latest)) replaceProgress(merged);
          if (!remote || serialized !== JSON.stringify(remote.state)) {
            const saved = await pushProgress(key, merged, remote?.updatedAt ?? null, request.signal);
            if (generation !== connection.current) return SYNC_DISCONNECTED;
            if (!saved) continue;
          }
          const message = '进度已同步';
          setSyncStatus({ configured: true, connected: true, state: 'synced', lastSyncedAt: new Date().toISOString(), message });
          return { ok: true, message };
        }
        throw new Error('远程进度同时更新');
      } catch {
        if (generation !== connection.current) return SYNC_DISCONNECTED;
        const message = '同步失败，本地进度已保留。请检查网络后重试。';
        setSyncStatus((status) => ({ ...status, connected: true, state: 'error', message }));
        return { ok: false, message };
      } finally {
        clearTimeout(timeout);
        activeRequest.current = null;
      }
    });

    queue.current = operation;
    return operation;
  }, [replaceProgress]);

  const connectWithKey = useCallback(async (key: string, generation: number) => {
    if (generation !== connection.current) return SYNC_DISCONNECTED;
    syncKey.current = key;
    writeStorage(SYNC_KEY_STORAGE_KEY, key);
    writeStorage(SYNC_PASSPHRASE_KEY, null);
    setPassphraseSet(true);
    return syncNow();
  }, [syncNow]);

  const connectCloudSync = useCallback<StudyStoreContextValue['connectCloudSync']>(async (passphrase) => {
    if (!getInitialSyncStatus().configured) return SYNC_UNAVAILABLE;
    const trimmed = passphrase.trim();
    if (!trimmed) return { ok: false, message: '请输入个人同步口令' };

    const generation = ++connection.current;
    syncKey.current = null;
    activeRequest.current?.abort();
    clearTimeout(timer.current);
    setSyncStatus({ configured: true, connected: false, state: 'syncing' });

    try {
      const key = await deriveSyncKey(trimmed);
      return await connectWithKey(key, generation);
    } catch {
      if (generation !== connection.current) return SYNC_DISCONNECTED;
      const message = '无法派生同步密钥，请通过 HTTPS 打开网站后重试。';
      writeStorage(SYNC_KEY_STORAGE_KEY, null);
      writeStorage(SYNC_PASSPHRASE_KEY, null);
      setPassphraseSet(false);
      setSyncStatus({ configured: true, connected: false, state: 'error', message });
      return { ok: false, message };
    }
  }, [connectWithKey]);

  const disconnectCloudSync = useCallback(() => {
    ++connection.current;
    syncKey.current = null;
    activeRequest.current?.abort();
    clearTimeout(timer.current);
    writeStorage(SYNC_KEY_STORAGE_KEY, null);
    writeStorage(SYNC_PASSPHRASE_KEY, null);
    setPassphraseSet(false);
    setSyncStatus(getInitialSyncStatus());
  }, []);

  useEffect(() => {
    persistProgress(current.current);
    if (!getInitialSyncStatus().configured) {
      writeStorage(SYNC_PASSPHRASE_KEY, null);
      return () => {
        ++connection.current;
        syncKey.current = null;
        activeRequest.current?.abort();
        clearTimeout(timer.current);
      };
    }

    const storedKey = readStorage(SYNC_KEY_STORAGE_KEY);
    if (storedKey && isDerivedSyncKey(storedKey)) {
      const generation = ++connection.current;
      setSyncStatus({ configured: true, connected: false, state: 'syncing' });
      void connectWithKey(storedKey.trim().toLowerCase(), generation);
    } else {
      const legacyPassphrase = readStorage(SYNC_PASSPHRASE_KEY);
      if (legacyPassphrase?.trim()) {
        void connectCloudSync(legacyPassphrase);
      }
    }

    return () => {
      ++connection.current;
      syncKey.current = null;
      activeRequest.current?.abort();
      clearTimeout(timer.current);
    };
  }, [connectCloudSync, connectWithKey]);

  const updateProgress = useCallback((update: (previous: StudyProgressState, now: string) => StudyProgressState) => {
    const previous = current.current;
    const updatedAt = nextTimestamp(previous.updatedAt);
    replaceProgress({ ...update(previous, updatedAt), updatedAt });
    if (syncKey.current) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => { void syncNow(); }, SYNC_DELAY_MS);
    }
  }, [replaceProgress, syncNow]);

  const updateQuestion = useCallback((
    id: string, update: (record: QuestionProgressRecord, now: string) => Omit<QuestionProgressRecord, 'lastAnsweredAt'>,
  ) => {
    updateProgress((previous, now) => {
      const records = previous.questionRecords;
      const record = Object.hasOwn(records, id)
        ? records[id]
        : { status: 'unseen' as const, wrongCount: 0, lastAnsweredAt: now };
      return {
        ...previous,
        questionRecords: { ...records, [id]: { ...update(record, now), lastAnsweredAt: now } },
      };
    });
  }, [updateProgress]);

  const actions = useMemo<Omit<StudyStoreContextValue, 'state' | 'syncStatus' | 'passphraseSet'>>(() => ({
    setTheme: (theme) => updateProgress((previous) => ({ ...previous, theme })),
    toggleTheme: () => updateProgress((previous) => ({
      ...previous, theme: previous.theme === 'light' ? 'dark' : 'light',
    })),
    setClosedBookMode: (closedBookMode) => updateProgress((previous) => ({ ...previous, closedBookMode })),
    toggleClosedBookMode: () => updateProgress((previous) => ({
      ...previous, closedBookMode: !previous.closedBookMode,
    })),
    setExamDate: (examDate) => {
      if (isExamDate(examDate)) updateProgress((previous) => ({ ...previous, examDate }));
    },
    setLastVisitedPath: (lastVisitedPath) => updateProgress((previous) => ({ ...previous, lastVisitedPath })),
    toggleSectionComplete: (id) => updateProgress((previous, now) => {
      const checked = !previous.completedSectionIds.includes(id);
      return {
        ...previous,
        completedSectionIds: toggle(previous.completedSectionIds, id),
        toggleLog: { ...(previous.toggleLog ?? {}), [`section:${id}`]: { checked, updatedAt: now } },
      };
    }),
    markSectionComplete: (id) => updateProgress((previous, now) => ({
      ...previous,
      completedSectionIds: addOnce(previous.completedSectionIds, id),
      toggleLog: { ...(previous.toggleLog ?? {}), [`section:${id}`]: { checked: true, updatedAt: now } },
    })),
    toggleChecklistItem: (id) => updateProgress((previous, now) => {
      const checked = !previous.checklistDoneIds.includes(id);
      return {
        ...previous,
        checklistDoneIds: toggle(previous.checklistDoneIds, id),
        toggleLog: { ...(previous.toggleLog ?? {}), [`checklist:${id}`]: { checked, updatedAt: now } },
      };
    }),
    markExerciseComplete: (id) => updateProgress((previous) => ({
      ...previous, completedExerciseIds: addOnce(previous.completedExerciseIds, id),
    })),
    toggleRoadmapDay: (day) => {
      if (Number.isInteger(day) && day >= 1 && day <= 20) {
        updateProgress((previous, now) => {
          const checked = !previous.completedDays.includes(day);
          return {
            ...previous,
            completedDays: toggle(previous.completedDays, day),
            toggleLog: { ...(previous.toggleLog ?? {}), [`day:${day}`]: { checked, updatedAt: now } },
          };
        });
      }
    },
    recordChoiceAnswer: (question, selectedIndex) => {
      const { correct, recommendedStatus: status } = gradeChoiceQuestion(question, selectedIndex);
      if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex > 3) return { correct, status };
      updateQuestion(question.id, (record, now) => ({
        ...record, mistakeBook: retainedMistakeBook(record),
        status, wrongCount: record.wrongCount + Number(!correct),
        ...(!correct ? { wrongEventIds: [...(record.wrongEventIds ?? []), nextWrongEventId(now)] } : {}),
        lastSelectedOption: selectedIndex,
      }));
      return { correct, status };
    },
    saveCodingDraft: (id, lastDraft) => updateQuestion(id, (record) => ({ ...record, lastDraft })),
    recordCodingEvaluation: (question, checkedRubricIds, overrideStatus, options) => {
      const checked = new Set(checkedRubricIds);
      const scoredIds = question.rubric.filter(({ id }) => checked.has(id)).map(({ id }) => id);
      const result = scoreCodingRubric(question, scoredIds);
      const status = overrideStatus ?? result.recommendedStatus;
      updateQuestion(question.id, (record, now) => {
        const shouldIncrement = status === 'mistake' && (options?.countAttempt ? true : record.checkedRubricIds === undefined);
        return {
          ...record, mistakeBook: retainedMistakeBook(record),
          status, checkedRubricIds: scoredIds,
          wrongCount: record.wrongCount + Number(shouldIncrement),
          ...(shouldIncrement ? { wrongEventIds: [...(record.wrongEventIds ?? []), nextWrongEventId(now)] } : {}),
        };
      });
      return result;
    },
    setQuestionStatus: (id, status) => updateQuestion(id, (record) => ({
      ...record, mistakeBook: retainedMistakeBook(record), status,
    })),
    resetQuestionAttempt: (id) => updateQuestion(id, (record) => ({
      status: 'unseen',
      wrongCount: record.wrongCount,
      ...(record.wrongEventIds ? { wrongEventIds: record.wrongEventIds } : {}),
      mistakeBook: retainedMistakeBook(record),
    })),
    setMistakeBook: (id, checked) => updateProgress((previous, now) => ({
      ...previous,
      questionRecords: {
        ...previous.questionRecords,
        [id]: {
          ...(Object.hasOwn(previous.questionRecords, id) ? previous.questionRecords[id]
            : { status: 'unseen' as const, wrongCount: 0, lastAnsweredAt: NO_ANSWER_TIMESTAMP }),
          mistakeBook: { checked, updatedAt: now },
        },
      },
    })),
    recordMockExamAttempt: (attempt) => {
      const submittedAt = nextTimestamp(current.current.updatedAt);
      const suffix = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
      const entry = { ...attempt, id: attempt.paperId + ':' + submittedAt + ':' + suffix, submittedAt };
      updateProgress((previous) => ({
        ...previous, mockExamHistory: [entry, ...previous.mockExamHistory],
      }));
      return entry;
    },
    exportBackupJson: () => serializeProgressBackup(current.current),
    importBackupJson: (raw) => {
      try {
        const imported = parseProgressBackup(raw);
        updateProgress((previous) => {
          const merged = mergeProgressStates(previous, imported);
          return {
            ...merged,
            theme: imported.theme,
            closedBookMode: imported.closedBookMode,
            examDate: imported.examDate,
            ...(imported.lastVisitedPath ? { lastVisitedPath: imported.lastVisitedPath } : {}),
          };
        });
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error instanceof SyntaxError ? '备份不是有效的 JSON'
          : error instanceof Error ? error.message : '备份格式无效' };
      }
    },
    resetProgress: () => updateProgress(() => createDefaultProgressState()),
    connectCloudSync, disconnectCloudSync, syncNow,
  }), [updateProgress, updateQuestion, connectCloudSync, disconnectCloudSync, syncNow]);

  const value = useMemo<StudyStoreContextValue>(() => ({
    state, syncStatus, passphraseSet, ...actions,
  }), [state, syncStatus, passphraseSet, actions]);

  return <StudyStoreContext.Provider value={value}>{children}</StudyStoreContext.Provider>;
}

export function useStudyStore(): StudyStoreContextValue {
  const value = useContext(StudyStoreContext);
  if (!value) throw new Error('useStudyStore 需要在 StudyStoreProvider 内使用');
  return value;
}
