/**
 * Web version of the key-value store (used only for `expo start --web`
 * previews). expo-sqlite's synchronous API needs cross-origin isolation on the
 * web, so the browser's localStorage stands in. Same API as storage.ts.
 */
type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();
const memory = new Map<string, string>();

function emit(key: string) {
  listeners.get(key)?.forEach((l) => l());
}

function store(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export const kv = {
  get(key: string): string | null {
    const s = store();
    if (!s) return memory.get(key) ?? null;
    try {
      return s.getItem(key);
    } catch {
      return memory.get(key) ?? null;
    }
  },
  set(key: string, value: string) {
    try {
      const s = store();
      if (s) s.setItem(key, value);
      else memory.set(key, value);
    } catch {
      memory.set(key, value);
    }
    emit(key);
  },
  remove(key: string) {
    try {
      store()?.removeItem(key);
    } catch {
      /* ignore */
    }
    memory.delete(key);
    emit(key);
  },
  subscribe(key: string, cb: Listener) {
    let set = listeners.get(key);
    if (!set) listeners.set(key, (set = new Set()));
    set.add(cb);
    return () => {
      set!.delete(cb);
    };
  },
};

export function readJSON<T>(key: string, fallback: T): T {
  const raw = kv.get(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown) {
  kv.set(key, JSON.stringify(value));
}
