/**
 * Small synchronous store for secrets (the server sign-in token), backed by
 * expo-secure-store: the iOS Keychain / Android Keystore. Same shape as `kv`
 * so callers can subscribe with useSyncExternalStore. Web uses
 * secure-storage.web.ts instead, because SecureStore has no web support.
 */
import * as SecureStore from "expo-secure-store";

type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();
const cache = new Map<string, string | null>();

function emit(key: string) {
  listeners.get(key)?.forEach((l) => l());
}

export const secureKv = {
  get(key: string): string | null {
    if (cache.has(key)) return cache.get(key) ?? null;
    let value: string | null = null;
    try {
      value = SecureStore.getItem(key);
    } catch {
      value = null;
    }
    cache.set(key, value);
    return value;
  },
  set(key: string, value: string) {
    cache.set(key, value);
    try {
      SecureStore.setItem(key, value);
    } catch (e) {
      console.warn("[mirrorgard] couldn't save to secure storage", (e as Error).message);
    }
    emit(key);
  },
  remove(key: string) {
    cache.set(key, null);
    SecureStore.deleteItemAsync(key).catch(() => undefined);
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
