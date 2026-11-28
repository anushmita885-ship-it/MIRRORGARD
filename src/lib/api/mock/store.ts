/**
 * Mock persistence: structured state in the device key-value store, files in
 * the app's private document folder. Only used in mock mode (the default).
 */
import * as Crypto from "expo-crypto";
import { clearBlobs as clearFiles, deleteBlob as deleteFile, putFile, putTempFile } from "@/lib/files";
import { kv } from "@/lib/storage";
import type {
  AssistantMessage,
  AuditEvent,
  ConsentEntry,
  DiscoveryResult,
  DiscoveryScan,
  EvidenceItem,
  Incident,
  ProtectedMedia,
  ProtectionCase,
  RecurrenceCheck,
  Session,
  TakedownRequest,
  TimelineEvent,
  TrackedIdentifier,
  User,
} from "../types";

export type StoredIncident = Omit<Incident, "stats">;

export interface MockState {
  version: 1;
  incidents: StoredIncident[];
  evidence: EvidenceItem[];
  media: ProtectedMedia[];
  consent: ConsentEntry[];
  timeline: TimelineEvent[];
  audit: AuditEvent[];
  takedowns: TakedownRequest[];
  scans: DiscoveryScan[];
  results: DiscoveryResult[];
  checks: RecurrenceCheck[];
  identifiers: TrackedIdentifier[];
  protectionCases: ProtectionCase[];
  assistant: AssistantMessage[];
}

const STATE_KEY = "mg.mock.state.v1";
const USERS_KEY = "mg.mock.users.v1";
export const SESSION_KEY = "mg.session.v1";

export function emptyState(): MockState {
  return {
    version: 1,
    incidents: [],
    evidence: [],
    media: [],
    consent: [],
    timeline: [],
    audit: [],
    takedowns: [],
    scans: [],
    results: [],
    checks: [],
    identifiers: [],
    protectionCases: [],
    assistant: [],
  };
}

let cache: MockState | null = null;

export function hasState(): boolean {
  return kv.get(STATE_KEY) !== null;
}

export function load(): MockState {
  if (cache) return cache;
  try {
    const raw = kv.get(STATE_KEY);
    cache = raw ? { ...emptyState(), ...(JSON.parse(raw) as MockState) } : emptyState();
  } catch {
    cache = emptyState();
  }
  return cache;
}

export function save(state: MockState) {
  cache = state;
  try {
    kv.set(STATE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn("[mirrorgard:mock] could not persist state", e);
  }
}

export function replaceState(state: MockState) {
  save(state);
}

export function wipeState() {
  cache = null;
  kv.remove(STATE_KEY);
}

/** Load → mutate → save in one step. */
export function mutate<T>(fn: (s: MockState) => T): T {
  const s = load();
  const result = fn(s);
  save(s);
  return result;
}

/* ───── Users & session ───── */

type StoredUser = User & { password: string };

export function loadUsers(): StoredUser[] {
  try {
    return JSON.parse(kv.get(USERS_KEY) ?? "[]") as StoredUser[];
  } catch {
    return [];
  }
}

export function saveUsers(users: StoredUser[]) {
  kv.set(USERS_KEY, JSON.stringify(users));
}

export function readSession(): Session | null {
  try {
    const raw = kv.get(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function writeSession(session: Session | null) {
  if (session) kv.set(SESSION_KEY, JSON.stringify(session));
  else kv.remove(SESSION_KEY);
}

/* ───── Files ───── */

export async function putBlob(key: string, uri: string, mimeType: string) {
  await putFile(key, uri, mimeType);
}
export function putTempBlob(key: string, uri: string, mimeType: string) {
  putTempFile(key, uri, mimeType);
}
export async function deleteBlob(key?: string) {
  deleteFile(key);
}
export async function clearBlobs() {
  clearFiles();
}

/* ───── Utilities ───── */

export const now = () => new Date().toISOString();

export function uid(prefix: string) {
  const rand = Crypto.getRandomValues(new Uint32Array(2));
  return `${prefix}_${rand[0].toString(36)}${rand[1].toString(36)}`.slice(0, prefix.length + 12);
}

/** Simulated network latency so loading states are exercised in demo mode. */
export function delay(min = 120, max = 360) {
  return new Promise((r) => setTimeout(r, min + Math.random() * (max - min)));
}

export function notFound(what: string): never {
  throw new Error(`${what} not found`);
}

export function addTimeline(s: MockState, event: Omit<TimelineEvent, "id" | "at"> & { at?: string }) {
  const e: TimelineEvent = { id: uid("evt"), at: event.at ?? now(), ...event };
  s.timeline.push(e);
  return e;
}

export function addAudit(s: MockState, event: Omit<AuditEvent, "id" | "at"> & { at?: string }) {
  const e: AuditEvent = { id: uid("aud"), at: event.at ?? now(), ...event };
  s.audit.push(e);
  return e;
}

export function touchIncident(s: MockState, incidentId?: string) {
  const inc = s.incidents.find((i) => i.id === incidentId);
  if (inc) inc.updatedAt = now();
}
