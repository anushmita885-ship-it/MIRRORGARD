"use client";

import { useSyncExternalStore } from "react";
import type { Session } from "@/lib/api/types";

const KEY = "mg.session.v1";
const EVENT = "mg:session";

let cachedRaw: string | null | undefined;
let cachedValue: Session | null = null;

function read(): Session | null {
  const raw = localStorage.getItem(KEY);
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

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Call after anything that changes the stored session. */
export function notifySessionChanged() {
  window.dispatchEvent(new Event(EVENT));
}

/** `undefined` while rendering on the server, `null` when signed out. */
export function useSession(): Session | null | undefined {
  return useSyncExternalStore(subscribe, read, () => undefined);
}
