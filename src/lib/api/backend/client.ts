/**
 * Low-level HTTP client for the MIRRORGARD FastAPI backend
 * (MIRRORGARD_BACKEND/docs/API_CONTRACT.md):
 *  - every path is under /api/v1
 *  - JSON bodies with snake_case fields; unknown fields are rejected (422)
 *  - errors are FastAPI's { "detail": "message" } or { "detail": [{ loc, msg }] }
 *    ({ "error", "detail" } is understood too)
 *  - a JWT bearer token from POST /auth/login, valid for `expires_in` seconds,
 *    with no refresh token: when it expires the user signs in to the server again
 */
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";
import { File } from "expo-file-system";
import type { LocalFile } from "@/lib/api/types";
import { secureKv } from "@/lib/secure-storage";
import { API_PREFIX, getBackendUrl } from "./config";
import type { TokenResponse, UserDto } from "./types";

export class BackendError extends Error {
  constructor(
    /** HTTP status, or 0 when the server couldn't be reached */
    public status: number,
    message: string,
    public detail?: string,
  ) {
    super(message);
    this.name = "BackendError";
  }
}

/** The server sends naive UTC timestamps ("2026-11-27T07:50:00.123456"). */
export function serverTime(value: string | null | undefined): string {
  if (!value) return new Date().toISOString();
  const hasZone = /[zZ]|[+-]\d\d:?\d\d$/.test(value);
  const d = new Date(hasZone ? value : `${value}Z`);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

/* ───────────── Server sign-in (kept in the keychain on phones) ───────────── */

export interface ServerSession {
  access_token: string;
  /** ISO time the token stops working */
  expires_at: string;
  user: Pick<UserDto, "id" | "email" | "display_name">;
}

const SESSION_KEY = "mg.backend.session.v2";
/** Leave a minute of slack so a request doesn't start with a token that expires mid-flight. */
const EXPIRY_SLACK_MS = 60_000;

let cachedRaw: string | null | undefined;
let cachedSession: ServerSession | null = null;

function readStored(): ServerSession | null {
  const raw = secureKv.get(SESSION_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedSession = raw ? (JSON.parse(raw) as ServerSession) : null;
    } catch {
      cachedSession = null;
    }
  }
  return cachedSession;
}

/** The stored sign-in, even if it has expired (to show who was signed in). */
export const getStoredServerSession = readStored;

/** The server sign-in, or null when there is none or it has expired. */
export function getServerSession(): ServerSession | null {
  const s = readStored();
  if (!s) return null;
  return new Date(s.expires_at).getTime() - EXPIRY_SLACK_MS > Date.now() ? s : null;
}

export function setServerSession(login: TokenResponse | null) {
  if (!login) {
    secureKv.remove(SESSION_KEY);
    return;
  }
  const session: ServerSession = {
    access_token: login.access_token,
    expires_at: new Date(Date.now() + login.expires_in * 1000).toISOString(),
    user: { id: String(login.user.id), email: login.user.email, display_name: login.user.display_name },
  };
  secureKv.set(SESSION_KEY, JSON.stringify(session));
}

export function updateServerSessionUser(user: UserDto) {
  const s = readStored();
  if (!s) return;
  secureKv.set(SESSION_KEY, JSON.stringify({ ...s, user: { id: String(user.id), email: user.email, display_name: user.display_name } }));
}

/** Re-renders when the stored sign-in changes. Use getServerSession() for validity. */
export function useServerSession() {
  return useSyncExternalStore((cb) => secureKv.subscribe(SESSION_KEY, cb), readStored, readStored);
}

/* ───────────── Requests ───────────── */

export interface RequestOptions {
  /** JSON body (send snake_case keys) */
  body?: unknown;
  /** multipart/form-data body, for file uploads */
  form?: FormData;
  /** Attach the bearer token (default true) */
  auth?: boolean;
  /** Query string parameters */
  query?: Record<string, string | number | undefined>;
  timeoutMs?: number;
  /** Override the configured base URL (used by the connection test) */
  baseUrl?: string;
}

export function endpointUrl(path: string, baseUrl = getBackendUrl()) {
  if (!baseUrl) throw new BackendError(0, "No server is set up.", "Add your MIRRORGARD server in You → MIRRORGARD server.");
  return `${baseUrl}${API_PREFIX}${path}`;
}

export async function request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const session = opts.auth === false ? null : getServerSession();
  if (opts.auth !== false && !session) {
    throw new BackendError(401, "Sign in to your MIRRORGARD server again.", "Your server sign-in has expired.");
  }
  if (session) headers.Authorization = `Bearer ${session.access_token}`;

  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }

  let url = endpointUrl(path, opts.baseUrl);
  const query = Object.entries(opts.query ?? {}).filter(([, v]) => v !== undefined);
  if (query.length) url += `?${query.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&")}`;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, opts.timeoutMs ?? 15_000);

  let res: Response;
  try {
    res = await fetch(url, { method, headers, body, signal: controller.signal });
  } catch (e) {
    throw new BackendError(
      0,
      timedOut ? "The server took too long to respond." : "Couldn't reach the server.",
      timedOut ? undefined : (e as Error).message,
    );
  } finally {
    clearTimeout(timer);
  }

  // An expired or revoked token: forget it so the app stops sending it.
  if (res.status === 401 && session) setServerSession(null);
  if (!res.ok) throw await toBackendError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new BackendError(res.status, "The server sent a response the app couldn't read.");
  }
}

async function toBackendError(res: Response): Promise<BackendError> {
  let message = defaultMessage(res.status, res.statusText);
  let detail: string | undefined;
  try {
    const data = (await res.json()) as { error?: unknown; detail?: unknown; message?: unknown };
    const error = typeof data.error === "string" ? data.error : typeof data.message === "string" ? data.message : undefined;
    if (typeof data.detail === "string") detail = data.detail;
    else if (Array.isArray(data.detail)) {
      // FastAPI validation errors: [{ loc: ["body", "password"], msg: "String should have at least 8 characters" }]
      detail = (data.detail as { loc?: unknown[]; msg?: string }[])
        .map((d) => {
          const field = Array.isArray(d.loc) ? d.loc.filter((p) => p !== "body").join(".") : "";
          const msg = (d.msg ?? "").replace(/^Value error, /, "");
          return field ? `${field.replace(/_/g, " ")}: ${msg}` : msg;
        })
        .filter(Boolean)
        .join("; ");
    }
    if (error) message = error;
    else if (detail) {
      message = detail;
      detail = undefined;
    }
  } catch {
    /* not JSON */
  }
  if (res.status === 429) {
    const wait = Number(res.headers.get("Retry-After"));
    if (wait > 0) detail = `Try again in ${wait >= 90 ? `${Math.ceil(wait / 60)} minutes` : `${wait} seconds`}.`;
  }
  return new BackendError(res.status, message, detail);
}

function defaultMessage(status: number, statusText: string) {
  switch (status) {
    case 400:
      return "The server couldn't accept that request.";
    case 401:
      return "Please sign in again.";
    case 403:
      return "You don't have access to that.";
    case 404:
      return "That wasn't found on the server.";
    case 409:
      return "That already exists.";
    case 413:
      return "That file is too large for the server (10 MB maximum).";
    case 415:
      return "The server only accepts JPEG, PNG and WebP images.";
    case 429:
      return "Too many attempts. Please wait a moment.";
    case 503:
      return "That service isn't set up on the server.";
    default:
      return status >= 500 ? "The server had a problem. Try again in a moment." : statusText || `Request failed (${status})`;
  }
}

/* ───────────── Multipart ───────────── */

/**
 * A file part that works with both fetch implementations on phones:
 *  - expo/fetch (the global fetch since Expo SDK 58) can't read React Native's
 *    { uri } parts ("Unsupported FormDataPart implementation"); it encodes any part
 *    with a bytes() method, taking the filename and Content-Type from name / type.
 *  - React Native's own fetch (EXPO_PUBLIC_USE_RN_FETCH=1) reads `uri`. `bytes` is
 *    non-enumerable so RN's FormData doesn't copy a function into the native request.
 */
type NativeFilePart = { uri: string; name: string; type: string; bytes?: () => Promise<Uint8Array> };
export type UploadFile = Pick<LocalFile, "uri" | "name" | "mimeType">;

function nativeFilePart(f: UploadFile): NativeFilePart {
  const part: NativeFilePart = { uri: f.uri, name: f.name, type: f.mimeType };
  Object.defineProperty(part, "bytes", { value: () => new File(f.uri).bytes(), enumerable: false });
  return part;
}

export async function formData(fields: Record<string, string | number | boolean | undefined | null>, files: Record<string, UploadFile | undefined> = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined && v !== null) form.append(k, String(v));
  }
  for (const [k, f] of Object.entries(files)) {
    if (!f) continue;
    if (Platform.OS === "web") {
      // Browsers need a real Blob; picked files are blob: or data: URLs.
      const blob = await (await fetch(f.uri)).blob();
      form.append(k, new Blob([blob], { type: f.mimeType }), f.name);
    } else {
      form.append(k, nativeFilePart(f) as unknown as Blob);
    }
  }
  return form;
}
