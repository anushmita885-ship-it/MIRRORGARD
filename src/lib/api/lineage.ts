import { compareFingerprints } from "@/lib/imaging/hash";
import type { Fingerprint, LineageEdge, LineageGraph, LineageNode } from "./types";

export interface LineageInput extends Omit<LineageNode, "role"> {
  isOriginal: boolean;
  fingerprint?: Fingerprint;
}

/**
 * Builds a possible-lineage graph: each non-original item is attached to the
 * earlier item it most resembles (originals preferred on ties). Items with no
 * measurable relationship stay unconnected. Relationships are *possible*, not proven.
 */
export function buildLineage(items: LineageInput[]): LineageGraph {
  const sorted = [...items].sort((a, b) => {
    if (a.isOriginal !== b.isOriginal) return a.isOriginal ? -1 : 1;
    return a.at.localeCompare(b.at);
  });

  const nodes: LineageNode[] = [];
  const edges: LineageEdge[] = [];

  sorted.forEach((item, index) => {
    const { isOriginal, fingerprint, ...rest } = item;
    let role: LineageNode["role"] = isOriginal ? "original" : "variant";

    if (!isOriginal && fingerprint?.pHash) {
      let best: { id: string; sim: number; rel: LineageEdge["relationship"]; isOriginal: boolean } | null = null;
      for (const candidate of sorted.slice(0, index)) {
        if (!candidate.fingerprint?.pHash) continue;
        const cmp = compareFingerprints(candidate.fingerprint, fingerprint);
        if (cmp.relationship === "unrelated") continue;
        const better =
          !best ||
          cmp.similarity > best.sim + 0.005 ||
          (Math.abs(cmp.similarity - best.sim) <= 0.005 && candidate.isOriginal && !best.isOriginal);
        if (better) best = { id: candidate.id, sim: cmp.similarity, rel: cmp.relationship, isOriginal: candidate.isOriginal };
      }
      if (best) {
        role = best.rel === "exact_copy" || best.rel === "near_duplicate" ? "reupload" : "variant";
        edges.push({
          id: `${best.id}->${item.id}`,
          source: best.id,
          target: item.id,
          relationship: best.rel,
          similarity: best.sim,
        });
      }
    }
    nodes.push({ ...rest, role });
  });

  // Items with no measurable relationship (e.g. a chat screenshot) aren't part of an image's lineage.
  const connected = new Set(edges.flatMap((e) => [e.source, e.target]));
  return { nodes: nodes.filter((n) => n.role === "original" || connected.has(n.id)), edges };
}
