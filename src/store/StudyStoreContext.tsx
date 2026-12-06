import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode,
} from 'react';
import {
  getMistakeBookStatus, gradeChoiceQuestion, mergeProgressStates, parseProgressBackup, scoreCodingRubric,
  serializeProgressBackup,
} from '../engine';
import { createDefaultProgressState, isExamDate, parseProgressState } from '../engine/progress';
import type { QuestionProgressRecord, StudyProgressState, StudyStoreContextValue } from '../types';
import {
  emitPetReaction, getPetCheerText, getUnlockedPetBadges, PET_BADGE_META, PET_MISTAKE_TEXT,
} from '../utils/petCompanion';
import { playSound } from '../utils/sound';
import { loadTweaks } from '../utils/tweaks';
import {
  deriveSyncKey, getInitialSyncStatus, isDerivedSyncKey, pullProgress, pushProgress,
  SYNC_KEY_STORAGE_KEY, SYNC_PASSPHRASE_KEY,
} from './supabaseSync';

export const PROGRESS_STORAGE_KEY = 'cpp-study-web:progress:v1';
export const THEME_STORAGE_KEY = 'cpp-study-web:theme';
export const PENDING_MISTAKE_REDO_STORAGE_KEY = 'cpp-study-web:pending-mistake-redo';
export const DEFAULT_PROGRESS_STATE = createDefaultProgressState();
const SYNC_DELAY_MS = 1_200;
const SYNC_TIMEOUT_MS = 15_000;
const DRAFT_SAVE_DELAY_MS = 300;
const NO_ANSWER_TIMESTAMP = new Date(0).toISOString();
const LEGACY_BOOK_TIMESTAMP = new Date(1).toISOString();

function nextWrongEventId(now: string): string {
  const suffix = globalThis.crypto?.randomUUID?.().slice(0, 8) ?? Math.random().toString(36).slice(2, 10);
  return `${now}:${suffix}`;
}
type StoreControls = Omit<StudyStoreContextValue, 'state'>;
const ProgressContext = createContext<ReturnType<typeof createProgressStore> | null>(null);
const StoreControlsContext = createContext<StoreControls | null>(null);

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

function applyTheme(theme: StudyProgressState['theme']) {
  writeStorage(THEME_STORAGE_KEY, theme);
  if (typeof document === 'undefined') return;
  // Theme is applied on route entry and updates; skip the expensive style read when the DOM already matches.
  if (document.documentElement.dataset.theme === theme) return;
  document.documentElement.dataset.theme = theme;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (!metaTheme) return;
  const themeColor =
    getComputedStyle(document.documentElement).getPropertyValue('--theme-color').trim() ||
    (theme === 'dark' ? '#1F1E1B' : '#EEEDE9');
  metaTheme.setAttribute('content', themeColor);
}

function createProgressStore() {
  let state = loadProgress();
  let pending: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  const persist = () => {
    clearTimeout(pending);
    pending = undefined;
    writeStorage(PROGRESS_STORAGE_KEY, JSON.stringify(state));
  };
  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    initialize() {
      persist();
      applyTheme(state.theme);
    },
    flushDraft() {
      if (pending !== undefined) persist();
    },
    replace(value: StudyProgressState, isDraft = false) {
      const previousTheme = state.theme;
      state = value;
      if (isDraft) {
        clearTimeout(pending);
        pending = setTimeout(persist, DRAFT_SAVE_DELAY_MS);
      } else {
        persist();
        if (value.theme !== previousTheme) applyTheme(value.theme);
      }
      for (const listener of listeners) listener();
    },
  };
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

function sameIdList(a?: string[], b?: string[]): boolean {
  return Boolean(a && b && a.length === b.length && a.every((id, index) => id === b[index]));
}

function playCorrectTierSound(streak: number) {
  const tierIndex = Math.max(0, Math.min(streak - 1, 2));
  if (tierIndex >= 2) {
    playSound('streak');
  } else {
    playSound('correct', { stepIndex: tierIndex });
  }
}

function cheerPet() {
  const { pet } = loadTweaks();
  emitPetReaction({ mood: 'cheer', text: getPetCheerText(pet === 'off' ? 'crab' : pet) });
}

function wasMistake(record: QuestionProgressRecord | undefined, pendingRedo: boolean) {
  return pendingRedo || record?.status === 'mistake' || (
    record?.mistakeBook?.checked === true && record.wrongCount > 0 && record.status !== 'mastered'
  );
}

function announceSectionBadge(previous: string[], current: string[]) {
  const previousBadges = getUnlockedPetBadges(previous);
  const currentBadges = getUnlockedPetBadges(current);
  const unlocked = PET_BADGE_META.find(({ id }) => currentBadges.has(id) && !previousBadges.has(id));
  playSound(unlocked ? 'streak' : 'check');
  if (unlocked) emitPetReaction({ mood: 'cheer', text: `解锁 ${unlocked.shortLabel} 徽章!` });
}

function loadPendingMistakeRedos(): Set<string> {
  const raw = readStorage(PENDING_MISTAKE_REDO_STORAGE_KEY);
  if (!raw) return new Set();
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((item): item is string => typeof item === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function persistPendingMistakeRedos(ids: Set<string>): void {
  writeStorage(PENDING_MISTAKE_REDO_STORAGE_KEY, ids.size > 0 ? JSON.stringify([...ids]) : null);
}

const SYNC_UNAVAILABLE = { ok: false, message: '尚未配置云同步' };
const SYNC_DISCONNECTED = { ok: false, message: '尚未连接云同步' };

function retainedMistakeBook(record: QuestionProgressRecord) {
  if (record.mistakeBook) return record.mistakeBook;
  const checked = getMistakeBookStatus(record) !== undefined;
  return { checked, updatedAt: checked ? LEGACY_BOOK_TIMESTAMP : NO_ANSWER_TIMESTAMP };
}

export function StudyStoreProvider({ children }: { children: ReactNode }) {
  const [progress] = useState(createProgressStore);
  const [syncStatus, setSyncStatus] = useState(getInitialSyncStatus);
  const [passphraseSet, setPassphraseSet] = useState(false);
  const syncKey = useRef<string | null>(null);
  const connection = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const activeRequest = useRef<AbortController | null>(null);
  const correctStreak = useRef(0);
  const pendingMistakeRedoIds = useRef<Set<string> | null>(null);
  const streakQuestionIds = useRef(new Set<string>());

  const getPendingMistakeRedos = useCallback(() => {
    if (!pendingMistakeRedoIds.current) {
      pendingMistakeRedoIds.current = loadPendingMistakeRedos();
    }
    return pendingMistakeRedoIds.current;
  }, []);

  const resetStreak = useCallback(() => {
    correctStreak.current = 0;
    streakQuestionIds.current.clear();
  }, []);

  const resetCompanionTracking = useCallback(() => {
    resetStreak();
    const pendingRedos = getPendingMistakeRedos();
    pendingRedos.clear();
    persistPendingMistakeRedos(pendingRedos);
  }, [getPendingMistakeRedos, resetStreak]);

  const announceCorrect = useCallback((id: string, changed: boolean, mastered: boolean, conqueredMistake: boolean) => {
    if (changed && !mastered && !streakQuestionIds.current.has(id)) {
      streakQuestionIds.current.add(id);
      correctStreak.current += 1;
      playCorrectTierSound(correctStreak.current);
      if (conqueredMistake || correctStreak.current % 3 === 0) cheerPet();
    } else if (conqueredMistake) {
      playCorrectTierSound(Math.max(correctStreak.current, 1));
      cheerPet();
    } else if (changed) {
      playSound('check');
    }
  }, []);

  useEffect(() => {
    const { flushDraft } = progress;
    const saveWhenHidden = () => { if (document.hidden) flushDraft(); };
    window.addEventListener('beforeunload', flushDraft);
    window.addEventListener('pagehide', flushDraft);
    window.addEventListener('blur', flushDraft, true);
    document.addEventListener('visibilitychange', saveWhenHidden);
    progress.initialize();
    return () => {
      flushDraft();
      window.removeEventListener('beforeunload', flushDraft);
      window.removeEventListener('pagehide', flushDraft);
      window.removeEventListener('blur', flushDraft, true);
      document.removeEventListener('visibilitychange', saveWhenHidden);
    };
  }, [progress]);

  const syncNow = useCallback<StudyStoreContextValue['syncNow']>(() => {
    progress.flushDraft();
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
          const latest = progress.get();
          const merged = remote ? mergeProgressStates(latest, remote.state) : latest;
          const serialized = JSON.stringify(merged);
          if (remote && serialized !== JSON.stringify(latest)) progress.replace(merged);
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
  }, [progress]);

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

  const stopSync = useCallback(() => {
    ++connection.current;
    syncKey.current = null;
    activeRequest.current?.abort();
    clearTimeout(timer.current);
  }, []);

  const disconnectCloudSync = useCallback(() => {
    stopSync();
    writeStorage(SYNC_KEY_STORAGE_KEY, null);
    writeStorage(SYNC_PASSPHRASE_KEY, null);
    setPassphraseSet(false);
    setSyncStatus(getInitialSyncStatus());
  }, [stopSync]);

  useEffect(() => {
    if (!getInitialSyncStatus().configured) {
      writeStorage(SYNC_PASSPHRASE_KEY, null);
      return stopSync;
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

    return stopSync;
  }, [connectCloudSync, connectWithKey, stopSync]);

  const updateProgress = useCallback((
    update: (previous: StudyProgressState, now: string) => StudyProgressState, isDraft = false,
  ) => {
    const previous = progress.get();
    const updatedAt = nextTimestamp(previous.updatedAt);
    progress.replace({ ...update(previous, updatedAt), updatedAt }, isDraft);
    if (syncKey.current) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => { void syncNow(); }, SYNC_DELAY_MS);
    }
  }, [progress, syncNow]);

  const updateQuestion = useCallback((
    id: string, update: (record: QuestionProgressRecord, now: string) => Omit<QuestionProgressRecord, 'lastAnsweredAt'>,
    isDraft = false,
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
    }, isDraft);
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
    toggleSectionComplete: (id) => {
      const prev = progress.get();
      const checked = !prev.completedSectionIds.includes(id);
      updateProgress((previous, now) => ({
        ...previous,
        completedSectionIds: toggle(previous.completedSectionIds, id),
        toggleLog: { ...(previous.toggleLog ?? {}), [`section:${id}`]: { checked, updatedAt: now } },
      }));
      if (checked) announceSectionBadge(prev.completedSectionIds, progress.get().completedSectionIds);
    },
    markSectionComplete: (id) => {
      const prev = progress.get();
      const alreadyDone = prev.completedSectionIds.includes(id);
      updateProgress((previous, now) => ({
        ...previous,
        completedSectionIds: addOnce(previous.completedSectionIds, id),
        toggleLog: { ...(previous.toggleLog ?? {}), [`section:${id}`]: { checked: true, updatedAt: now } },
      }));
      if (!alreadyDone) announceSectionBadge(prev.completedSectionIds, progress.get().completedSectionIds);
    },
    toggleChecklistItem: (id) => {
      const checked = !progress.get().checklistDoneIds.includes(id);
      updateProgress((previous, now) => ({
        ...previous,
        checklistDoneIds: toggle(previous.checklistDoneIds, id),
        toggleLog: { ...(previous.toggleLog ?? {}), [`checklist:${id}`]: { checked, updatedAt: now } },
      }));
      if (checked) playSound('check');
    },
    markExerciseComplete: (id) => {
      const newlyDone = !progress.get().completedExerciseIds.includes(id);
      updateProgress((previous) => ({
        ...previous, completedExerciseIds: addOnce(previous.completedExerciseIds, id),
      }));
      if (newlyDone) playSound('check');
    },
    toggleRoadmapDay: (day) => {
      if (Number.isInteger(day) && day >= 1 && day <= 20) {
        const checked = !progress.get().completedDays.includes(day);
        updateProgress((previous, now) => ({
          ...previous,
          completedDays: toggle(previous.completedDays, day),
          toggleLog: { ...(previous.toggleLog ?? {}), [`day:${day}`]: { checked, updatedAt: now } },
        }));
        if (checked) playSound('check');
      }
    },
    recordChoiceAnswer: (question, selectedIndex, options) => {
      const { correct, recommendedStatus: status } = gradeChoiceQuestion(question, selectedIndex);
      if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex > 3) return { correct, status };
      const prevRecord = progress.get().questionRecords[question.id];
      const pendingRedos = getPendingMistakeRedos();
      const conqueredMistake = wasMistake(prevRecord, pendingRedos.has(question.id));
      const unchangedMastered = prevRecord?.status === 'mastered' && prevRecord.lastSelectedOption === selectedIndex;
      if (correct && pendingRedos.delete(question.id)) {
        persistPendingMistakeRedos(pendingRedos);
      }
      updateQuestion(question.id, (record, now) => ({
        ...record, mistakeBook: retainedMistakeBook(record),
        status, wrongCount: record.wrongCount + Number(!correct),
        ...(!correct ? { wrongEventIds: [...(record.wrongEventIds ?? []), nextWrongEventId(now)] } : {}),
        lastSelectedOption: selectedIndex,
      }));
      if (!options?.silent) {
        if (correct) announceCorrect(question.id, !unchangedMastered, prevRecord?.status === 'mastered', conqueredMistake);
        else {
          resetStreak();
          playSound('error');
          emitPetReaction({ mood: 'mistake', text: PET_MISTAKE_TEXT });
        }
      }
      return { correct, status };
    },
    saveCodingDraft: (id, lastDraft) => updateQuestion(id, (record) => ({ ...record, lastDraft }), true),
    recordCodingEvaluation: (question, checkedRubricIds, overrideStatus, options) => {
      const checked = new Set(checkedRubricIds);
      const scoredIds = question.rubric.filter(({ id }) => checked.has(id)).map(({ id }) => id);
      const result = scoreCodingRubric(question, scoredIds);
      const status = overrideStatus ?? result.recommendedStatus;
      const prevRecord = progress.get().questionRecords[question.id];
      const pendingRedos = getPendingMistakeRedos();
      const conqueredMistake = wasMistake(prevRecord, pendingRedos.has(question.id));
      const unchangedSave = prevRecord?.status === status && sameIdList(prevRecord?.checkedRubricIds, scoredIds);
      if (status === 'mastered' && pendingRedos.delete(question.id)) {
        persistPendingMistakeRedos(pendingRedos);
      }
      updateQuestion(question.id, (record, now) => {
        const shouldIncrement = status === 'mistake' && (options?.countAttempt ? true : record.checkedRubricIds === undefined);
        return {
          ...record, mistakeBook: retainedMistakeBook(record),
          status, checkedRubricIds: scoredIds,
          wrongCount: record.wrongCount + Number(shouldIncrement),
          ...(shouldIncrement ? { wrongEventIds: [...(record.wrongEventIds ?? []), nextWrongEventId(now)] } : {}),
        };
      });
      if (!options?.silent) {
        if (status === 'mastered') {
          announceCorrect(question.id, !unchangedSave, prevRecord?.status === 'mastered', conqueredMistake);
        } else if (status === 'mistake') {
          resetStreak();
          if (!unchangedSave) {
            playSound('error');
            emitPetReaction({ mood: 'mistake', text: PET_MISTAKE_TEXT });
          }
        } else if (!unchangedSave) {
          playSound('check');
        }
      }
      return result;
    },
    setQuestionStatus: (id, status) => {
      const pendingRedos = getPendingMistakeRedos();
      if (status === 'mastered') {
        if (pendingRedos.delete(id)) persistPendingMistakeRedos(pendingRedos);
      } else if (status === 'mistake') {
        resetStreak();
      }
      updateQuestion(id, (record) => ({
        ...record, mistakeBook: retainedMistakeBook(record), status,
      }));
    },
    resetQuestionAttempt: (id) => {
      const prev = progress.get().questionRecords[id];
      const pendingRedos = getPendingMistakeRedos();
      if (prev?.status === 'mistake') {
        pendingRedos.add(id);
        persistPendingMistakeRedos(pendingRedos);
      } else if (prev?.status === 'mastered' && pendingRedos.delete(id)) {
        persistPendingMistakeRedos(pendingRedos);
      }
      updateQuestion(id, (record) => ({
        status: 'unseen',
        wrongCount: record.wrongCount,
        ...(record.wrongEventIds ? { wrongEventIds: record.wrongEventIds } : {}),
        mistakeBook: retainedMistakeBook(record),
      }));
    },
    setMistakeBook: (id, checked, options) => {
      const prevRecord = progress.get().questionRecords[id];
      const wasInBook = prevRecord !== undefined && (
        getMistakeBookStatus(prevRecord) !== undefined || prevRecord.mistakeBook?.checked === true
      );
      updateProgress((previous, now) => ({
        ...previous,
        questionRecords: {
          ...previous.questionRecords,
          [id]: {
            ...(Object.hasOwn(previous.questionRecords, id) ? previous.questionRecords[id]
              : { status: 'unseen' as const, wrongCount: 0, lastAnsweredAt: NO_ANSWER_TIMESTAMP }),
            mistakeBook: { checked, updatedAt: now },
          },
        },
      }));
      if (!options?.silent && !checked && wasInBook) {
        playSound('streak');
        cheerPet();
      }
    },
    recordMockExamAttempt: (attempt) => {
      const submittedAt = nextTimestamp(progress.get().updatedAt);
      const suffix = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
      const entry = { ...attempt, id: attempt.paperId + ':' + submittedAt + ':' + suffix, submittedAt };
      updateProgress((previous) => ({
        ...previous, mockExamHistory: [entry, ...previous.mockExamHistory],
      }));
      if (attempt.totalPoints > 0 && attempt.totalEarned / attempt.totalPoints >= 0.6) {
        playSound('streak');
        cheerPet();
      } else {
        playSound('check');
      }
      return entry;
    },
    exportBackupJson: () => {
      progress.flushDraft();
      return serializeProgressBackup(progress.get());
    },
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
        resetCompanionTracking();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error instanceof SyntaxError ? '备份不是有效的 JSON'
          : error instanceof Error ? error.message : '备份格式无效' };
      }
    },
    resetProgress: () => {
      resetCompanionTracking();
      updateProgress(() => createDefaultProgressState());
    },
    connectCloudSync, disconnectCloudSync, syncNow,
  }), [updateProgress, updateQuestion, getPendingMistakeRedos, resetCompanionTracking, connectCloudSync, disconnectCloudSync, syncNow, progress, announceCorrect, resetStreak]);

  const controls = useMemo<StoreControls>(() => ({
    syncStatus, passphraseSet, ...actions,
  }), [syncStatus, passphraseSet, actions]);

  return (
    <ProgressContext.Provider value={progress}>
      <StoreControlsContext.Provider value={controls}>{children}</StoreControlsContext.Provider>
    </ProgressContext.Provider>
  );
}

function useProgressStore() {
  const progress = useContext(ProgressContext);
  if (!progress) throw new Error('useStudyStore ??? StudyStoreProvider ???');
  return progress;
}

export function useStudyProgress<T>(select: (state: StudyProgressState) => T): T {
  const progress = useProgressStore();
  const getSnapshot = useCallback(() => select(progress.get()), [progress, select]);
  return useSyncExternalStore(progress.subscribe, getSnapshot, getSnapshot);
}

export function useStudyStoreControls() {
  const controls = useContext(StoreControlsContext);
  if (!controls) throw new Error('useStudyStore ??? StudyStoreProvider ???');
  return controls;
}

export function useFlushDraftOnNavigation(locationKey: string) {
  const { flushDraft } = useProgressStore();
  useEffect(() => () => flushDraft(), [flushDraft, locationKey]);
}

const selectProgress = (state: StudyProgressState) => state;

export function useStudyStore(): StudyStoreContextValue {
  const state = useStudyProgress(selectProgress);
  const controls = useStudyStoreControls();
  return useMemo(() => ({ state, ...controls }), [state, controls]);
}
