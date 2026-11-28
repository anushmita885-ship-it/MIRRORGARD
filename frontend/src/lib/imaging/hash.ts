import type { Fingerprint, Relationship } from "@/lib/api/types";

/** SHA-256 of the exact bytes, as lowercase hex. */
export async function sha256Hex(data: Blob | ArrayBuffer | string): Promise<string> {
  let buffer: ArrayBuffer;
  if (typeof data === "string") buffer = new TextEncoder().encode(data).buffer as ArrayBuffer;
  else if (data instanceof Blob) buffer = await data.arrayBuffer();
  else buffer = data;
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Draws a source into a w×h canvas and returns its grayscale luminance values. */
function grayscale(source: CanvasImageSource, w: number, h: number): Float64Array {
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const out = new Float64Array(w * h);
  for (let i = 0; i < out.length; i++) {
    out[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }
  return out;
}

function bitsToHex(bits: boolean[]): string {
  let hex = "";
  for (let i = 0; i < bits.length; i += 4) {
    const nibble =
      (bits[i] ? 8 : 0) | (bits[i + 1] ? 4 : 0) | (bits[i + 2] ? 2 : 0) | (bits[i + 3] ? 1 : 0);
    hex += nibble.toString(16);
  }
  return hex;
}

/**
 * Difference hash — compares adjacent pixels of a 9×8 thumbnail.
 * Robust to resizing and recompression.
 */
export function dHash(source: CanvasImageSource): string {
  const g = grayscale(source, 9, 8);
  const bits: boolean[] = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) bits.push(g[y * 9 + x] > g[y * 9 + x + 1]);
  }
  return bitsToHex(bits);
}

const DCT_N = 32;
let cosTable: Float64Array | null = null;
function getCosTable() {
  if (cosTable) return cosTable;
  cosTable = new Float64Array(8 * DCT_N);
  for (let u = 0; u < 8; u++) {
    for (let x = 0; x < DCT_N; x++) {
      cosTable[u * DCT_N + x] = Math.cos(((2 * x + 1) * u * Math.PI) / (2 * DCT_N));
    }
  }
  return cosTable;
}

/**
 * Perceptual hash — low-frequency DCT coefficients of a 32×32 thumbnail
 * compared against their median. Robust to small edits, colour shifts and compression.
 */
export function pHash(source: CanvasImageSource): string {
  const f = grayscale(source, DCT_N, DCT_N);
  const c = getCosTable();
  // Separable DCT, only the 8×8 low-frequency block is needed.
  const tmp = new Float64Array(DCT_N * 8);
  for (let x = 0; x < DCT_N; x++) {
    for (let v = 0; v < 8; v++) {
      let sum = 0;
      for (let y = 0; y < DCT_N; y++) sum += f[x * DCT_N + y] * c[v * DCT_N + y];
      tmp[x * 8 + v] = sum;
    }
  }
  const coeffs: number[] = [];
  for (let u = 0; u < 8; u++) {
    for (let v = 0; v < 8; v++) {
      let sum = 0;
      for (let x = 0; x < DCT_N; x++) sum += c[u * DCT_N + x] * tmp[x * 8 + v];
      coeffs.push(sum);
    }
  }
  const sorted = coeffs.slice(1).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  return bitsToHex(coeffs.map((v) => v > median));
}

const POPCOUNT = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];

/** Number of differing bits between two equal-length hex hashes. */
export function hamming(a: string, b: string): number {
  if (!a || !b || a.length !== b.length) return 64;
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    d += POPCOUNT[parseInt(a[i], 16) ^ parseInt(b[i], 16)];
  }
  return d;
}

/** Hex hash → array of 64 booleans (for the Image DNA glyph). */
export function hexToBits(hex: string): boolean[] {
  const bits: boolean[] = [];
  for (const ch of hex) {
    const n = parseInt(ch, 16);
    bits.push(!!(n & 8), !!(n & 4), !!(n & 2), !!(n & 1));
  }
  return bits;
}

export interface HashComparison {
  exactMatch: boolean;
  dHashDistance: number;
  pHashDistance: number;
  similarity: number;
  relationship: Relationship;
}

function bestKeyframeDistance(a: Fingerprint, b: Fingerprint) {
  const framesA = a.keyframes?.length ? a.keyframes : [{ t: 0, dHash: a.dHash, pHash: a.pHash }];
  const framesB = b.keyframes?.length ? b.keyframes : [{ t: 0, dHash: b.dHash, pHash: b.pHash }];
  let best = { d: 64, p: 64 };
  for (const fa of framesA) {
    for (const fb of framesB) {
      const d = hamming(fa.dHash, fb.dHash);
      const p = hamming(fa.pHash, fb.pHash);
      if (0.6 * p + 0.4 * d < 0.6 * best.p + 0.4 * best.d) best = { d, p };
    }
  }
  return best;
}

/**
 * Hashes summarise the whole frame, so a face swap or pasted region can leave
 * them almost unchanged. When the pixel difference map shows a concentrated
 * change in aligned images, treat a "same picture" result as a modified variant.
 */
export function refineRelationship(relationship: Relationship, alignable: boolean, changedArea: number): Relationship {
  if (relationship === "near_duplicate" && alignable && changedArea >= 0.02) return "modified_variant";
  return relationship;
}

/**
 * Compares two fingerprints. Videos are compared keyframe-to-keyframe, so a
 * still taken from a video can still be matched to it.
 */
export function compareFingerprints(a: Fingerprint, b: Fingerprint): HashComparison {
  const exactMatch = !!a.sha256 && a.sha256 === b.sha256;
  const { d, p } = bestKeyframeDistance(a, b);
  const weighted = 0.6 * p + 0.4 * d;
  const similarity = exactMatch ? 1 : Math.max(0, Math.min(1, 1 - weighted / 32));
  let relationship: Relationship = "unrelated";
  if (exactMatch) relationship = "exact_copy";
  else if (weighted <= 6) relationship = "near_duplicate";
  else if (weighted <= 16) relationship = "modified_variant";
  else if (weighted <= 22) relationship = "possible_relation";
  return { exactMatch, dHashDistance: d, pHashDistance: p, similarity, relationship };
}
