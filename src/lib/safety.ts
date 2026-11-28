import { useSyncExternalStore } from "react";
import { Linking } from "react-native";
import { kv } from "@/lib/storage";

/**
 * Device-level safety preferences. Kept on this phone only, because they're
 * about the device the survivor is using (e.g. a shared phone).
 */
export interface SafetySettings {
  quickExitUrl: string;
  /** Shake the phone to quick-exit (the app's equivalent of the website's double-Esc) */
  shakeToExit: boolean;
  blurByDefault: boolean;
  contentWarnings: boolean;
  /** Hide the screen in the app switcher */
  hideInSwitcher: boolean;
  /** When the user agreed to evidence processing on this device */
  processingConsentAt?: string;
}

export const SAFETY_DEFAULTS: SafetySettings = {
  quickExitUrl: "https://www.google.com/search?q=weather+today",
  shakeToExit: true,
  blurByDefault: true,
  contentWarnings: true,
  hideInSwitcher: true,
};

const KEY = "mg.safety.v1";

let cachedRaw: string | null | undefined;
let cachedValue: SafetySettings = SAFETY_DEFAULTS;

function read(): SafetySettings {
  const raw = kv.get(KEY);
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

const subscribe = (cb: () => void) => kv.subscribe(KEY, cb);

export function getSafetySettings() {
  return read();
}

export function updateSafetySettings(patch: Partial<SafetySettings>) {
  kv.set(KEY, JSON.stringify({ ...read(), ...patch }));
}

export function useSafetySettings(): SafetySettings {
  return useSyncExternalStore(subscribe, read, read);
}

/* ── Session-scoped reveal memory: "don't ask again this session" ── */

let warned = false;

export function warnedThisSession() {
  return warned;
}

export function setWarnedThisSession() {
  warned = true;
}

/* ── Quick exit ── */

type CurtainListener = (shown: boolean) => void;
const curtainListeners = new Set<CurtainListener>();
let curtain = false;

export function subscribeCurtain(cb: CurtainListener) {
  curtainListeners.add(cb);
  return () => {
    curtainListeners.delete(cb);
  };
}

export function setCurtain(shown: boolean) {
  curtain = shown;
  curtainListeners.forEach((l) => l(shown));
}

export const isCurtainShown = () => curtain;

let exited = false;
/** True once after a quick exit, until the app is next opened. */
export function consumeQuickExit() {
  const was = exited;
  exited = false;
  return was;
}

/**
 * Quick exit: cover the screen immediately (so the app switcher shows nothing),
 * forget "don't ask again" choices, and open a neutral website.
 */
export function quickExit() {
  setCurtain(true);
  exited = true;
  warned = false;
  const { quickExitUrl } = getSafetySettings();
  Linking.openURL(quickExitUrl || SAFETY_DEFAULTS.quickExitUrl).catch(() => {
    Linking.openURL(SAFETY_DEFAULTS.quickExitUrl).catch(() => undefined);
  });
}
