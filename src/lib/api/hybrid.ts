/**
 * The API the UI uses: on-device first, with the MIRRORGARD FastAPI backend
 * (MIRRORGARD_BACKEND/docs/API_CONTRACT.md) plugged in per feature as soon as
 * the server's OpenAPI schema lists the endpoint.
 *
 *  - Account: POST /auth/register, POST /auth/login, PATCH /users/me. The JWT
 *    lives in the keychain (expo-secure-store) and lasts `expires_in` seconds;
 *    after that the user signs in to the server again (You → MIRRORGARD server).
 *  - Cases sync both ways with /incidents (if "Sync with server" is on): new
 *    cases and edits are pushed, cases made elsewhere are brought in, and status
 *    changes made elsewhere are applied here.
 *  - Image checks add the server's AI-generation, face-manipulation and
 *    forensic results (if "Server analysis" is on): the image is uploaded
 *    privately with POST /integrity/upload, then POST /analysis { image_id }.
 *  - Exposure scans use the server's reverse image search (/image-trace) when
 *    a provider is configured and the user consents to that scan.
 *
 * Everything else keeps running on the device.
 */
import { useSyncExternalStore } from "react";
import { blobFile } from "@/lib/files";
import type { ItemRef, LabResult, MirrorgardApi } from "./contract";
import {
  BackendError,
  backend,
  bindSyncAccount,
  forgetSync,
  getBackendPrefs,
  getServerSession,
  getStoredServerSession,
  getSync,
  isLive,
  isRemoteDeleted,
  localIdOf,
  markRemoteDeleted,
  mirror,
  pendingCreates,
  pendingEdits,
  remoteDeletions,
  remoteIdOf,
  serverTime,
  setServerSession,
  setSync,
  updateServerSessionUser,
  type AnalysisDto,
  type AnalysisIndicatorDto,
  type DetectorSectionDto,
  type HttpMethod,
  type ImageTraceProviderDto,
  type IncidentDto,
  type IncidentUpdateRequest,
  type RemoteId,
  type ServerIncidentStatus,
  type ServerIncidentType,
  type TraceReviewStatus,
  type UploadFile,
} from "./backend";
import { createMockApi, importExposureScan, openVerifiedWorkspace, startVerifiedWorkspace } from "./mock";
import { addTimeline, load, mutate, now, readSession, uid } from "./mock/store";
import type {
  AbuseType,
  DiscoveryStatus,
  Incident,
  IncidentPatch,
  IncidentStatus,
  Indicator,
  IndicatorStrength,
  IntegrityReport,
  LocalFile,
  MinorInvolved,
  Relationship,
  User,
} from "./types";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ───────────── Gates ───────────── */

const signedIn = () => getServerSession() !== null;
const syncOn = () => getBackendPrefs().syncRecords && signedIn();
const canSync = (method: HttpMethod, path: string) => syncOn() && isLive(method, path);
/** Signed in to a server (even if the sign-in or the connection lapsed): changes are kept for the next sync. */
const queueOn = () => getBackendPrefs().syncRecords && getStoredServerSession() !== null;
const WAITING = "Waiting for the server";

/* ───────────── Sync status, for the UI ───────────── */

export interface ServerSyncStatus {
  running: boolean;
  lastSyncedAt?: string;
  error?: string;
}

let syncStatus: ServerSyncStatus = { running: false };
const statusListeners = new Set<() => void>();
const changeListeners = new Set<() => void>();

function setSyncStatus(next: Partial<ServerSyncStatus>) {
  syncStatus = { ...syncStatus, ...next };
  statusListeners.forEach((l) => l());
}

export function useServerSyncStatus() {
  return useSyncExternalStore(
    (cb) => {
      statusListeners.add(cb);
      return () => statusListeners.delete(cb);
    },
    () => syncStatus,
    () => syncStatus,
  );
}

/** Called when data arrived from the server, so screens can refresh. */
export function onServerChange(cb: () => void) {
  changeListeners.add(cb);
  return () => {
    changeListeners.delete(cb);
  };
}

/* ───────────── Account ───────────── */

async function startServerSession(email: string, password: string) {
  const login = await backend.auth.login({ email: email.trim(), password });
  setServerSession(login);
  bindSyncAccount(String(login.user.id));
  return login;
}

function localEmail() {
  const session = readSession();
  if (!session) throw new Error("Sign in to the app first.");
  return session.user.email;
}

/** Signs this phone's account in to the server again (e.g. after the token expired). */
export async function signInToServer(password: string) {
  if (!isLive("POST", "/auth/login")) throw new BackendError(0, "Your server doesn't offer sign-in yet.");
  const login = await startServerSession(localEmail(), password);
  void syncWithServer({ force: true });
  return login.user;
}

/** Creates a server account for this phone's account (if it was made before the server was connected). */
export async function createServerAccount(password: string) {
  if (!isLive("POST", "/auth/register")) throw new BackendError(0, "Your server doesn't offer sign-up yet.");
  const session = readSession();
  await backend.auth.register({ email: localEmail(), password, display_name: session?.user.name.trim() || null });
  return signInToServer(password);
}

export function signOutOfServer() {
  setServerSession(null);
}

/* ───────────── Cases ↔ /incidents ───────────── */

/** Most specific first: the server stores a single type, the full list goes in the description. */
const TO_SERVER_TYPE: [AbuseType, ServerIncidentType][] = [
  ["sextortion", "blackmail"],
  ["deepfake", "deepfake_suspected"],
  ["impersonation", "impersonation"],
  ["nonconsensual_sharing", "image_misuse"],
  ["manipulated", "image_misuse"],
  ["harassment", "harassment"],
];
const FROM_SERVER_TYPE: Record<ServerIncidentType, AbuseType> = {
  blackmail: "sextortion",
  deepfake_suspected: "deepfake",
  impersonation: "impersonation",
  image_misuse: "nonconsensual_sharing",
  harassment: "harassment",
  other: "other",
};
const TO_SERVER_STATUS: Record<IncidentStatus, ServerIncidentStatus> = { open: "open", monitoring: "reviewing", resolved: "resolved" };
const FROM_SERVER_STATUS: Record<ServerIncidentStatus, IncidentStatus> = { open: "open", reviewing: "monitoring", resolved: "resolved", closed: "resolved" };
const STATUS_TITLE: Record<IncidentStatus, string> = { open: "Reopened", monitoring: "Moved to monitoring", resolved: "Marked as resolved" };

const ABUSE_TYPES = new Set<AbuseType>(["deepfake", "manipulated", "nonconsensual_sharing", "sextortion", "impersonation", "harassment", "other"]);
const MINOR = new Set<MinorInvolved>(["no", "yes", "unsure"]);

const TITLE_MAX = 200;
const DESCRIPTION_MAX = 5000;
/** Marks the details the app adds below the user's account, so another device can read them back. */
const TRAILER = "\n\n---\nRecorded with the MIRRORGARD app";

function toServerType(types: AbuseType[]): ServerIncidentType {
  return TO_SERVER_TYPE.find(([a]) => types.includes(a))?.[1] ?? "other";
}

const serverTitle = (title: string) => title.trim().slice(0, TITLE_MAX) || "Untitled case";

function describe(inc: Pick<Incident, "account" | "abuseTypes" | "platforms" | "discoveredAt" | "involvesMinor">) {
  const trailer = [
    TRAILER,
    `Abuse types: ${inc.abuseTypes.join(", ") || "none"}`,
    `Platforms: ${inc.platforms.join(", ") || "none"}`,
    `Discovered: ${inc.discoveredAt}`,
    `Minor involved: ${inc.involvesMinor}`,
  ].join("\n");
  const room = DESCRIPTION_MAX - trailer.length;
  const account = inc.account.trim();
  return `${account.length > room ? `${account.slice(0, room - 1)}…` : account}${trailer}`;
}

function parseDescription(text: string | null) {
  const out: { account: string; abuseTypes?: AbuseType[]; platforms?: string[]; discoveredAt?: string; involvesMinor?: MinorInvolved } = {
    account: text ?? "",
  };
  const at = text?.lastIndexOf(TRAILER) ?? -1;
  if (!text || at < 0) return out;
  out.account = text.slice(0, at);
  for (const line of text.slice(at + TRAILER.length).split("\n")) {
    const [, key, value = ""] = line.match(/^([^:]+):\s*(.*)$/) ?? [];
    if (key === "Abuse types") out.abuseTypes = value.split(", ").filter((v): v is AbuseType => ABUSE_TYPES.has(v as AbuseType));
    if (key === "Platforms") out.platforms = value === "none" ? [] : value.split(", ").filter(Boolean);
    if (key === "Discovered" && !Number.isNaN(Date.parse(value))) out.discoveredAt = new Date(value).toISOString();
    if (key === "Minor involved" && MINOR.has(value as MinorInvolved)) out.involvesMinor = value as MinorInvolved;
  }
  return out;
}

/** Server writes still in flight; a pull waits for them so it can't import a case twice. */
const pending = new Set<Promise<unknown>>();
function track<T>(p: Promise<T>) {
  pending.add(p);
  void p.finally(() => pending.delete(p));
  return p;
}

function pushNewIncident(inc: Incident) {
  if (!canSync("POST", "/incidents")) {
    // Offline or signed out of the server for now: send it at the next sync.
    if (queueOn()) setSync("incident", inc.id, { error: WAITING });
    return;
  }
  return track(
    mirror("incident", inc.id, () =>
      backend.incidents.create({
        title: serverTitle(inc.title),
        description: describe(inc),
        incident_type: toServerType(inc.abuseTypes),
        evidence_image_ids: [],
      }),
    ),
  );
}

/** Sends an edit; if it can't go now, marks the case so the next sync sends its full state. */
function sendIncidentUpdate(localId: string, remoteId: RemoteId, body: IncidentUpdateRequest) {
  if (!canSync("PATCH", "/incidents/{}")) {
    if (queueOn()) setSync("incident", localId, { ...getSync("incident", localId), dirty: true });
    return;
  }
  return track(
    mirror("incident", localId, async () => {
      try {
        return await backend.incidents.update(remoteId, body);
      } catch (e) {
        setSync("incident", localId, { ...getSync("incident", localId), dirty: true });
        throw e;
      }
    }),
  );
}

function pushIncidentEdit(inc: Incident, patch: IncidentPatch) {
  const remoteId = remoteIdOf("incident", inc.id);
  if (!remoteId) return;
  const body: IncidentUpdateRequest = {};
  if (patch.title !== undefined) body.title = serverTitle(inc.title);
  if (patch.status !== undefined) body.status = TO_SERVER_STATUS[inc.status];
  if (patch.account !== undefined || patch.abuseTypes !== undefined || patch.platforms !== undefined) body.description = describe(inc);
  if (!Object.keys(body).length) return;
  return sendIncidentUpdate(inc.id, remoteId, body);
}

const NO_STATS = { evidence: 0, takedowns: 0, pendingTakedowns: 0, removedTakedowns: 0 };

/** Sends everything changed on the phone since the last successful sync. */
async function flushPendingWrites() {
  const s = load();
  for (const localId of pendingCreates("incident")) {
    const inc = s.incidents.find((i) => i.id === localId);
    if (inc) await pushNewIncident({ ...inc, stats: NO_STATS });
    else forgetSync("incident", localId);
  }
  for (const localId of pendingEdits("incident")) {
    const inc = s.incidents.find((i) => i.id === localId);
    const remoteId = remoteIdOf("incident", localId);
    if (!inc || !remoteId) {
      forgetSync("incident", localId);
      continue;
    }
    await sendIncidentUpdate(localId, remoteId, { title: serverTitle(inc.title), description: describe(inc), status: TO_SERVER_STATUS[inc.status] });
  }
}

/** Cases deleted on the phone are closed on the server (it can't delete them). */
async function closeDeleted(items: IncidentDto[]) {
  const deleted = new Set(remoteDeletions());
  for (const dto of items) {
    if (!deleted.has(String(dto.id)) || dto.status === "closed") continue;
    try {
      const closed = await backend.incidents.update(String(dto.id), { status: "closed" });
      Object.assign(dto, closed);
    } catch (e) {
      console.warn("[mirrorgard] couldn't close server incident:", (e as Error).message);
    }
  }
}

async function listAllServerIncidents() {
  const items: IncidentDto[] = [];
  for (let offset = 0; offset < 1000; offset += 100) {
    const page = await backend.incidents.list({ limit: 100, offset });
    items.push(...page.items);
    if (items.length >= page.total || !page.items.length) break;
  }
  return items;
}

/** Brings server incidents into the phone's store. Returns how many cases changed. */
function applyServerIncidents(items: IncidentDto[]) {
  let changed = 0;
  mutate((s) => {
    for (const dto of items) {
      const remoteId = String(dto.id);
      const localId = localIdOf("incident", remoteId);
      const parsed = parseDescription(dto.description);

      if (localId) {
        const inc = s.incidents.find((i) => i.id === localId);
        if (!inc || getSync("incident", localId)?.remoteUpdatedAt === dto.updated_at) continue;
        // Edited elsewhere since we last wrote or read it.
        const status = FROM_SERVER_STATUS[dto.status];
        if (status && status !== inc.status) {
          addTimeline(s, { incidentId: inc.id, type: "status", title: `${STATUS_TITLE[status]} on your MIRRORGARD server` });
          inc.status = status;
        }
        if (dto.title && dto.title !== serverTitle(inc.title)) inc.title = dto.title;
        const account = parsed.account.trim();
        // A long account is shortened on the server; don't let that cut the phone's copy.
        if (account !== inc.account.trim() && !(account.endsWith("…") && inc.account.startsWith(account.slice(0, -1)))) {
          inc.account = account;
        }
        if (parsed.abuseTypes?.length) inc.abuseTypes = parsed.abuseTypes;
        if (parsed.platforms) inc.platforms = parsed.platforms;
        inc.updatedAt = serverTime(dto.updated_at) > inc.updatedAt ? serverTime(dto.updated_at) : inc.updatedAt;
        setSync("incident", localId, { remoteId, syncedAt: now(), remoteUpdatedAt: dto.updated_at });
        changed++;
        continue;
      }

      // Closed on the server, or deleted on this phone: don't bring it back.
      if (isRemoteDeleted(remoteId) || dto.status === "closed") continue;
      const id = uid("inc");
      const createdAt = serverTime(dto.created_at);
      s.incidents.push({
        id,
        title: dto.title,
        abuseTypes: parsed.abuseTypes?.length ? parsed.abuseTypes : [FROM_SERVER_TYPE[dto.incident_type] ?? "other"],
        status: FROM_SERVER_STATUS[dto.status] ?? "open",
        createdAt,
        updatedAt: serverTime(dto.updated_at),
        discoveredAt: parsed.discoveredAt ?? createdAt,
        account: parsed.account.trim(),
        platforms: parsed.platforms ?? [],
        linkedMediaIds: [],
        // Unknown for cases made outside the app, so keep the under-18 safeguards on.
        involvesMinor: parsed.involvesMinor ?? "unsure",
      });
      addTimeline(s, { incidentId: id, type: "created", title: "Case brought in from your MIRRORGARD server", at: createdAt });
      if (dto.evidence_count > 0) {
        addTimeline(s, {
          incidentId: id,
          type: "evidence",
          title: `${dto.evidence_count} evidence image${dto.evidence_count === 1 ? " is" : "s are"} stored on your server`,
          at: createdAt,
        });
      }
      setSync("incident", id, { remoteId, syncedAt: now(), remoteUpdatedAt: dto.updated_at });
      changed++;
    }
  });
  return changed;
}

const PULL_EVERY_MS = 20_000;
let lastPull = 0;
let pulling: Promise<number> | null = null;

/**
 * Two-way case sync: retries cases that failed to upload, then brings in
 * server changes. Throttled unless `force`. Never throws; errors go to
 * useServerSyncStatus().
 */
export function syncWithServer(opts: { force?: boolean } = {}): Promise<number> {
  const session = getServerSession();
  if (!session || !getBackendPrefs().syncRecords || !isLive("GET", "/incidents")) return Promise.resolve(0);
  if (pulling) return pulling;
  if (!opts.force && Date.now() - lastPull < PULL_EVERY_MS) return Promise.resolve(0);
  bindSyncAccount(session.user.id);
  setSyncStatus({ running: true });
  pulling = (async () => {
    try {
      await Promise.allSettled([...pending]);
      await flushPendingWrites();
      const items = await listAllServerIncidents();
      await closeDeleted(items);
      // A write started while we were reading; the next pull will catch up.
      if (pending.size) return 0;
      const changed = applyServerIncidents(items);
      lastPull = Date.now();
      setSyncStatus({ running: false, lastSyncedAt: now(), error: undefined });
      if (changed) changeListeners.forEach((l) => l());
      return changed;
    } catch (e) {
      setSyncStatus({ running: false, error: (e as Error).message });
      return 0;
    } finally {
      setSyncStatus({ running: false });
      pulling = null;
    }
  })();
  return pulling;
}

/* ───────────── Server analysis: /integrity/upload + /analysis ───────────── */

const SERVER_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const SERVER_MAX_BYTES = 10 * 1024 * 1024;
const normaliseMime = (m: string) => (m.toLowerCase() === "image/jpg" ? "image/jpeg" : m.toLowerCase());

const SEVERITY: Record<string, IndicatorStrength> = { high: "strong", medium: "moderate", low: "weak" };

const SIGNAL_TITLE: Record<string, string> = {
  error_level_analysis: "Error-level analysis found uneven compression",
  noise_inconsistency: "Image noise is uneven across regions",
  jpeg_double_compression: "Signs the JPEG was saved more than once",
  exif_inconsistency: "Metadata doesn't match the image",
  ai_generation_signal: "AI-generation detector flagged this image",
  ai_generation_inconclusive: "AI-generation detector was unsure",
  deepfake_manipulation_signal: "Face-manipulation detector flagged a face",
  deepfake_inconclusive: "Face-manipulation detector was unsure",
};

const OVERALL_TITLE: Record<string, string> = {
  no_strong_indicators: "Server checks found no strong signs of manipulation",
  indicators_detected: "Server checks found signs worth a closer look",
  inconclusive: "Server checks were inconclusive",
  partial_traditional_only: "Only the server's forensic checks could run",
  failed: "Server analysis couldn't finish",
};

const humanise = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

function scoreNote(value: unknown) {
  return typeof value === "number" ? ` Raw model score ${value.toFixed(2)} (uncalibrated, not a probability).` : "";
}

function detectorNote(id: string, name: string, d: DetectorSectionDto | null | undefined): Indicator | null {
  if (!d) return null;
  const base = { id: `server-${id}`, source: "server" as const, strength: "info" as const };
  switch (d.status) {
    case "completed":
      // Positive / unsure results are already in detected_indicators.
      if (d.label === "likely_ai_generated" || d.label === "face_manipulation_signal") return null;
      return { ...base, title: `${name}: no strong signal`, detail: `${d.explanation}${scoreNote(d.raw_score)}` };
    case "not_applicable":
      return { ...base, title: `${name}: not applicable`, detail: d.explanation };
    case "inconclusive":
      return null;
    default:
      return { ...base, title: `${name} didn't run on the server`, detail: d.explanation };
  }
}

export function analysisIndicators(dto: AnalysisDto): Indicator[] {
  const out: Indicator[] = [];
  if (dto.overall_assessment) {
    out.push({
      id: "server-overall",
      source: "server",
      strength: "info",
      title: OVERALL_TITLE[dto.overall_assessment.label] ?? humanise(dto.overall_assessment.label),
      detail: dto.overall_assessment.explanation,
    });
  }
  dto.detected_indicators.forEach((d: AnalysisIndicatorDto, i) =>
    out.push({
      id: `server-${d.type}-${i}`,
      source: "server",
      strength: SEVERITY[d.severity] ?? "info",
      title: SIGNAL_TITLE[d.type] ?? humanise(d.type),
      detail: `${d.description}${d.type.startsWith("ai_") || d.type.startsWith("deepfake_") ? scoreNote(d.value) : ""}`,
    }),
  );
  for (const note of [
    detectorNote("ai", "AI-generation detector", dto.ai_detection),
    detectorNote("face", "Face-manipulation detector", dto.deepfake_detection),
  ]) {
    if (note) out.push(note);
  }
  return out;
}

const serverAnalysisOn = () =>
  getBackendPrefs().serverAnalysis && signedIn() && isLive("POST", "/integrity/upload") && isLive("POST", "/analysis");

/** Uploads a file privately to the server once; `localKey` remembers the server image id. */
async function uploadOnce(localKey: string | undefined, file: UploadFile): Promise<RemoteId> {
  const existing = localKey ? remoteIdOf("image", localKey) : undefined;
  if (existing) return existing;
  const rec = await backend.images.upload(file);
  if (localKey) setSync("image", localKey, { remoteId: String(rec.id), syncedAt: now() });
  return String(rec.id);
}

function skipped(title: string, detail: string): Indicator[] {
  return [{ id: "server-skipped", source: "server", strength: "info", title, detail }];
}

async function serverSignals(file: UploadFile & { size?: number }, localKey?: string): Promise<Indicator[] | null> {
  if (!serverAnalysisOn()) return null;
  const mimeType = normaliseMime(file.mimeType);
  if (!SERVER_IMAGE_TYPES.has(mimeType)) {
    return skipped("Server checks skipped for this file type", "Your MIRRORGARD server analyses JPEG, PNG and WebP images only. The on-device checks above still ran.");
  }
  if (file.size && file.size > SERVER_MAX_BYTES) {
    return skipped("Server checks skipped: file over 10 MB", "Your MIRRORGARD server accepts images up to 10 MB. The on-device checks above still ran.");
  }
  const upload = { ...file, mimeType };
  let imageId = await uploadOnce(localKey, upload);
  let dto: AnalysisDto;
  try {
    dto = await backend.analysis.create({ image_id: imageId });
  } catch (e) {
    // The server no longer has the copy we uploaded earlier: upload it again.
    if (!(e instanceof BackendError && e.status === 404 && localKey)) throw e;
    forgetSync("image", localKey);
    imageId = await uploadOnce(localKey, upload);
    dto = await backend.analysis.create({ image_id: imageId });
  }
  for (let i = 0; i < 30 && dto.status === "pending"; i++) {
    await sleep(2000);
    dto = await backend.analysis.get(dto.analysis_id);
  }
  if (dto.status === "failed") throw new BackendError(500, "Server analysis failed");
  return analysisIndicators(dto);
}

function withSignals(report: IntegrityReport, server: Indicator[]): IntegrityReport {
  const indicators = [...report.indicators.filter((i) => i.source !== "model" && i.source !== "server"), ...server];
  const strong = indicators.filter((i) => i.strength === "strong").length;
  const moderate = indicators.filter((i) => i.strength === "moderate").length;
  const weak = indicators.filter((i) => i.strength === "weak").length;
  const level: IntegrityReport["summary"]["level"] = strong >= 1 || moderate >= 2 ? "several" : moderate === 1 || weak >= 2 ? "some" : "few";
  const headline = {
    several: "Several indicators suggest this image may have been manipulated.",
    some: "Some indicators are worth a closer look.",
    few: "Few indicators found. This does not confirm the image is authentic.",
  }[level];
  const ran = server.some((i) => i.id !== "server-skipped");
  return { ...report, indicators, summary: { level, headline }, modelAnalysis: ran };
}

/** Merges server results into a stored evidence item's report. Null when not used. */
async function addServerSignals(evidenceId: string, report: IntegrityReport): Promise<IntegrityReport | null> {
  try {
    const item = load().evidence.find((e) => e.id === evidenceId);
    const stored = item?.fileKey ? blobFile(item.fileKey) : undefined;
    if (!item || !stored || !stored.mimeType.startsWith("image/")) return null;
    const server = await serverSignals(
      { uri: stored.uri, name: item.fileName ?? `${evidenceId}.jpg`, mimeType: item.mimeType ?? stored.mimeType, size: item.size },
      `evidence:${evidenceId}`,
    );
    if (!server) return null;
    const merged = withSignals(report, server);
    mutate((s) => {
      const e = s.evidence.find((x) => x.id === evidenceId);
      if (e) e.integrity = merged;
    });
    return merged;
  } catch (e) {
    console.warn("[mirrorgard] server analysis unavailable:", (e as Error).message);
    return withSignals(report, skipped("Server checks didn't run", `${(e as Error).message} The on-device checks above still ran.`));
  }
}

/* ───────────── Exposure scans: /image-trace ───────────── */

/** The server's reverse image search, or null when it isn't available to this user. */
export async function traceProvider(): Promise<ImageTraceProviderDto | null> {
  if (!signedIn() || !isLive("GET", "/image-trace/provider") || !isLive("POST", "/image-trace/searches") || !isLive("POST", "/integrity/upload")) {
    return null;
  }
  return backend.imageTrace.provider();
}

function relationshipOf(matchType: string | null, similarity: number): Relationship {
  if (matchType === "exact_image_match" || matchType === "full_match") return similarity >= 0.97 ? "exact_copy" : "near_duplicate";
  if (matchType === "partial_match") return "modified_variant";
  if (similarity >= 0.82) return "near_duplicate";
  if (similarity >= 0.5) return "modified_variant";
  return "possible_relation";
}

const DEFAULT_SIMILARITY: Record<string, number> = {
  exact_image_match: 0.95,
  full_match: 0.95,
  page_with_matching_image: 0.9,
  partial_match: 0.7,
  visually_similar: 0.5,
};

const TRACE_REVIEW: Record<DiscoveryStatus, TraceReviewStatus> = {
  needs_review: "unreviewed",
  confirmed: "confirmed_misuse",
  dismissed: "safe",
};

/* ───────────── Composition ───────────── */

export function createHybridApi(): MirrorgardApi {
  const local = createMockApi();

  return {
    ...local,

    auth: {
      ...local.auth,
      async signIn(email, password) {
        if (!isLive("POST", "/auth/login")) return local.auth.signIn(email, password);
        const login = await startServerSession(email, password);
        const session = openVerifiedWorkspace(login.user.email, login.user.display_name ?? undefined);
        await syncWithServer({ force: true });
        return session;
      },
      async signUp(input) {
        if (!isLive("POST", "/auth/register")) return local.auth.signUp(input);
        await backend.auth.register({ email: input.email.trim(), password: input.password, display_name: input.name.trim() || null });
        const login = await startServerSession(input.email, input.password);
        const session = await startVerifiedWorkspace(login.user.email, login.user.display_name ?? input.name, input.sampleData);
        await syncWithServer({ force: true });
        return session;
      },
      async signOut() {
        signOutOfServer();
        return local.auth.signOut();
      },
      async updateProfile(patch): Promise<User> {
        if (patch.name !== undefined && signedIn() && isLive("PATCH", "/users/me")) {
          updateServerSessionUser(await backend.users.update({ display_name: patch.name.trim() || null }));
        }
        return local.auth.updateProfile(patch);
      },
    },

    dashboard: {
      async summary() {
        void syncWithServer();
        return local.dashboard.summary();
      },
    },

    incidents: {
      ...local.incidents,
      async list() {
        void syncWithServer();
        return local.incidents.list();
      },
      async create(input) {
        const inc = await local.incidents.create(input);
        void pushNewIncident(inc);
        return inc;
      },
      async update(id, patch) {
        const inc = await local.incidents.update(id, patch);
        void pushIncidentEdit(inc, patch);
        return inc;
      },
      async remove(id) {
        const remoteId = remoteIdOf("incident", id);
        await local.incidents.remove(id);
        forgetSync("incident", id);
        if (!remoteId) return;
        // The server can't delete incidents: close it there (now, or at the next sync) and don't bring it back.
        markRemoteDeleted(remoteId);
        if (canSync("PATCH", "/incidents/{}")) {
          void track(backend.incidents.update(remoteId, { status: "closed" }).catch((e) => console.warn("[mirrorgard] couldn't close server incident:", e.message)));
        }
      },
    },

    media: {
      ...local.media,
      async register(input) {
        const m = await local.media.register(input);
        if (canSync("POST", "/media")) {
          void mirror("media", m.id, () =>
            backend.media.create({
              title: m.title,
              description: m.consent.intendedContext || undefined,
              media_type: m.kind,
              file_name: m.fileName,
              mime_type: m.mimeType,
              size_bytes: m.size,
              sha256: m.fingerprint.sha256,
            }),
          );
        }
        return m;
      },
    },

    consent: {
      ...local.consent,
      async append(entry) {
        const saved = await local.consent.append(entry);
        const mediaId = remoteIdOf("media", entry.mediaId);
        if (mediaId && canSync("POST", "/consent")) {
          void mirror("consent", saved.id, () =>
            backend.consent.create({
              media_id: mediaId,
              entry_type: saved.type,
              shared_where: saved.declaration.sharedWhere,
              audience: saved.declaration.audience,
              intended_context: saved.declaration.intendedContext,
              permitted_use: saved.declaration.permittedUse,
              note: saved.note,
              recorded_at: saved.at,
              entry_hash: saved.hash,
              prev_hash: saved.prevHash,
            }),
          );
        }
        return saved;
      },
    },

    takedowns: {
      ...local.takedowns,
      async create(input) {
        const t = await local.takedowns.create(input);
        if (canSync("POST", "/takedown")) {
          void mirror("takedown", t.id, () =>
            backend.takedown.create({
              incident_id: remoteIdOf("incident", t.incidentId),
              platform: t.platformId,
              url: t.url,
              reported_account: t.reportedAccount,
              complaint_text: t.complaintText,
              status: t.status,
              reference_number: t.referenceNumber,
            }),
          );
        }
        return t;
      },
    },

    lab: {
      async analyse(file: LocalFile, original?: LocalFile): Promise<LabResult> {
        const result = await local.lab.analyse(file, original);
        try {
          const server = await serverSignals(file);
          if (server) return { ...result, report: withSignals(result.report, server) };
        } catch (e) {
          console.warn("[mirrorgard] server analysis unavailable:", (e as Error).message);
          return {
            ...result,
            report: withSignals(result.report, skipped("Server checks didn't run", `${(e as Error).message} The on-device checks above still ran.`)),
          };
        }
        return result;
      },
    },

    evidence: {
      ...local.evidence,
      async add(input) {
        const item = await local.evidence.add(input);
        // The device already analysed suspected images; add the server's results on top.
        if (item.kind === "suspected" && item.integrity) {
          const merged = await addServerSignals(item.id, item.integrity);
          if (merged) return { ...item, integrity: merged };
        }
        return item;
      },
      async analyse(id: string, original?: ItemRef) {
        const report = await local.evidence.analyse(id, original);
        return (await addServerSignals(id, report)) ?? report;
      },
    },

    discovery: {
      ...local.discovery,
      async start(mediaIds, opts) {
        const provider = opts?.serverConsent ? await traceProvider() : null;
        if (!provider?.available) return local.discovery.start(mediaIds);

        const media = load().media.filter((m) => mediaIds.includes(m.id));
        const found: Parameters<typeof importExposureScan>[1] = [];
        const matchIds: string[] = [];
        const searchable = media.filter((m) => m.kind === "image" && m.fileKey && SERVER_IMAGE_TYPES.has(normaliseMime(m.mimeType)));
        if (!searchable.length) {
          throw new BackendError(
            400,
            "None of these photos can be searched on the server.",
            "Reverse image search needs a stored copy of a JPEG, PNG or WebP photo. Photos kept as fingerprints only can't be searched this way.",
          );
        }
        for (const m of searchable) {
          const stored = blobFile(m.fileKey!);
          if (!stored) continue;
          const imageId = await uploadOnce(`media:${m.id}`, { uri: stored.uri, name: m.fileName, mimeType: normaliseMime(m.mimeType) });
          const search = await backend.imageTrace.search({ image_id: imageId, consent_given: true });
          if (search.status === "failed") throw new BackendError(502, "The reverse image search didn't finish.", search.error_message ?? undefined);
          for (const match of search.matches ?? []) {
            const similarity = Math.max(0, Math.min(1, match.similarity_score ?? DEFAULT_SIMILARITY[match.match_type ?? ""] ?? 0.5));
            found.push({
              mediaId: m.id,
              url: match.result_url,
              domain: match.domain,
              pageTitle: match.page_title ?? match.result_url,
              firstSeen: serverTime(match.created_at),
              similarity,
              relationship: relationshipOf(match.match_type, similarity),
            });
            matchIds.push(String(match.id));
          }
        }
        const scan = importExposureScan(mediaIds, found, [provider.display_name]);
        // Results were stored in the same order: link each to its server match.
        load()
          .results.filter((r) => r.scanId === scan.id)
          .forEach((r, i) => {
            if (matchIds[i]) setSync("trace", r.id, { remoteId: matchIds[i], syncedAt: now() });
          });
        return scan;
      },
      async review(resultId, status, incidentId) {
        const result = await local.discovery.review(resultId, status, incidentId);
        const matchId = remoteIdOf("trace", resultId);
        if (matchId && signedIn() && isLive("PATCH", "/image-trace/matches/{}/review")) {
          void mirror("trace", resultId, async () => {
            const m = await backend.imageTrace.review(matchId, { review_status: TRACE_REVIEW[status] });
            return { id: String(m.id), updated_at: m.updated_at };
          });
        }
        return result;
      },
    },

    account: {
      ...local.account,
      async deleteAll() {
        signOutOfServer();
        return local.account.deleteAll();
      },
    },
  };
}
