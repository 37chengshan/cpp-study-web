function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      const k = String(key);
      return store.has(k) ? store.get(k)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(String(key));
    },
    setItem(key: string, value: string) {
      store.set(String(key), String(value));
    },
  };
}

/**
 * Node 22.12+/24 ships an experimental WebStorage stub that can shadow jsdom's
 * `localStorage` and throw on use. Verify a candidate round-trips before trusting it;
 * a real jsdom Storage stays in place so tests can still spy on `Storage.prototype`.
 */
function isUsableStorage(candidate: unknown): candidate is Storage {
  if (!candidate || typeof candidate !== 'object') return false;
  const storage = candidate as Storage;
  if (
    typeof storage.getItem !== 'function' ||
    typeof storage.setItem !== 'function' ||
    typeof storage.removeItem !== 'function' ||
    typeof storage.clear !== 'function'
  ) {
    return false;
  }
  const probeKey = '__storage_probe__';
  try {
    storage.setItem(probeKey, '1');
    const ok = storage.getItem(probeKey) === '1';
    storage.removeItem(probeKey);
    return ok;
  } catch {
    return false;
  }
}

function ensureCompliantStorage(name: 'localStorage' | 'sessionStorage') {
  let resolved: Storage | null = null;

  if (typeof window !== 'undefined') {
    try {
      const candidate = window[name];
      if (isUsableStorage(candidate)) resolved = candidate;
    } catch {
      // A half-initialized global WebStorage stub throws on access; fall through.
    }
  }
  if (!resolved) {
    try {
      const candidate = (globalThis as Record<string, unknown>)[name];
      if (isUsableStorage(candidate)) resolved = candidate;
    } catch {
      // See above.
    }
  }
  if (!resolved) resolved = createMemoryStorage();

  if ((globalThis as Record<string, unknown>)[name] !== resolved) {
    Object.defineProperty(globalThis, name, {
      value: resolved,
      configurable: true,
      writable: true,
    });
  }
  if (typeof window !== 'undefined' && window[name] !== resolved) {
    Object.defineProperty(window, name, {
      value: resolved,
      configurable: true,
      writable: true,
    });
  }
}

ensureCompliantStorage('localStorage');
ensureCompliantStorage('sessionStorage');
