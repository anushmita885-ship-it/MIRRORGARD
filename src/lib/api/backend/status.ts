/**
 * Connection status and endpoint discovery.
 *
 * The app calls GET /api/v1/health, then reads FastAPI's OpenAPI schema to find
 * out which of the contract's planned endpoints the server already has. Each
 * feature switches to the server as soon as its endpoint appears, without an
 * app update, and keeps working on the device until then.
 */
import { useSyncExternalStore } from "react";
import { API_PREFIX, getBackendUrl } from "./config";
import { BackendError } from "./client";
import { backend, type HttpMethod } from "./endpoints";

export type BackendStatus =
  | { state: "off" }
  | { state: "checking"; url: string }
  | {
      state: "online";
      url: string;
      message?: string;
      checkedAt: string;
      /** "METHOD /path/{}" keys, relative to /api/v1 */
      live: string[];
      /** Whether the OpenAPI schema could be read */
      schema: boolean;
    }
  | { state: "offline"; url: string; error: string; detail?: string; checkedAt: string };

type Listener = () => void;
const listeners = new Set<Listener>();
let status: BackendStatus = getBackendUrl() ? { state: "checking", url: getBackendUrl() } : { state: "off" };
let inflight: Promise<BackendStatus> | null = null;

function set(next: BackendStatus) {
  status = next;
  listeners.forEach((l) => l());
}

export const getBackendStatus = () => status;

export function useBackendStatus() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getBackendStatus,
    getBackendStatus,
  );
}

/** "/media/{media_id}" → "/media/{}" so FastAPI's own parameter names don't matter. */
const normalisePath = (p: string) => p.replace(/\{[^}]+\}/g, "{}").replace(/\/+$/, "") || "/";
const key = (method: string, path: string) => `${method.toUpperCase()} ${normalisePath(path)}`;

/** True when the connected server has this endpoint (path relative to /api/v1). */
export function isLive(method: HttpMethod, path: string) {
  return status.state === "online" && status.live.includes(key(method, path));
}

async function readSchemaPaths(url: string): Promise<string[] | null> {
  for (const candidate of [`${url}${API_PREFIX}/openapi.json`, `${url}/openapi.json`]) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(candidate, { headers: { Accept: "application/json" }, signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const schema = (await res.json()) as { paths?: Record<string, Record<string, unknown>> };
      if (!schema.paths) continue;
      const keys: string[] = [];
      for (const [path, ops] of Object.entries(schema.paths)) {
        const rel = path.startsWith(API_PREFIX) ? path.slice(API_PREFIX.length) || "/" : path;
        for (const method of Object.keys(ops)) {
          if (["get", "post", "put", "patch", "delete"].includes(method)) keys.push(key(method, rel));
        }
      }
      return keys;
    } catch {
      /* try the next location */
    }
  }
  return null;
}

/** Probes the configured server. Concurrent calls share one probe. */
export function checkBackend(): Promise<BackendStatus> {
  const url = getBackendUrl();
  if (!url) {
    set({ state: "off" });
    return Promise.resolve(status);
  }
  if (inflight) return inflight;
  set({ state: "checking", url });
  inflight = (async () => {
    try {
      const health = await backend.health(url);
      const paths = await readSchemaPaths(url);
      const live = new Set(paths ?? []);
      live.add(key("GET", "/health"));
      set({
        state: "online",
        url,
        message: health?.message,
        checkedAt: new Date().toISOString(),
        live: [...live],
        schema: paths !== null,
      });
    } catch (e) {
      const err = e instanceof BackendError ? e : new BackendError(0, (e as Error).message);
      set({ state: "offline", url, error: err.message, detail: err.detail, checkedAt: new Date().toISOString() });
    } finally {
      inflight = null;
    }
    return status;
  })();
  return inflight;
}

/** One-off test of an address the user typed, without saving it. */
export async function testBackendUrl(url: string) {
  const health = await backend.health(url);
  return health;
}
