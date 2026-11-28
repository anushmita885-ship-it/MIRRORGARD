"use client";

import { useSyncExternalStore } from "react";

/**
 * Device-level safety preferences. Kept in this browser only, because they're
 * about the device the survivor is using (e.g. a shared phone).
 */
export interface SafetySettings {
  quickExitUrl: string;
  doubleEscape: boolean;
  blurByDefault: boolean;
  contentWarnings: boolean;
  /** When the user agreed to evidence processing on this device */
  processingConsentAt?: string;
}

export const SAFETY_DEFAULTS: SafetySettings = {
  quickExitUrl: "https://www.google.com/search?q=weather+today",
  doubleEscape: true,
  blurByDefault: true,
  contentWarnings: true,
};

const KEY = "mg.safety.v1";
const EVENT = "mg:safety";

let cachedRaw: string | null | undefined;
let cachedValue: SafetySettings = SAFETY_DEFAULTS;

function read(): SafetySettings {
  const raw = localStorage.getItem(KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedValue = raw ? { ...SAFETY_DEFAULTS, ...(JSON.parse(raw) as Partial<SafetySettings>) } : SAFETY_DEFAULTS;
    } catch {
      cachedValue = SAFETY_DEFAULTS;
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

export function getSafetySettings() {
  return typeof window === "undefined" ? SAFETY_DEFAULTS : read();
}

export function updateSafetySettings(patch: Partial<SafetySettings>) {
  localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch }));
  window.dispatchEvent(new Event(EVENT));
}

export function useSafetySettings(): SafetySettings {
  return useSyncExternalStore(subscribe, read, () => SAFETY_DEFAULTS);
}

/* ── Session-scoped reveal memory: "don't ask again this session" ── */

const SESSION_REVEAL_KEY = "mg.safety.warnedThisSession";

export function warnedThisSession() {
  try {
    return sessionStorage.getItem(SESSION_REVEAL_KEY) === "1";
  } catch {
    return false;
  }
}

export function setWarnedThisSession() {
  try {
    sessionStorage.setItem(SESSION_REVEAL_KEY, "1");
  } catch {
    /* ignore */
  }
}

/**
 * Quick exit: hide the page immediately, replace this history entry so Back
 * doesn't return here, and go to a neutral site.
 */
export function quickExit() {
  const { quickExitUrl } = getSafetySettings();
  try {
    document.body.style.visibility = "hidden";
    document.title = "New Tab";
    sessionStorage.clear();
  } catch {
    /* ignore */
  }
  window.location.replace(quickExitUrl || SAFETY_DEFAULTS.quickExitUrl);
}
