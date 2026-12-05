import type {
  ExportEnvelope, MockExamAttempt, QuestionProgressRecord, StudyProgressState, ToggleTombstoneEntry,
} from '../types';

const SCHEMA = 'cpp-study-web-backup';
const VERSION = 1;
const EPOCH = '1970-01-01T00:00:00.000Z';
const LEGACY_BOOK_TIMESTAMP = new Date(1).toISOString();

export const FIXED_EXAM_DATE = '2026-12-22';
export const FIXED_EXAM_TARGET_ISO = '2026-12-22T19:00:00+08:00';

export interface ExamCountdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  expired: boolean;
  targetDateText: '2026-12-22 19:00 (北京时间)';
}

export function getExamCountdown(now = new Date(), targetIso = FIXED_EXAM_TARGET_ISO): ExamCountdown {
  const remaining = Date.parse(targetIso) - now.getTime();
  const totalMs = Number.isFinite(remaining) ? Math.max(0, remaining) : 0;
  const totalSeconds = Math.ceil(totalMs / 1000);
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor(totalSeconds / 3_600) % 24,
    minutes: Math.floor(totalSeconds / 60) % 60,
    seconds: totalSeconds % 60,
    totalMs,
    expired: totalMs === 0,
    targetDateText: '2026-12-22 19:00 (北京时间)',
  };
}

function utcCalendarDay(iso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return NaN;
  const date = new Date(iso + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === iso ? +date : NaN;
}

function localIsoDate(date: Date): string {
  return [String(date.getFullYear()).padStart(4, '0'), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0')).join('-');
}

export function isExamDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(utcCalendarDay(value));
}

export function getDaysUntilExam(examDateIso: string, now = new Date()): number {
  const days = (utcCalendarDay(examDateIso) - utcCalendarDay(localIsoDate(now))) / 86_400_000;
  return Number.isFinite(days) ? Math.max(0, days) : 0;
}

export function createDefaultProgressState(): StudyProgressState {
  return {
    version: VERSION,
    updatedAt: EPOCH,
    examDate: FIXED_EXAM_DATE,
    theme: 'light',
    closedBookMode: false,
    completedSectionIds: [],
    checklistDoneIds: [],
    completedExerciseIds: [],
    completedDays: [],
    questionRecords: {},
    mockExamHistory: [],
  };
}

type Fields = Record<string, unknown>;
type Guard<T> = (value: unknown) => value is T;

function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireObject(value: unknown, field: string): Fields {
  if (!isObject(value)) throw new Error(field + ' 必须是对象');
  return value;
}

function read<T>(object: Fields, field: string, guard: Guard<T>): T {
  const value = object[field];
  if (!guard(value)) throw new Error(field + ' 格式无效');
  return value;
}

function withDefault<T>(object: Fields, field: string, guard: Guard<T>, fallback: T): T {
  return Object.hasOwn(object, field) ? read(object, field, guard) : fallback;
}

const isString = (value: unknown): value is string => typeof value === 'string';
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isOption = (value: unknown): value is number => isCount(value) && value < 4;
const isDay = (value: unknown): value is number => isCount(value) && value >= 1 && value <= 20;
const isTheme = (value: unknown): value is StudyProgressState['theme'] =>
  value === 'light' || value === 'dark';
const isStatus = (value: unknown): value is QuestionProgressRecord['status'] =>
  value === 'unseen' || value === 'mastered' || value === 'mistake' || value === 'review';
const isVersion = (value: unknown): value is 1 => value === VERSION;
const isTimestamp = (value: unknown): value is string =>
  isString(value) &&
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
  isExamDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isString);
const isDayList = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every(isDay);

function readRecord(value: unknown): QuestionProgressRecord {
  const record = requireObject(value, 'questionRecords 条目');
  return {
    status: read(record, 'status', isStatus),
    wrongCount: read(record, 'wrongCount', isCount),
    lastAnsweredAt: read(record, 'lastAnsweredAt', isTimestamp),
    ...(Object.hasOwn(record, 'wrongEventIds')
      ? { wrongEventIds: read(record, 'wrongEventIds', isStringList) } : {}),
    ...(Object.hasOwn(record, 'lastSelectedOption')
      ? { lastSelectedOption: read(record, 'lastSelectedOption', isOption) } : {}),
    ...(Object.hasOwn(record, 'lastDraft')
      ? { lastDraft: read(record, 'lastDraft', isString) } : {}),
    ...(Object.hasOwn(record, 'checkedRubricIds')
      ? { checkedRubricIds: read(record, 'checkedRubricIds', isStringList) } : {}),
    ...(Object.hasOwn(record, 'mistakeBook')
      ? { mistakeBook: readToggleEntry(record.mistakeBook) } : {}),
  };
}

function readAttempt(value: unknown): MockExamAttempt {
  const attempt = requireObject(value, 'mockExamHistory 条目');
  return {
    id: read(attempt, 'id', isString),
    paperId: read(attempt, 'paperId', isString),
    submittedAt: read(attempt, 'submittedAt', isTimestamp),
    elapsedSeconds: read(attempt, 'elapsedSeconds', isCount),
    choiceEarned: read(attempt, 'choiceEarned', isCount),
    choiceTotal: read(attempt, 'choiceTotal', isCount),
    codingEarned: read(attempt, 'codingEarned', isCount),
    codingTotal: read(attempt, 'codingTotal', isCount),
    totalEarned: read(attempt, 'totalEarned', isCount),
    totalPoints: read(attempt, 'totalPoints', isCount),
    mistakeQuestionIds: read(attempt, 'mistakeQuestionIds', isStringList),
  };
}

function readToggleEntry(value: unknown): ToggleTombstoneEntry {
  const entry = requireObject(value, 'toggleLog 条目');
  return {
    checked: read(entry, 'checked', isBoolean),
    updatedAt: read(entry, 'updatedAt', isTimestamp),
  };
}

export function parseProgressState(value: unknown): StudyProgressState {
  const state = requireObject(value, 'state');
  const defaults = createDefaultProgressState();
  const records = withDefault(state, 'questionRecords', isObject, {});
  const attempts = withDefault(state, 'mockExamHistory', Array.isArray, []);
  const hasToggleLog = Object.hasOwn(state, 'toggleLog');
  const rawToggleLog = hasToggleLog ? requireObject(state.toggleLog, 'toggleLog') : undefined;
  return {
    version: withDefault(state, 'version', isVersion, VERSION),
    updatedAt: withDefault(state, 'updatedAt', isTimestamp, defaults.updatedAt),
    examDate: withDefault(state, 'examDate', isExamDate, defaults.examDate),
    theme: withDefault(state, 'theme', isTheme, defaults.theme),
    closedBookMode: withDefault(state, 'closedBookMode', isBoolean, defaults.closedBookMode),
    ...(Object.hasOwn(state, 'lastVisitedPath')
      ? { lastVisitedPath: read(state, 'lastVisitedPath', isString) } : {}),
    completedSectionIds: withDefault(state, 'completedSectionIds', isStringList, []),
    checklistDoneIds: withDefault(state, 'checklistDoneIds', isStringList, []),
    completedExerciseIds: withDefault(state, 'completedExerciseIds', isStringList, []),
    completedDays: withDefault(state, 'completedDays', isDayList, []),
    ...(rawToggleLog
      ? {
          toggleLog: Object.fromEntries(
            Object.entries(rawToggleLog).map(([k, entry]) => [k, readToggleEntry(entry)])
          ),
        }
      : {}),
    questionRecords: Object.fromEntries(Object.entries(records).map(([id, record]) => [id, readRecord(record)])),
    mockExamHistory: attempts.map(readAttempt),
  };
}

export function serializeProgressBackup(state: StudyProgressState): string {
  const envelope: ExportEnvelope = {
    schema: SCHEMA, version: VERSION, exportedAt: new Date().toISOString(),
    state: parseProgressState(state),
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseProgressBackup(raw: string): StudyProgressState {
  const envelope = requireObject(JSON.parse(raw), '备份');
  if (envelope.schema !== SCHEMA || envelope.version !== VERSION) {
    throw new Error('备份格式或版本不受支持');
  }
  read(envelope, 'exportedAt', isTimestamp);
  return parseProgressState(envelope.state);
}

function compareTimes(a: string, b: string): number {
  return Date.parse(a) - Date.parse(b);
}

function pickLaterToggle(a: ToggleTombstoneEntry, b: ToggleTombstoneEntry): ToggleTombstoneEntry {
  const diff = compareTimes(b.updatedAt, a.updatedAt);
  if (diff > 0) return b;
  if (diff < 0) return a;
  return a.checked ? a : b;
}

function effectiveMistakeBook(record: QuestionProgressRecord): ToggleTombstoneEntry | undefined {
  if (record.mistakeBook) return record.mistakeBook;
  if (record.status === 'mistake' || record.status === 'review') {
    return { checked: true, updatedAt: LEGACY_BOOK_TIMESTAMP };
  }
  return undefined;
}

export function mergeProgressStates(local: StudyProgressState, remote: StudyProgressState): StudyProgressState {
  // 同一毫秒内保留正在使用的设备上的内容。
  const latest = compareTimes(remote.updatedAt, local.updatedAt) > 0 ? remote : local;
  const records = new Map(Object.entries(local.questionRecords));
  for (const [id, incoming] of Object.entries(remote.questionRecords)) {
    const previous = records.get(id);
    if (!previous) {
      records.set(id, incoming);
      continue;
    }
    const newer = compareTimes(incoming.lastAnsweredAt, previous.lastAnsweredAt) > 0 ? incoming : previous;
    const prevBook = effectiveMistakeBook(previous);
    const incBook = effectiveMistakeBook(incoming);
    const hasExplicitBook = Boolean(previous.mistakeBook || incoming.mistakeBook);
    const mistakeBook = hasExplicitBook
      ? (prevBook && incBook ? pickLaterToggle(prevBook, incBook) : (prevBook ?? incBook))
      : undefined;
    const prevEvents = previous.wrongEventIds ?? [];
    const incEvents = incoming.wrongEventIds ?? [];
    const hasEvents = prevEvents.length > 0 || incEvents.length > 0;
    const wrongEventIds = hasEvents ? [...new Set([...prevEvents, ...incEvents])].sort() : undefined;
    const legacyPrev = Math.max(0, previous.wrongCount - prevEvents.length);
    const legacyInc = Math.max(0, incoming.wrongCount - incEvents.length);
    const wrongCount = Math.max(legacyPrev, legacyInc) + (wrongEventIds?.length ?? 0);
    records.set(id, {
      ...newer,
      wrongCount,
      ...(wrongEventIds ? { wrongEventIds } : {}),
      ...(mistakeBook ? { mistakeBook } : {}),
    });
  }

  const attempts = new Map<string, MockExamAttempt>();
  for (const attempt of [...local.mockExamHistory, ...remote.mockExamHistory]) {
    const previous = attempts.get(attempt.id);
    if (!previous || compareTimes(attempt.submittedAt, previous.submittedAt) > 0) {
      attempts.set(attempt.id, attempt);
    }
  }

  const mergedLog = new Map<string, ToggleTombstoneEntry>();
  if (local.toggleLog) {
    for (const [key, entry] of Object.entries(local.toggleLog)) {
      mergedLog.set(key, entry);
    }
  }
  if (remote.toggleLog) {
    for (const [key, entry] of Object.entries(remote.toggleLog)) {
      const prev = mergedLog.get(key);
      mergedLog.set(key, prev ? pickLaterToggle(prev, entry) : entry);
    }
  }

  const sectionSet = new Set([...local.completedSectionIds, ...remote.completedSectionIds]);
  const checklistSet = new Set([...local.checklistDoneIds, ...remote.checklistDoneIds]);
  const daySet = new Set([...local.completedDays, ...remote.completedDays]);

  for (const [key, entry] of mergedLog.entries()) {
    if (key.startsWith('section:')) {
      const id = key.slice(8);
      if (entry.checked) sectionSet.add(id);
      else sectionSet.delete(id);
    } else if (key.startsWith('checklist:')) {
      const id = key.slice(10);
      if (entry.checked) checklistSet.add(id);
      else checklistSet.delete(id);
    } else if (key.startsWith('day:')) {
      const day = Number(key.slice(4));
      if (Number.isInteger(day) && day >= 1 && day <= 20) {
        if (entry.checked) daySet.add(day);
        else daySet.delete(day);
      }
    }
  }

  return {
    ...latest,
    completedSectionIds: [...sectionSet],
    checklistDoneIds: [...checklistSet],
    completedExerciseIds: [...new Set([...local.completedExerciseIds, ...remote.completedExerciseIds])],
    completedDays: [...daySet].sort((a, b) => a - b),
    ...(mergedLog.size > 0 ? { toggleLog: Object.fromEntries(mergedLog) } : {}),
    questionRecords: Object.fromEntries(records),
    mockExamHistory: [...attempts.values()].sort(
      (a, b) => compareTimes(b.submittedAt, a.submittedAt) || a.id.localeCompare(b.id),
    ),
  };
}
