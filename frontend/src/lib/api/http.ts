/**
 * FastAPI implementation of the MIRRORGARD API.
 * Endpoints are documented in /frontend/API_CONTRACT.md.
 */
import type { MirrorgardApi } from "./contract";
import type { Session } from "./types";

const SESSION_KEY = "mg.session.v1";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function readSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function writeSession(session: Session | null) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
}

export function createHttpApi(baseUrl: string): MirrorgardApi {
  const base = baseUrl.replace(/\/$/, "");
  const urlCache = new Map<string, string>();

  async function raw(method: string, path: string, body?: unknown): Promise<Response> {
    const headers: Record<string, string> = {};
    const token = readSession()?.token;
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload: BodyInit | undefined;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    const res = await fetch(`${base}${path}`, { method, headers, body: payload });
    if (res.status === 401) {
      writeSession(null);
      if (typeof window !== "undefined" && !location.pathname.startsWith("/sign-in")) {
        // The API client lives outside React, so a full navigation is used to reset state after the session expires.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        location.assign("/sign-in");
      }
    }
    if (!res.ok) {
      let message = res.statusText;
      try {
        const data = await res.json();
        message = (data.detail as string) ?? (data.message as string) ?? message;
      } catch {
        /* not JSON */
      }
      throw new ApiError(res.status, message || "Request failed");
    }
    return res;
  }

  async function json<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await raw(method, path, body);
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  const qs = (params: Record<string, string | undefined> = {}) => {
    const entries = Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][];
    return entries.length ? `?${new URLSearchParams(entries).toString()}` : "";
  };

  function multipart(data: Record<string, unknown>, files: Record<string, File | undefined>) {
    const form = new FormData();
    form.append("data", JSON.stringify(data));
    for (const [k, f] of Object.entries(files)) if (f) form.append(k, f, f.name);
    return form;
  }

  return {
    mode: "http",

    auth: {
      getSession: readSession,
      async signIn(email, password) {
        const session = await json<Session>("POST", "/auth/sign-in", { email, password });
        writeSession(session);
        return session;
      },
      async signUp(input) {
        const session = await json<Session>("POST", "/auth/sign-up", input);
        writeSession(session);
        return session;
      },
      requestPasswordReset: (email) => json("POST", "/auth/password-reset", { email }),
      async signOut() {
        try {
          await json("POST", "/auth/sign-out");
        } finally {
          writeSession(null);
        }
      },
      async updateProfile(patch) {
        const user = await json<Session["user"]>("PATCH", "/me", patch);
        const s = readSession();
        if (s) writeSession({ ...s, user });
        return user;
      },
    },

    dashboard: {
      summary: () => json("GET", "/dashboard/summary"),
    },

    incidents: {
      list: () => json("GET", "/incidents"),
      get: (id) => json("GET", `/incidents/${id}`),
      create: (input) => json("POST", "/incidents", input),
      update: (id, patch) => json("PATCH", `/incidents/${id}`, patch),
      remove: (id) => json("DELETE", `/incidents/${id}`),
      timeline: (id) => json("GET", `/incidents/${id}/timeline`),
      addNote: (id, text) => json("POST", `/incidents/${id}/notes`, { text }),
      lineage: (id) => json("GET", `/incidents/${id}/lineage`),
      report: (id) => json("GET", `/incidents/${id}/report`),
      markReportExported: (id, evidenceIds) => json("POST", `/incidents/${id}/report/exported`, { evidenceIds }),
    },

    evidence: {
      list: (filter) => json("GET", `/evidence${qs(filter)}`),
      get: (id) => json("GET", `/evidence/${id}`),
      add: ({ file, ...data }) => json("POST", "/evidence", multipart(data, { file })),
      update: (id, patch) => json("PATCH", `/evidence/${id}`, patch),
      remove: (id) => json("DELETE", `/evidence/${id}`),
      analyse: (id, original) => json("POST", `/evidence/${id}/analyse`, { original }),
      compare: (a, b) => json("POST", "/compare", { a, b }),
      audit: (filter) => json("GET", `/audit${qs(filter)}`),
      logView: (id) => json("POST", `/evidence/${id}/views`),
      exportPackage: async (ids) => (await raw("POST", "/evidence/export", { ids })).blob(),
    },

    media: {
      list: () => json("GET", "/media"),
      get: (id) => json("GET", `/media/${id}`),
      async register({ file, ...data }) {
        if (data.storeCopy) return json("POST", "/media", multipart(data, { file }));
        // Fingerprint-only: hash on this device and send only the fingerprints — the file never leaves the browser.
        const { processMedia } = await import("@/lib/imaging/analyse");
        const { fingerprint, kind } = await processMedia(file);
        return json("POST", "/media/fingerprint-only", {
          ...data,
          kind,
          fingerprint,
          fileName: file.name,
          mimeType: file.type,
          size: file.size,
        });
      },
      update: (id, patch) => json("PATCH", `/media/${id}`, patch),
      remove: (id) => json("DELETE", `/media/${id}`),
    },

    consent: {
      list: (filter) => json("GET", `/consent${qs(filter)}`),
      append: (entry) => json("POST", "/consent", entry),
      verify: () => json("GET", "/consent/verify"),
    },

    lab: {
      analyse: (file, original) => json("POST", "/lab/analyse", multipart({}, { file, original })),
    },

    takedowns: {
      list: (filter) => json("GET", `/takedowns${qs(filter)}`),
      create: (input) => json("POST", "/takedowns", input),
      update: (id, patch) => json("PATCH", `/takedowns/${id}`, patch),
      remove: (id) => json("DELETE", `/takedowns/${id}`),
      platforms: () => json("GET", "/platforms"),
    },

    discovery: {
      scans: () => json("GET", "/discovery/scans"),
      results: (filter) => json("GET", `/discovery/results${qs(filter)}`),
      start: (mediaIds) => json("POST", "/discovery/scans", { mediaIds }),
      review: (resultId, status, incidentId) => json("PATCH", `/discovery/results/${resultId}`, { status, incidentId }),
    },

    recurrence: {
      checks: () => json("GET", "/recurrence/checks"),
      check: (file, sourceUrl) => json("POST", "/recurrence/checks", multipart({ sourceUrl }, { file })),
      resolve: (checkId, resolution) => json("POST", `/recurrence/checks/${checkId}/resolve`, resolution),
      identifiers: () => json("GET", "/recurrence/identifiers"),
      addIdentifier: (input) => json("POST", "/recurrence/identifiers", input),
    },

    protection: {
      partners: () => json("GET", "/protection/partners"),
      cases: () => json("GET", "/protection/cases"),
      recordCase: (input) => json("POST", "/protection/cases", input),
      removeCase: (id) => json("DELETE", `/protection/cases/${id}`),
    },

    resources: {
      list: () => json("GET", "/resources"),
    },

    assistant: {
      history: () => json("GET", "/assistant/messages"),
      send: (text) => json("POST", "/assistant/messages", { text }),
      clear: () => json("DELETE", "/assistant/messages"),
    },

    files: {
      async url(key) {
        const cached = urlCache.get(key);
        if (cached) return cached;
        const blob = await (await raw("GET", `/files/${encodeURIComponent(key)}`)).blob();
        const url = URL.createObjectURL(blob);
        urlCache.set(key, url);
        return url;
      },
    },

    account: {
      exportAll: async () => (await raw("GET", "/account/export")).blob(),
      async deleteAll() {
        await json("DELETE", "/account");
        writeSession(null);
      },
    },
  };
}
