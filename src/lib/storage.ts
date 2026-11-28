/**
 * Small synchronous key-value store on top of expo-sqlite/kv-store — the app's
 * equivalent of the website's localStorage. Values persist on this device only.
 * Subscribers are notified on writes so React can re-render via useSyncExternalStore.
 */
import Storage from "expo-sqlite/kv-store";

type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();

function emit(key: string) {
  listeners.get(key)?.forEach((l) => l());
}

export const kv = {
  get(key: string): string | null {
    try {
      return Storage.getItemSync(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    Storage.setItemSync(key, value);
    emit(key);
  },
  remove(key: string) {
    try {
      Storage.removeItemSync(key);
    } catch {
      /* already gone */
    }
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
