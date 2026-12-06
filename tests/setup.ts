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

function hasWorkingStorage(candidate: unknown): candidate is Storage {
  if (!candidate || typeof candidate !== 'object') return false;
  const storage = candidate as Storage;
  return (
    typeof storage.getItem === 'function' &&
    typeof storage.setItem === 'function' &&
    typeof storage.removeItem === 'function' &&
    typeof storage.clear === 'function'
  );
}

function ensureCompliantStorage(name: 'localStorage' | 'sessionStorage') {
  const globalDesc = Object.getOwnPropertyDescriptor(globalThis, name);
  const winDesc = typeof window !== 'undefined' ? Object.getOwnPropertyDescriptor(window, name) : undefined;

  let current: unknown;
  // Avoid invoking Node 22+ lazy experimental WebStorage getter when --localstorage-file is unset.
  if (winDesc && 'value' in winDesc && hasWorkingStorage(winDesc.value)) {
    current = winDesc.value;
  } else if (globalDesc && 'value' in globalDesc && hasWorkingStorage(globalDesc.value)) {
    current = globalDesc.value;
  }

  const resolved = hasWorkingStorage(current) ? current : createMemoryStorage();

  Object.defineProperty(globalThis, name, {
    value: resolved,
    configurable: true,
    writable: true,
  });
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, name, {
      value: resolved,
      configurable: true,
      writable: true,
    });
  }
}

ensureCompliantStorage('localStorage');
ensureCompliantStorage('sessionStorage');
