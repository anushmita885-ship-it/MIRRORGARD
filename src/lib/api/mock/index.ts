/**
 * On-device implementation of the MIRRORGARD API, used for demos and while the
 * FastAPI backend is being built. Fingerprints, metadata, error-level analysis
 * and comparisons are computed for real on the device; model-based analysis,
 * web discovery and the LLM assistant are simulated.
 */
import { File } from "expo-file-system";
import JSZip from "jszip";
import { blobFile, writeTempBytes, writeTempText } from "@/lib/files";
import { formatDayMonth } from "@/lib/format";
import {
  analyseIntegrity,
  disposeProcessed,
  processMedia,
  type MediaSource,
  type ProcessedMedia,
} from "@/lib/imaging/analyse";
import { imageSize } from "@/lib/imaging/decode";
import { differenceMap, type SourceImage } from "@/lib/imaging/forensics";
import { compareFingerprints, refineRelationship } from "@/lib/imaging/hash";
import { isImage, isVideo } from "@/lib/imaging/media";
import type { ItemRef, MirrorgardApi } from "../contract";
import { GENESIS_HASH, hashEntry, verifyChain } from "../ledger";
import { buildLineage, type LineageInput } from "../lineage";
import { PLATFORM_GUIDES, STOPNCII_PARTNERS, SUPPORT_RESOURCES } from "../reference";
import type {
  AssistantMessage,
  ComparisonResult,
  ConsentEntry,
  DiscoveryResult,
  EvidenceItem,
  Fingerprint,
  Incident,
  NewConsentEntry,
  RecurrenceMatch,
  Relationship,
  Session,
  TakedownRequest,
} from "../types";
import { assistantReply } from "./assistant";
import { placeholderDataUrl, placeholderSvg } from "./placeholders";
import { buildSeed } from "./seed";
import {
  addAudit,
  addTimeline,
  clearBlobs,
  delay,
  deleteBlob,
  emptyState,
  hasState,
  load,
  loadUsers,
  mutate,
  notFound,
  now,
  putBlob,
  putTempBlob,
  readSession,
  replaceState,
  saveUsers,
  touchIncident,
  uid,
  wipeState,
  writeSession,
  type MockState,
  type StoredIncident,
} from "./store";

const ACTIVE_TAKEDOWN = new Set(["submitted", "pending", "escalated"]);
const PLATFORM_NAME = Object.fromEntries(PLATFORM_GUIDES.map((p) => [p.id, p.name]));
const DAY = 86_400_000;

function withStats(s: MockState, inc: StoredIncident): Incident {
  const tds = s.takedowns.filter((t) => t.incidentId === inc.id);
  return {
    ...inc,
    stats: {
      evidence: s.evidence.filter((e) => e.incidentId === inc.id).length,
      takedowns: tds.length,
      pendingTakedowns: tds.filter((t) => ACTIVE_TAKEDOWN.has(t.status)).length,
      removedTakedowns: tds.filter((t) => t.status === "removed").length,
    },
  };
}

async function ready() {
  if (!hasState()) replaceState(await buildSeed());
}

/* ───── File helpers ───── */

/** Seed placeholders are SVG illustrations; everything else lives in the private file store. */
async function fileFor(key?: string): Promise<{ uri: string; mimeType: string; seed: boolean } | undefined> {
  if (!key) return undefined;
  if (key.startsWith("seed:")) {
    return { uri: await writeTempText(`${key.replace(/\W/g, "_")}.svg`, placeholderSvg(key)), mimeType: "image/svg+xml", seed: true };
  }
  const f = blobFile(key);
  return f ? { ...f, seed: false } : undefined;
}

function fileBytesSize(uri: string) {
  try {
    return new File(uri).size ?? 0;
  } catch {
    return 0;
  }
}

/** A raster of a stored image (or a video's thumbnail), for pixel comparisons. */
async function sourceImage(key?: string, thumbKey?: string): Promise<SourceImage | undefined> {
  const f = await fileFor(key);
  if (!f || f.seed) return undefined;
  try {
    if (isImage(f.mimeType)) return { uri: f.uri, ...(await imageSize(f.uri)) };
    if (isVideo(f.mimeType) && thumbKey) {
      const t = blobFile(thumbKey);
      if (t) return { uri: t.uri, ...(await imageSize(t.uri)) };
    }
  } catch {
    /* unreadable image — compare fingerprints only */
  }
  return undefined;
}

interface LoadedRef {
  fingerprint?: Fingerprint;
  image?: SourceImage;
  label: string;
}

async function loadRef(ref: ItemRef): Promise<LoadedRef> {
  const s = load();
  const item =
    ref.refType === "evidence" ? s.evidence.find((e) => e.id === ref.refId) : s.media.find((m) => m.id === ref.refId);
  if (!item) notFound(ref.refType === "evidence" ? "Evidence" : "Media");
  const key = "fileKey" in item && item.fileKey ? item.fileKey : item.blobKey;
  const image = await sourceImage(key, item.blobKey);
  return { fingerprint: item.fingerprint, image, label: "label" in item ? item.label : item.title };
}

/** Stores a processed file's original and preview under file:<id> / thumb:<id>. */
async function storeProcessed(id: string, file: MediaSource, processed: ProcessedMedia) {
  const fileKey = `file:${id}`;
  await putBlob(fileKey, file.uri, file.mimeType);
  let blobKey: string | undefined;
  if (processed.thumbnailUri) {
    blobKey = `thumb:${id}`;
    await putBlob(blobKey, processed.thumbnailUri, "image/jpeg");
  }
  return { fileKey, blobKey };
}

function sessionUserName() {
  return readSession()?.user.name ?? "User";
}

/* ───── Ledger ───── */

async function appendLedger(s: MockState, input: NewConsentEntry, at = now()): Promise<ConsentEntry> {
  const last = [...s.consent].sort((a, b) => a.at.localeCompare(b.at)).at(-1);
  const entry = { ...input, id: uid("cl"), at, prevHash: last?.hash ?? GENESIS_HASH };
  const full: ConsentEntry = { ...entry, hash: await hashEntry(entry) };
  s.consent.push(full);
  return full;
}

async function rechain(s: MockState) {
  const ordered = [...s.consent].sort((a, b) => a.at.localeCompare(b.at));
  let prev = GENESIS_HASH;
  const out: ConsentEntry[] = [];
  for (const e of ordered) {
    const { hash: _old, ...rest } = e;
    void _old;
    const entry = { ...rest, prevHash: prev };
    const hash = await hashEntry(entry);
    out.push({ ...entry, hash });
    prev = hash;
  }
  s.consent = out;
}

/* ───── Discovery simulation ───── */

const DEMO_DOMAINS = [
  ["imgshare.example.com", "Shared album"],
  ["forum.example.net", "Thread: pics"],
  ["pics.example.org", "Gallery upload"],
  ["social.example", "Profile post"],
  ["repost.example.net", "Repost collection"],
  ["board.example.com", "Image board reply"],
] as const;

function relFromSimilarity(sim: number): Relationship {
  if (sim >= 0.82) return "near_duplicate";
  if (sim >= 0.5) return "modified_variant";
  return "possible_relation";
}

function finalizeScans(s: MockState) {
  for (const scan of s.scans) {
    if (scan.status !== "running" || Date.now() - new Date(scan.startedAt).getTime() < 3500) continue;
    const results: DiscoveryResult[] = [];
    scan.mediaIds.forEach((mediaId, i) => {
      const n = (mediaId.length + s.scans.length + i) % 3;
      for (let k = 0; k < n; k++) {
        const [domain, title] = DEMO_DOMAINS[(mediaId.charCodeAt(mediaId.length - 1) + k + s.results.length) % DEMO_DOMAINS.length];
        const similarity = Math.round((0.55 + Math.random() * 0.42) * 100) / 100;
        results.push({
          id: uid("res"),
          scanId: scan.id,
          mediaId,
          url: `https://${domain}/${Math.random().toString(36).slice(2, 8)}`,
          domain,
          pageTitle: title,
          firstSeen: new Date(Date.now() - (1 + Math.random() * 20) * DAY).toISOString(),
          similarity,
          relationship: relFromSimilarity(similarity),
          status: "needs_review",
        });
      }
    });
    s.results.push(...results);
    scan.status = "complete";
    scan.finishedAt = now();
    scan.resultCount = results.length;
    for (const m of s.media) {
      if (!scan.mediaIds.includes(m.id)) continue;
      m.discovery.lastScanAt = scan.finishedAt;
      m.discovery.openMatches = s.results.filter((r) => r.mediaId === m.id && r.status === "needs_review").length;
    }
    addTimeline(s, {
      type: "discovery",
      title: results.length
        ? `Exposure scan found ${results.length} possible match${results.length === 1 ? "" : "es"}`
        : "Exposure scan found no matches",
      detail: results.length ? "Waiting for your review" : undefined,
    });
  }
}

/**
 * Saves exposure results that came from the backend (GET /exposure/{fingerprint_id})
 * as a completed scan in the on-device store, so they flow through the same review UI.
 */
export function importExposureScan(
  mediaIds: string[],
  found: Omit<DiscoveryResult, "id" | "scanId" | "status">[],
  sourcesSearched: string[],
) {
  return mutate((s) => {
    const scan = {
      id: uid("scan"),
      mediaIds,
      startedAt: now(),
      finishedAt: now(),
      status: "complete" as const,
      resultCount: found.length,
      sourcesSearched,
    };
    s.scans.push(scan);
    s.results.push(...found.map((r) => ({ ...r, id: uid("res"), scanId: scan.id, status: "needs_review" as const })));
    for (const m of s.media) {
      if (!mediaIds.includes(m.id)) continue;
      m.discovery.lastScanAt = scan.finishedAt;
      m.discovery.openMatches = s.results.filter((r) => r.mediaId === m.id && r.status === "needs_review").length;
    }
    addTimeline(s, {
      type: "discovery",
      title: found.length
        ? `Exposure scan found ${found.length} possible match${found.length === 1 ? "" : "es"}`
        : "Exposure scan found no matches",
      detail: found.length ? "Waiting for your review" : undefined,
    });
    return clone(scan);
  });
}

/**
 * Opens the on-device workspace for someone the backend has already
 * authenticated (no local password check). A first-time device starts empty.
 */
export function openVerifiedWorkspace(email: string, name?: string): Session {
  const users = loadUsers();
  const normalised = email.trim().toLowerCase();
  let user = users.find((u) => u.email === normalised);
  if (!user) {
    const fallback = normalised.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    user = { id: uid("usr"), name: name?.trim() || fallback, email: normalised, password: "", createdAt: now() };
    saveUsers([...users, user]);
  } else if (name && name.trim() && user.name !== name.trim()) {
    user.name = name.trim();
    saveUsers(users);
  }
  if (!hasState()) replaceState(emptyState());
  const { password: _pw, ...publicUser } = user;
  void _pw;
  const session: Session = { user: publicUser, token: uid("tok") };
  writeSession(session);
  return session;
}

/**
 * Starts a fresh on-device workspace for an account the backend just created,
 * like a local sign-up: sample cases or an empty space.
 */
export async function startVerifiedWorkspace(email: string, name: string | undefined, sampleData: boolean): Promise<Session> {
  await clearBlobs();
  replaceState(sampleData ? await buildSeed() : emptyState());
  return openVerifiedWorkspace(email, name);
}

/* ───── Implementation ───── */

export function createMockApi(): MirrorgardApi {
  const api: MirrorgardApi = {
    mode: "mock",

    auth: {
      getSession: readSession,
      async signIn(email, password) {
        await delay(300, 600);
        const users = loadUsers();
        const normalised = email.trim().toLowerCase();
        let user = users.find((u) => u.email === normalised);
        if (user && user.password !== password) throw new Error("That email and password don't match.");
        if (!user) {
          const name = normalised.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
          user = { id: uid("usr"), name, email: normalised, password, createdAt: now() };
          saveUsers([...users, user]);
        }
        const { password: _pw, ...publicUser } = user;
        void _pw;
        const session: Session = { user: publicUser, token: uid("tok") };
        writeSession(session);
        await ready();
        return session;
      },
      async signUp({ name, email, password, sampleData }) {
        await delay(400, 700);
        const users = loadUsers();
        const normalised = email.trim().toLowerCase();
        if (users.some((u) => u.email === normalised)) throw new Error("An account with this email already exists. Try signing in.");
        const user = { id: uid("usr"), name: name.trim(), email: normalised, password, createdAt: now() };
        saveUsers([...users, user]);
        await clearBlobs();
        replaceState(sampleData ? await buildSeed() : emptyState());
        const { password: _pw, ...publicUser } = user;
        void _pw;
        const session: Session = { user: publicUser, token: uid("tok") };
        writeSession(session);
        return session;
      },
      async requestPasswordReset() {
        await delay(500, 800);
      },
      async signOut() {
        await delay(100, 200);
        writeSession(null);
      },
      async updateProfile(patch) {
        await delay();
        const session = readSession();
        if (!session) throw new Error("Not signed in");
        const users = loadUsers();
        const u = users.find((x) => x.id === session.user.id);
        const updated = { ...session.user, ...patch };
        if (u) Object.assign(u, patch);
        saveUsers(users);
        writeSession({ ...session, user: updated });
        return updated;
      },
    },

    dashboard: {
      async summary() {
        await ready();
        await delay();
        const s = load();
        finalizeScans(s);
        const soon = Date.now() + DAY;
        return {
          openIncidents: s.incidents.filter((i) => i.status !== "resolved").length,
          protectedMedia: s.media.length,
          pendingTakedowns: s.takedowns.filter((t) => ACTIVE_TAKEDOWN.has(t.status)).length,
          removedTakedowns: s.takedowns.filter((t) => t.status === "removed").length,
          needsReview:
            s.results.filter((r) => r.status === "needs_review").length +
            s.checks.filter((c) => c.status === "needs_review").length,
          evidenceItems: s.evidence.length,
          followUpsDue: s.takedowns
            .filter((t) => ACTIVE_TAKEDOWN.has(t.status) && t.followUpAt && new Date(t.followUpAt).getTime() <= soon)
            .sort((a, b) => (a.followUpAt ?? "").localeCompare(b.followUpAt ?? "")),
          recentActivity: [...s.timeline].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8),
        };
      },
    },

    incidents: {
      async list() {
        await ready();
        await delay();
        const s = load();
        return s.incidents.map((i) => withStats(s, i)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      },
      async get(id) {
        await ready();
        await delay();
        const s = load();
        const inc = s.incidents.find((i) => i.id === id);
        if (!inc) notFound("Incident");
        return withStats(s, inc);
      },
      async create(input) {
        await delay(300, 500);
        return mutate((s) => {
          const inc: StoredIncident = { ...input, id: uid("inc"), status: "open", createdAt: now(), updatedAt: now() };
          s.incidents.push(inc);
          addTimeline(s, { incidentId: inc.id, type: "created", title: "Incident created" });
          return withStats(s, inc);
        });
      },
      async update(id, patch) {
        await delay();
        return mutate((s) => {
          const inc = s.incidents.find((i) => i.id === id);
          if (!inc) notFound("Incident");
          if (patch.status && patch.status !== inc.status) {
            const label = { open: "Reopened", monitoring: "Moved to monitoring", resolved: "Marked as resolved" }[patch.status];
            addTimeline(s, { incidentId: id, type: "status", title: label });
          }
          if (patch.account && patch.account !== inc.account) {
            addTimeline(s, { incidentId: id, type: "note", title: "Account of events updated" });
          }
          Object.assign(inc, patch, { updatedAt: now() });
          return withStats(s, inc);
        });
      },
      async remove(id) {
        await delay();
        const s = load();
        const items = s.evidence.filter((e) => e.incidentId === id);
        await Promise.all(items.flatMap((e) => [deleteBlob(e.blobKey), deleteBlob(e.fileKey), deleteBlob(e.integrity?.elaBlobKey)]));
        mutate((st) => {
          st.incidents = st.incidents.filter((i) => i.id !== id);
          st.evidence = st.evidence.filter((e) => e.incidentId !== id);
          st.takedowns = st.takedowns.filter((t) => t.incidentId !== id);
          st.timeline = st.timeline.filter((t) => t.incidentId !== id);
          st.audit = st.audit.filter((a) => a.incidentId !== id);
          st.identifiers = st.identifiers
            .map((x) => ({ ...x, incidentIds: x.incidentIds.filter((i) => i !== id) }))
            .filter((x) => x.incidentIds.length);
        });
      },
      async timeline(id) {
        await delay();
        return load()
          .timeline.filter((t) => t.incidentId === id)
          .sort((a, b) => b.at.localeCompare(a.at));
      },
      async addNote(id, text) {
        await delay();
        return mutate((s) => {
          touchIncident(s, id);
          return addTimeline(s, { incidentId: id, type: "note", title: text });
        });
      },
      async lineage(id) {
        await delay();
        const s = load();
        const inc = s.incidents.find((i) => i.id === id);
        if (!inc) notFound("Incident");
        const evidence = s.evidence.filter((e) => e.incidentId === id && e.fingerprint?.pHash);
        const representedMedia = new Set(evidence.map((e) => e.mediaId).filter(Boolean));
        const inputs: LineageInput[] = [
          ...s.media
            .filter((m) => inc.linkedMediaIds.includes(m.id) && !representedMedia.has(m.id))
            .map((m) => ({
              id: m.id, refType: "media" as const, refId: m.id, isOriginal: true, label: m.title,
              blobKey: m.blobKey, platform: m.consent.sharedWhere, at: m.addedAt, sensitive: false, fingerprint: m.fingerprint,
            })),
          ...evidence.map((e) => ({
            id: e.id, refType: "evidence" as const, refId: e.id, isOriginal: e.kind === "original", label: e.label,
            blobKey: e.blobKey, platform: e.sourcePlatform, at: e.capturedAt ?? e.addedAt, sensitive: e.sensitive, fingerprint: e.fingerprint,
          })),
        ];
        return buildLineage(inputs);
      },
      async report(id) {
        await delay();
        const s = load();
        const inc = s.incidents.find((i) => i.id === id);
        if (!inc) notFound("Incident");
        const lineage = await api.incidents.lineage(id);
        return {
          generatedAt: now(),
          reportId: `MG-${id.slice(-6).toUpperCase()}-${Date.now().toString(36).slice(-5).toUpperCase()}`,
          incident: withStats(s, inc),
          evidence: s.evidence.filter((e) => e.incidentId === id).sort((a, b) => a.addedAt.localeCompare(b.addedAt)),
          lineage,
          consent: s.consent.filter((c) => c.incidentId === id || inc.linkedMediaIds.includes(c.mediaId)),
          media: s.media.filter((m) => inc.linkedMediaIds.includes(m.id)),
          takedowns: s.takedowns.filter((t) => t.incidentId === id),
          timeline: s.timeline.filter((t) => t.incidentId === id).sort((a, b) => a.at.localeCompare(b.at)),
        };
      },
      async markReportExported(id, evidenceIds) {
        mutate((s) => {
          addTimeline(s, { incidentId: id, type: "report", title: "Evidence report exported", detail: `${evidenceIds.length} evidence items included` });
          evidenceIds.forEach((evidenceId) => addAudit(s, { action: "included_in_report", evidenceId, incidentId: id }));
        });
      },
    },

    evidence: {
      async list(filter) {
        await ready();
        await delay();
        return load()
          .evidence.filter((e) => (!filter?.incidentId || e.incidentId === filter.incidentId) && (!filter?.kind || e.kind === filter.kind))
          .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
      },
      async get(id) {
        await delay();
        const e = load().evidence.find((x) => x.id === id);
        if (!e) notFound("Evidence");
        return e;
      },
      async add(input) {
        const id = uid("ev");
        const item: EvidenceItem = {
          id,
          incidentId: input.incidentId,
          kind: input.kind,
          label: input.label,
          note: input.note,
          url: input.url,
          sourcePlatform: input.sourcePlatform,
          capturedAt: input.capturedAt,
          sensitive: input.sensitive,
          mediaId: input.mediaId,
          addedAt: now(),
        };
        let processed: ProcessedMedia | undefined;
        if (input.file) {
          processed = await processMedia(input.file);
          item.fileName = input.file.name;
          item.mimeType = input.file.mimeType;
          item.size = input.file.size;
          item.fingerprint = processed.fingerprint;
          Object.assign(item, await storeProcessed(id, input.file, processed));
          disposeProcessed(processed, input.file.uri);
        }
        mutate((s) => {
          s.evidence.push(item);
          touchIncident(s, item.incidentId);
          addAudit(s, { action: "uploaded", evidenceId: id, incidentId: item.incidentId, detail: item.fileName ?? item.url });
          if (item.fingerprint) {
            addAudit(s, {
              action: "fingerprinted", evidenceId: id, incidentId: item.incidentId,
              detail: item.fingerprint.keyframes ? `SHA-256 + ${item.fingerprint.keyframes.length} keyframe hashes` : "SHA-256, pHash, dHash generated",
            });
          }
          addTimeline(s, { incidentId: item.incidentId, type: "evidence", title: `Evidence added: ${item.label}` });
        });

        // Suspected images are analysed straight away against the incident's original.
        if (item.kind === "suspected" && processed?.kind === "image") {
          const s = load();
          const inc = s.incidents.find((i) => i.id === item.incidentId);
          const originalEvidence = s.evidence.find((e) => e.incidentId === item.incidentId && e.kind === "original" && e.fingerprint?.pHash);
          const originalMedia = s.media.find((m) => inc?.linkedMediaIds.includes(m.id));
          const ref: ItemRef | undefined = originalEvidence
            ? { refType: "evidence", refId: originalEvidence.id }
            : originalMedia
              ? { refType: "media", refId: originalMedia.id }
              : undefined;
          try {
            await api.evidence.analyse(id, ref);
          } catch (e) {
            console.warn("[mirrorgard:mock] auto-analysis failed", e);
          }
        }
        return load().evidence.find((e) => e.id === id)!;
      },
      async update(id, patch) {
        await delay();
        return mutate((s) => {
          const e = s.evidence.find((x) => x.id === id);
          if (!e) notFound("Evidence");
          Object.assign(e, patch);
          return e;
        });
      },
      async remove(id) {
        await delay();
        const e = load().evidence.find((x) => x.id === id);
        if (!e) return;
        await Promise.all([deleteBlob(e.blobKey), deleteBlob(e.fileKey), deleteBlob(e.integrity?.elaBlobKey)]);
        mutate((s) => {
          s.evidence = s.evidence.filter((x) => x.id !== id);
          addAudit(s, { action: "deleted", evidenceId: id, incidentId: e.incidentId, detail: e.label });
          addTimeline(s, { incidentId: e.incidentId, type: "evidence", title: `Evidence deleted: ${e.label}` });
        });
      },
      async analyse(id, original) {
        const item = load().evidence.find((x) => x.id === id);
        if (!item) notFound("Evidence");
        const stored = await fileFor(item.fileKey ?? item.blobKey);
        if (!stored) throw new Error("No file stored for this item");
        const source: MediaSource = {
          uri: stored.uri,
          mimeType: stored.mimeType,
          name: item.fileName,
          size: item.size ?? fileBytesSize(stored.uri),
        };
        // Fingerprints were computed when the item was added — reuse them.
        const kind: ProcessedMedia["kind"] = isVideo(stored.mimeType) ? "video" : stored.mimeType.startsWith("image/") ? "image" : "other";
        const processed: ProcessedMedia = {
          kind,
          fingerprint: item.fingerprint ?? (await processMedia(source)).fingerprint,
          image: kind === "image" ? await sourceImage(item.fileKey ?? item.blobKey) : undefined,
        };
        const orig = original ? await loadRef(original) : undefined;
        const result = await analyseIntegrity(
          source,
          processed,
          orig?.fingerprint ? { fingerprint: orig.fingerprint, image: orig.image } : undefined,
        );
        let elaBlobKey: string | undefined;
        if (result.elaUri) {
          elaBlobKey = `ela:${id}`;
          await putBlob(elaBlobKey, result.elaUri, "image/png");
        }
        // Keep model-based / server indicators returned earlier by the server, if any.
        const previousModel = item.integrity?.indicators.filter((i) => i.source === "model" || i.source === "server") ?? [];
        const report = {
          ...result.report,
          fileName: item.fileName,
          indicators: [...result.report.indicators, ...previousModel],
          modelAnalysis: previousModel.length > 0,
          elaBlobKey,
        };
        return mutate((s) => {
          const e = s.evidence.find((x) => x.id === id)!;
          e.integrity = report;
          addAudit(s, { action: "analysed", evidenceId: id, incidentId: e.incidentId, detail: orig ? `Compared with ${orig.label}` : undefined });
          addTimeline(s, {
            incidentId: e.incidentId,
            type: "analysis",
            title: `Integrity analysis: ${e.label}`,
            detail: report.summary.headline,
          });
          return report;
        });
      },
      async compare(a, b) {
        const [ra, rb] = await Promise.all([loadRef(a), loadRef(b)]);
        if (!ra.fingerprint || !rb.fingerprint) throw new Error("Both items need fingerprints to compare");
        const hc = compareFingerprints(ra.fingerprint, rb.fingerprint);
        const result: ComparisonResult = { ...hc, changedArea: 0, alignable: false };
        if (ra.image && rb.image && !hc.exactMatch) {
          const diff = await differenceMap(ra.image, rb.image);
          const key = `tmp:diff:${a.refId}:${b.refId}:${Date.now().toString(36)}`;
          putTempBlob(key, diff.uri, "image/png");
          Object.assign(result, {
            diffBlobKey: key,
            changedArea: diff.changedArea,
            changedRegion: diff.region,
            alignable: diff.alignable,
            relationship: refineRelationship(result.relationship, diff.alignable, diff.changedArea),
          });
        }
        return result;
      },
      async audit(filter) {
        await delay(80, 160);
        return load()
          .audit.filter((a) => (!filter?.evidenceId || a.evidenceId === filter.evidenceId) && (!filter?.incidentId || a.incidentId === filter.incidentId))
          .sort((a, b) => b.at.localeCompare(a.at));
      },
      async logView(id) {
        mutate((s) => {
          const e = s.evidence.find((x) => x.id === id);
          if (e) addAudit(s, { action: "viewed", evidenceId: id, incidentId: e.incidentId, detail: "Revealed sensitive preview" });
        });
      },
      async exportPackage(ids) {
        const s = load();
        const items = s.evidence.filter((e) => ids.includes(e.id));
        const zip = new JSZip();
        const manifest = [];
        for (const e of items) {
          const inc = s.incidents.find((i) => i.id === e.incidentId);
          let path: string | undefined;
          const key = e.fileKey ?? e.blobKey;
          if (key?.startsWith("seed:")) {
            path = `evidence/${e.id}.svg`;
            zip.file(path, placeholderSvg(key));
          } else {
            const stored = await fileFor(key);
            if (stored) {
              const ext = e.fileName?.split(".").pop() ?? stored.uri.split(".").pop() ?? "bin";
              path = `evidence/${e.id}.${ext}`;
              zip.file(path, await new File(stored.uri).bytes());
            }
          }
          manifest.push({
            id: e.id,
            incident: inc?.title,
            kind: e.kind,
            label: e.label,
            file: path ?? null,
            originalFileName: e.fileName ?? null,
            sha256: e.fingerprint?.sha256 ?? null,
            perceptualHash: e.fingerprint?.pHash || null,
            url: e.url ?? null,
            sourcePlatform: e.sourcePlatform ?? null,
            capturedAt: e.capturedAt ?? null,
            addedAt: e.addedAt,
            note: e.note ?? null,
          });
        }
        const audit = s.audit.filter((a) => a.evidenceId && ids.includes(a.evidenceId));
        zip.file("manifest.json", JSON.stringify({ exportedAt: now(), exportedBy: sessionUserName(), items: manifest }, null, 2));
        zip.file("audit-trail.json", JSON.stringify(audit, null, 2));
        zip.file(
          "README.txt",
          [
            "MIRRORGARD evidence package",
            "",
            "Each file under evidence/ is listed in manifest.json with its SHA-256 hash.",
            "To verify a file has not changed since it was added, compute its SHA-256 and compare:",
            "  Windows:  certutil -hashfile <file> SHA256",
            "  macOS:    shasum -a 256 <file>",
            "  Linux:    sha256sum <file>",
            "",
            "Note: demo-mode sample items are illustrations and their hashes are illustrative.",
          ].join("\n"),
        );
        mutate((st) => ids.forEach((id) => {
          const e = st.evidence.find((x) => x.id === id);
          if (e) addAudit(st, { action: "exported", evidenceId: id, incidentId: e.incidentId, detail: "Evidence package (.zip)" });
        }));
        const bytes = await zip.generateAsync({ type: "uint8array" });
        const name = `mirrorgard-evidence-${new Date().toISOString().slice(0, 10)}.zip`;
        return { uri: await writeTempBytes(name, bytes), name, mimeType: "application/zip" };
      },
    },

    media: {
      async list() {
        await ready();
        await delay();
        const s = load();
        finalizeScans(s);
        return [...s.media].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
      },
      async get(id) {
        await delay();
        const m = load().media.find((x) => x.id === id);
        if (!m) notFound("Media");
        return m;
      },
      async register({ file, title, consent, storeCopy }) {
        const processed = await processMedia(file);
        if (processed.kind === "other") throw new Error("Only images and videos can be registered.");
        const id = uid("med");
        let blobKey: string | undefined;
        let fileKey: string | undefined;
        if (storeCopy) ({ fileKey, blobKey } = await storeProcessed(id, file, processed));
        disposeProcessed(processed, file.uri);
        const s = load();
        const media = {
          id, title, kind: processed.kind, fileName: file.name, mimeType: file.mimeType, size: file.size, addedAt: now(),
          fingerprint: processed.fingerprint, storedCopy: storeCopy, blobKey, fileKey, consent,
          protection: { stopNcii: "not_started" as const }, discovery: { openMatches: 0 },
        };
        s.media.push(media);
        await appendLedger(s, { mediaId: id, type: "declaration", declaration: consent });
        mutate(() => undefined);
        return media;
      },
      async update(id, patch) {
        await delay();
        const s = load();
        const m = s.media.find((x) => x.id === id);
        if (!m) notFound("Media");
        if (patch.title) m.title = patch.title;
        if (patch.consent) {
          m.consent = patch.consent;
          await appendLedger(s, { mediaId: id, type: "update", declaration: patch.consent });
        }
        mutate(() => undefined);
        return m;
      },
      async remove(id) {
        await delay();
        const m = load().media.find((x) => x.id === id);
        if (!m) return;
        await Promise.all([deleteBlob(m.blobKey), deleteBlob(m.fileKey)]);
        const s = load();
        s.media = s.media.filter((x) => x.id !== id);
        s.consent = s.consent.filter((c) => c.mediaId !== id);
        s.results = s.results.filter((r) => r.mediaId !== id);
        s.incidents.forEach((i) => (i.linkedMediaIds = i.linkedMediaIds.filter((x) => x !== id)));
        await rechain(s);
        mutate(() => undefined);
      },
    },

    consent: {
      async list(filter) {
        await ready();
        await delay();
        return load()
          .consent.filter((c) => (!filter?.mediaId || c.mediaId === filter.mediaId) && (!filter?.incidentId || c.incidentId === filter.incidentId))
          .sort((a, b) => b.at.localeCompare(a.at));
      },
      async append(input) {
        await delay();
        const s = load();
        const entry = await appendLedger(s, input);
        const m = s.media.find((x) => x.id === input.mediaId);
        if (m && input.type === "update") m.consent = input.declaration;
        if (input.incidentId) {
          addTimeline(s, {
            incidentId: input.incidentId,
            type: "consent",
            title: input.type === "misuse_reported" ? "Misuse recorded in consent ledger" : "Consent ledger updated",
            detail: m?.title,
          });
          touchIncident(s, input.incidentId);
        }
        mutate(() => undefined);
        return entry;
      },
      async verify() {
        await delay(400, 700);
        return verifyChain(load().consent);
      },
    },

    lab: {
      async analyse(file, original) {
        const processed = await processMedia(file);
        const origProcessed = original ? await processMedia(original) : undefined;
        const result = await analyseIntegrity(
          file,
          processed,
          origProcessed ? { fingerprint: origProcessed.fingerprint, image: origProcessed.image } : undefined,
        );
        disposeProcessed(processed, file.uri);
        if (origProcessed && original) disposeProcessed(origProcessed, original.uri);
        const stamp = Date.now().toString(36);
        let elaBlobKey: string | undefined;
        let diffBlobKey: string | undefined;
        if (result.elaUri) putTempBlob((elaBlobKey = `tmp:ela:${stamp}`), result.elaUri, "image/png");
        if (result.diffUri) putTempBlob((diffBlobKey = `tmp:diff:${stamp}`), result.diffUri, "image/png");
        return {
          fingerprint: processed.fingerprint,
          report: { ...result.report, elaBlobKey },
          original: origProcessed ? { fingerprint: origProcessed.fingerprint } : undefined,
          comparison: result.comparison ? { ...result.comparison, diffBlobKey } : undefined,
        };
      },
    },

    takedowns: {
      async list(filter) {
        await ready();
        await delay();
        return load()
          .takedowns.filter((t) => !filter?.incidentId || t.incidentId === filter.incidentId)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      },
      async create(input) {
        await delay(250, 450);
        return mutate((s) => {
          const at = now();
          const t: TakedownRequest = {
            ...input,
            id: uid("td"),
            createdAt: at,
            updatedAt: at,
            submittedAt: input.status === "draft" ? undefined : at,
            followUpAt: input.status === "draft" ? undefined : new Date(Date.now() + 3 * DAY).toISOString(),
            history: [{ at, status: input.status }],
          };
          s.takedowns.push(t);
          touchIncident(s, input.incidentId);
          addTimeline(s, {
            incidentId: input.incidentId,
            type: "takedown",
            title: input.status === "draft" ? `Takedown drafted for ${PLATFORM_NAME[input.platformId]}` : `Takedown submitted to ${PLATFORM_NAME[input.platformId]}`,
            detail: input.referenceNumber ? `Ref. ${input.referenceNumber}` : undefined,
          });
          if (input.reportedAccount) {
            const existing = s.identifiers.find((x) => x.value.toLowerCase() === input.reportedAccount!.toLowerCase());
            if (existing) {
              existing.occurrences++;
              existing.lastSeen = at;
              if (!existing.incidentIds.includes(input.incidentId)) existing.incidentIds.push(input.incidentId);
            } else {
              s.identifiers.push({
                id: uid("idn"), type: "account", value: input.reportedAccount, platform: PLATFORM_NAME[input.platformId],
                incidentIds: [input.incidentId], firstSeen: at, lastSeen: at, occurrences: 1,
              });
            }
          }
          return t;
        });
      },
      async update(id, patch) {
        await delay();
        return mutate((s) => {
          const t = s.takedowns.find((x) => x.id === id);
          if (!t) notFound("Takedown request");
          const at = now();
          if (patch.status && patch.status !== t.status) {
            t.history.push({ at, status: patch.status, note: patch.note });
            if (patch.status === "submitted" && !t.submittedAt) t.submittedAt = at;
            const verb = {
              draft: "moved back to draft", submitted: "submitted", pending: "is pending review", removed: "removed the content",
              rejected: "rejected the request", escalated: "request escalated",
            }[patch.status];
            addTimeline(s, {
              incidentId: t.incidentId,
              type: "takedown",
              title: `${PLATFORM_NAME[t.platformId]} ${verb}`,
              detail: patch.note,
            });
            t.status = patch.status;
            if (patch.status === "removed" || patch.status === "rejected") t.followUpAt = undefined;
          } else if (patch.note) {
            t.history.push({ at, status: t.status, note: patch.note });
          }
          if (patch.referenceNumber !== undefined) t.referenceNumber = patch.referenceNumber;
          if (patch.followUpAt !== undefined) t.followUpAt = patch.followUpAt;
          t.updatedAt = at;
          touchIncident(s, t.incidentId);
          return t;
        });
      },
      async remove(id) {
        await delay();
        mutate((s) => void (s.takedowns = s.takedowns.filter((t) => t.id !== id)));
      },
      async platforms() {
        return PLATFORM_GUIDES;
      },
    },

    discovery: {
      async scans() {
        await ready();
        await delay(100, 200);
        return mutate((s) => {
          finalizeScans(s);
          return [...s.scans].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
        });
      },
      async results(filter) {
        await delay();
        return mutate((s) => {
          finalizeScans(s);
          return s.results
            .filter((r) => (!filter?.scanId || r.scanId === filter.scanId) && (!filter?.mediaId || r.mediaId === filter.mediaId) && (!filter?.status || r.status === filter.status))
            .sort((a, b) => b.similarity - a.similarity);
        });
      },
      async start(mediaIds) {
        await delay(300, 500);
        return mutate((s) => {
          const scan = {
            id: uid("scan"), mediaIds, startedAt: now(), status: "running" as const, resultCount: 0,
            sourcesSearched: ["Reverse-image search API (demo)", "Public web index (demo)"],
          };
          s.scans.push(scan);
          return scan;
        });
      },
      async review(resultId, status, incidentId) {
        await delay();
        return mutate((s) => {
          const r = s.results.find((x) => x.id === resultId);
          if (!r) notFound("Result");
          r.status = status;
          if (status === "confirmed" && incidentId) {
            r.incidentId = incidentId;
            const e: EvidenceItem = {
              id: uid("ev"), incidentId, kind: "url", label: `Found by exposure scan — ${r.domain}`, url: r.url,
              addedAt: now(), capturedAt: r.firstSeen, sensitive: true,
              note: `${Math.round(r.similarity * 100)}% visual similarity to a protected image.`,
            };
            s.evidence.push(e);
            addAudit(s, { action: "uploaded", evidenceId: e.id, incidentId, detail: r.url });
            addTimeline(s, { incidentId, type: "discovery", title: `Exposure match confirmed on ${r.domain}`, detail: "Added to evidence" });
            touchIncident(s, incidentId);
          }
          const m = s.media.find((x) => x.id === r.mediaId);
          if (m) m.discovery.openMatches = s.results.filter((x) => x.mediaId === m.id && x.status === "needs_review").length;
          return r;
        });
      },
    },

    recurrence: {
      async checks() {
        await ready();
        await delay();
        return [...load().checks].sort((a, b) => b.at.localeCompare(a.at));
      },
      async check(file, sourceUrl) {
        const processed = await processMedia(file);
        if (processed.kind === "other") throw new Error("Upload an image or a video to check.");
        const id = uid("chk");
        const { blobKey } = await storeProcessed(id, file, processed);
        disposeProcessed(processed, file.uri);
        const s = load();
        const candidates: RecurrenceMatch[] = [];
        for (const e of s.evidence) {
          if (!e.fingerprint?.pHash) continue;
          const c = compareFingerprints(e.fingerprint, processed.fingerprint);
          if (c.relationship !== "unrelated")
            candidates.push({ refType: "evidence", refId: e.id, incidentId: e.incidentId, label: e.label, blobKey: e.blobKey, similarity: c.similarity, relationship: c.relationship });
        }
        for (const m of s.media) {
          const c = compareFingerprints(m.fingerprint, processed.fingerprint);
          if (c.relationship !== "unrelated")
            candidates.push({ refType: "media", refId: m.id, label: m.title, blobKey: m.blobKey, similarity: c.similarity, relationship: c.relationship });
        }
        candidates.sort((a, b) => b.similarity - a.similarity);
        const check = {
          id, at: now(), fileName: file.name, blobKey, fingerprint: processed.fingerprint, sourceUrl,
          matches: candidates.slice(0, 6),
          status: candidates.length ? ("needs_review" as const) : ("no_match" as const),
        };
        mutate((st) => st.checks.push(check));
        return check;
      },
      async resolve(checkId, resolution) {
        await delay();
        return mutate((s) => {
          const c = s.checks.find((x) => x.id === checkId);
          if (!c) notFound("Check");
          if (resolution.type === "dismiss") {
            c.status = "dismissed";
            return c;
          }
          c.status = "linked";
          c.linkedIncidentId = resolution.incidentId;
          const top = c.matches[0];
          const e: EvidenceItem = {
            id: uid("ev"), incidentId: resolution.incidentId, kind: "suspected",
            label: `Re-upload found ${formatDayMonth(c.at)}`,
            fileName: c.fileName, url: c.sourceUrl, addedAt: now(), capturedAt: c.at,
            fingerprint: c.fingerprint, blobKey: c.blobKey, fileKey: `file:${c.id}`, sensitive: true,
            note: top ? `${Math.round(top.similarity * 100)}% match to “${top.label}”.` : undefined,
          };
          s.evidence.push(e);
          addAudit(s, { action: "uploaded", evidenceId: e.id, incidentId: resolution.incidentId, detail: "Linked from reupload check" });
          addTimeline(s, {
            incidentId: resolution.incidentId,
            type: "recurrence",
            title: "Re-upload matched to this incident",
            detail: top ? `${Math.round(top.similarity * 100)}% visual similarity` : undefined,
          });
          if (c.sourceUrl) {
            const existing = s.identifiers.find((x) => x.value === c.sourceUrl);
            if (existing) {
              existing.occurrences++;
              existing.lastSeen = now();
            } else {
              s.identifiers.push({
                id: uid("idn"), type: "url", value: c.sourceUrl, incidentIds: [resolution.incidentId],
                firstSeen: c.at, lastSeen: c.at, occurrences: 1,
              });
            }
          }
          touchIncident(s, resolution.incidentId);
          return c;
        });
      },
      async identifiers() {
        await ready();
        await delay();
        return [...load().identifiers].sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
      },
      async addIdentifier({ type, value, platform, incidentId }) {
        await delay();
        return mutate((s) => {
          const existing = s.identifiers.find((x) => x.value.toLowerCase() === value.toLowerCase());
          if (existing) {
            existing.occurrences++;
            existing.lastSeen = now();
            if (!existing.incidentIds.includes(incidentId)) existing.incidentIds.push(incidentId);
            return existing;
          }
          const idn = { id: uid("idn"), type, value, platform, incidentIds: [incidentId], firstSeen: now(), lastSeen: now(), occurrences: 1 };
          s.identifiers.push(idn);
          return idn;
        });
      },
    },

    protection: {
      async partners() {
        return STOPNCII_PARTNERS;
      },
      async cases() {
        await ready();
        await delay();
        return [...load().protectionCases].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async recordCase(input) {
        await delay();
        return mutate((s) => {
          const pc = { ...input, id: uid("pc"), createdAt: now() };
          s.protectionCases.push(pc);
          if (input.service === "stopncii") {
            s.media.filter((m) => input.mediaIds.includes(m.id)).forEach((m) => (m.protection = { stopNcii: "submitted", caseRef: input.caseNumber || "Saved offline" }));
          }
          return pc;
        });
      },
      async removeCase(id) {
        await delay();
        mutate((s) => void (s.protectionCases = s.protectionCases.filter((c) => c.id !== id)));
      },
    },

    resources: {
      async list() {
        return SUPPORT_RESOURCES;
      },
    },

    assistant: {
      async history() {
        await ready();
        return load().assistant;
      },
      async send(text) {
        const userMsg: AssistantMessage = { id: uid("msg"), role: "user", content: text, at: now() };
        mutate((s) => s.assistant.push(userMsg));
        await delay(700, 1300);
        const reply = assistantReply(text);
        const botMsg: AssistantMessage = { id: uid("msg"), role: "assistant", at: now(), ...reply };
        mutate((s) => s.assistant.push(botMsg));
        return [userMsg, botMsg];
      },
      async clear() {
        mutate((s) => void (s.assistant = []));
      },
    },

    files: {
      async url(key) {
        if (key.startsWith("seed:")) return placeholderDataUrl(key);
        const f = blobFile(key);
        if (!f) throw new Error("File not found");
        return f.uri;
      },
    },

    account: {
      async exportAll() {
        const s = load();
        const session = readSession();
        const name = `mirrorgard-export-${new Date().toISOString().slice(0, 10)}.json`;
        const uri = await writeTempText(name, JSON.stringify({ exportedAt: now(), user: session?.user, data: s }, null, 2));
        return { uri, name, mimeType: "application/json" };
      },
      async deleteAll() {
        await delay(400, 700);
        const session = readSession();
        wipeState();
        replaceState(emptyState());
        await clearBlobs();
        if (session) saveUsers(loadUsers().filter((u) => u.id !== session.user.id));
        writeSession(null);
      },
      async resetDemo() {
        await delay(300, 500);
        await clearBlobs();
        replaceState(await buildSeed());
      },
    },
  };
  return detach(api);
}

/*
 * The store keeps one in-memory state object and edits it in place. Everything
 * handed to the UI must therefore be a copy: React Query's structural sharing
 * and the React Compiler compare by reference, so a live object that is later
 * mutated in place looks "unchanged" and the screen never updates.
 */
function clone<T>(value: T): T {
  if (Array.isArray(value)) return value.map(clone) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = clone(v);
    return out as T;
  }
  return value;
}

/** Wraps every method so its result (sync or async) is a detached copy. */
function detach<T extends object>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === "function") {
      out[key] = (...args: unknown[]) => {
        const result = (value as (...a: unknown[]) => unknown)(...args);
        return result instanceof Promise ? result.then(clone) : clone(result);
      };
    } else if (value && typeof value === "object") {
      out[key] = detach(value as object);
    } else {
      out[key] = value;
    }
  }
  return out as T;
}
