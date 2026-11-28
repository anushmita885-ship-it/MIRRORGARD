import { useSyncExternalStore } from "react";
import type { Session } from "@/lib/api/types";
import { kv } from "@/lib/storage";

const KEY = "mg.session.v1";

let cachedRaw: string | null | undefined;
let cachedValue: Session | null = null;

function read(): Session | null {
  const raw = kv.get(KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedValue = raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      cachedValue = null;
    }
  }
  return cachedValue;
}

const subscribe = (cb: () => void) => kv.subscribe(KEY, cb);

/**
 * Kept for parity with the website. The key-value store already notifies
 * subscribers on every write, so there is nothing extra to do here.
 */
export function notifySessionChanged() {}

/** `null` when signed out. */
export function useSession(): Session | null {
  return useSyncExternalStore(subscribe, read, read);
}

export const getSession = read;
