import { sha256Hex } from "@/lib/imaging/hash";
import type { ConsentEntry } from "./types";

export const GENESIS_HASH = "0".repeat(64);

/** Canonical content of a ledger entry — what its hash commits to. */
function canonical(entry: Omit<ConsentEntry, "hash">) {
  return JSON.stringify({
    id: entry.id,
    mediaId: entry.mediaId,
    at: entry.at,
    type: entry.type,
    declaration: {
      sharedWhere: entry.declaration.sharedWhere,
      audience: entry.declaration.audience,
      intendedContext: entry.declaration.intendedContext,
      permittedUse: entry.declaration.permittedUse,
    },
    note: entry.note ?? null,
    incidentId: entry.incidentId ?? null,
    prevHash: entry.prevHash,
  });
}

export function hashEntry(entry: Omit<ConsentEntry, "hash">) {
  return sha256Hex(canonical(entry));
}

/** Walks the chain in order and re-derives every hash. */
export async function verifyChain(entries: ConsentEntry[]) {
  const ordered = [...entries].sort((a, b) => a.at.localeCompare(b.at));
  let prev = GENESIS_HASH;
  for (const entry of ordered) {
    if (entry.prevHash !== prev) return { valid: false, checked: ordered.length, brokenAt: entry.id };
    const { hash, ...rest } = entry;
    if ((await hashEntry(rest)) !== hash) return { valid: false, checked: ordered.length, brokenAt: entry.id };
    prev = hash;
  }
  return { valid: true, checked: ordered.length };
}
