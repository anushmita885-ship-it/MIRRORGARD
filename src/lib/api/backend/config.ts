/**
 * Where the FastAPI backend lives. Set EXPO_PUBLIC_API_BASE_URL in .env, or
 * change it in the app (You → Server connection) — handy on a physical phone,
 * where you need your computer's LAN IP rather than localhost.
 */
import { useSyncExternalStore } from "react";
import { kv } from "@/lib/storage";

/** Every endpoint in API_CONTRACT.md is versioned under this prefix. */
export const API_PREFIX = "/api/v1";

const URL_KEY = "mg.backend.url.v1";
const PREFS_KEY = "mg.backend.prefs.v1";

export const ENV_BACKEND_URL = normaliseBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL ?? "");

/** "192.168.1.42:8000/api/v1/" → "http://192.168.1.42:8000" */
export function normaliseBaseUrl(raw: string) {
  let url = raw.trim();
  if (!url) return "";
  if (!/^https?:\/\//i.test(url)) url = `http://${url}`;
  url = url.replace(/\/+$/, "");
  if (url.toLowerCase().endsWith(API_PREFIX)) url = url.slice(0, -API_PREFIX.length);
  return url.replace(/\/+$/, "");
}

/** "" means no backend: the app runs fully on the device. */
export function getBackendUrl(): string {
  const stored = kv.get(URL_KEY);
  return stored === null ? ENV_BACKEND_URL : stored;
}

export function setBackendUrl(url: string) {
  kv.set(URL_KEY, normaliseBaseUrl(url));
}

/** Forget the in-app override and use EXPO_PUBLIC_API_BASE_URL again. */
export function resetBackendUrl() {
  kv.remove(URL_KEY);
}

export function useBackendUrl() {
  return useSyncExternalStore((cb) => kv.subscribe(URL_KEY, cb), getBackendUrl, getBackendUrl);
}

/* ── What the user allows the app to send to their MIRRORGARD server ── */

export interface BackendPrefs {
  /** Case, takedown and consent records, and photo fingerprints (never the photos) */
  syncRecords: boolean;
  /** Upload images for server-side AI analysis */
  serverAnalysis: boolean;
}

const PREF_DEFAULTS: BackendPrefs = { syncRecords: true, serverAnalysis: false };

let cachedRaw: string | null | undefined;
let cachedPrefs: BackendPrefs = PREF_DEFAULTS;

export function getBackendPrefs(): BackendPrefs {
  const raw = kv.get(PREFS_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedPrefs = raw ? { ...PREF_DEFAULTS, ...(JSON.parse(raw) as Partial<BackendPrefs>) } : PREF_DEFAULTS;
    } catch {
      cachedPrefs = PREF_DEFAULTS;
    }
  }
  return cachedPrefs;
}

export function updateBackendPrefs(patch: Partial<BackendPrefs>) {
  kv.set(PREFS_KEY, JSON.stringify({ ...getBackendPrefs(), ...patch }));
}

export function useBackendPrefs() {
  return useSyncExternalStore((cb) => kv.subscribe(PREFS_KEY, cb), getBackendPrefs, getBackendPrefs);
}
