/**
 * Remembers which on-device records are linked to which server records.
 * Records are created on the phone first (so the app works offline and stays
 * the user's own copy), then mirrored best-effort.
 *
 * Links are kept per server account and only the signed-in account's links
 * are used, so nothing from one account is ever written to another.
 */
import { useSyncExternalStore } from "react";
import { kv } from "@/lib/storage";
import type { RemoteId } from "./types";

/**
 * incident: case ↔ server incident
 * image:    evidence item / photo ↔ privately uploaded server image record
 * trace:    exposure result ↔ image-trace match
 * media, consent, takedown: planned server modules
 */
export type SyncKind = "media" | "incident" | "consent" | "takedown" | "image" | "trace";

export interface SyncRecord {
  remoteId?: RemoteId;
  syncedAt?: string;
  /** The server's updated_at after our last write or read, to spot edits made elsewhere */
  remoteUpdatedAt?: string;
  error?: string;
  /** Changed on the phone while the server couldn't be reached; sent at the next sync */
  dirty?: boolean;
}

interface AccountLinks {
  records: Record<string, SyncRecord>;
  /** Server incidents deleted on this phone, so they aren't brought back */
  deleted: RemoteId[];
}

interface SyncState {
  /** Server user id whose links are in use */
  current?: string;
  accounts: Record<string, AccountLinks>;
}

const KEY = "mg.backend.sync.v2";
const NO_LINKS: AccountLinks = { records: {}, deleted: [] };

let cachedRaw: string | null | undefined;
let cached: SyncState = { accounts: {} };

function read(): SyncState {
  const raw = kv.get(KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cached = raw ? { accounts: {}, ...(JSON.parse(raw) as Partial<SyncState>) } : { accounts: {} };
    } catch {
      cached = { accounts: {} };
    }
  }
  return cached;
}

function links(s = read()): AccountLinks {
  return (s.current && s.accounts[s.current]) || NO_LINKS;
}

function writeLinks(next: AccountLinks) {
  const s = read();
  if (!s.current) return;
  kv.set(KEY, JSON.stringify({ ...s, accounts: { ...s.accounts, [s.current]: next } }));
}

const k = (kind: SyncKind, localId: string) => `${kind}:${localId}`;

/** Switches to this server account's links (call after signing in). */
export function bindSyncAccount(accountId: string) {
  const s = read();
  if (s.current === accountId && s.accounts[accountId]) return;
  kv.set(KEY, JSON.stringify({ current: accountId, accounts: { ...s.accounts, [accountId]: s.accounts[accountId] ?? NO_LINKS } }));
}

export function getSync(kind: SyncKind, localId: string): SyncRecord | undefined {
  return links().records[k(kind, localId)];
}

export function remoteIdOf(kind: SyncKind, localId: string) {
  return getSync(kind, localId)?.remoteId;
}

/** The local id linked to a server record, if any. */
export function localIdOf(kind: SyncKind, remoteId: RemoteId): string | undefined {
  const prefix = `${kind}:`;
  for (const [key, rec] of Object.entries(links().records)) {
    if (key.startsWith(prefix) && rec.remoteId === remoteId) return key.slice(prefix.length);
  }
  return undefined;
}

/** Local ids of this kind still waiting to be created on the server (offline, or the write failed). */
export function pendingCreates(kind: SyncKind): string[] {
  const prefix = `${kind}:`;
  return Object.entries(links().records)
    .filter(([key, rec]) => key.startsWith(prefix) && !rec.remoteId && rec.error)
    .map(([key]) => key.slice(prefix.length));
}

/** Local ids of this kind with edits the server hasn't received yet. */
export function pendingEdits(kind: SyncKind): string[] {
  const prefix = `${kind}:`;
  return Object.entries(links().records)
    .filter(([key, rec]) => key.startsWith(prefix) && rec.remoteId && rec.dirty)
    .map(([key]) => key.slice(prefix.length));
}

/** Server ids deleted on this phone (to close them on the server). */
export function remoteDeletions(): RemoteId[] {
  return links().deleted;
}

export function setSync(kind: SyncKind, localId: string, rec: SyncRecord) {
  const l = links();
  writeLinks({ ...l, records: { ...l.records, [k(kind, localId)]: rec } });
}

export function forgetSync(kind: SyncKind, localId: string) {
  const l = links();
  const records = { ...l.records };
  delete records[k(kind, localId)];
  writeLinks({ ...l, records });
}

export function markRemoteDeleted(remoteId: RemoteId) {
  const l = links();
  if (!l.deleted.includes(remoteId)) writeLinks({ ...l, deleted: [...l.deleted, remoteId] });
}

export function isRemoteDeleted(remoteId: RemoteId) {
  return links().deleted.includes(remoteId);
}

export function clearSync() {
  kv.remove(KEY);
}

export function useSyncRecord(kind: SyncKind, localId?: string) {
  const s = useSyncExternalStore((cb) => kv.subscribe(KEY, cb), read, read);
  return localId ? links(s).records[k(kind, localId)] : undefined;
}

/** Runs a server write and records the outcome. Never throws. */
export async function mirror(
  kind: SyncKind,
  localId: string,
  write: () => Promise<{ id: RemoteId; updated_at?: string } | undefined>,
): Promise<RemoteId | undefined> {
  try {
    const res = await write();
    const prev = getSync(kind, localId);
    const remoteId = res?.id !== undefined ? String(res.id) : prev?.remoteId;
    setSync(kind, localId, { remoteId, syncedAt: new Date().toISOString(), remoteUpdatedAt: res?.updated_at ?? prev?.remoteUpdatedAt });
    return remoteId;
  } catch (e) {
    setSync(kind, localId, { ...getSync(kind, localId), error: (e as Error).message });
    return undefined;
  }
}
