import { safeDelete, writeTempBytes } from "@/lib/files";
import { decodeJpegFile, fitWithin, rasterize, resizeAndSave, type Raster } from "./decode";
import { encodePng } from "./png";

export interface SourceImage {
  uri: string;
  width: number;
  height: number;
}

/**
 * Error level analysis: re-saves the image as JPEG and amplifies the difference.
 * Regions with a different compression history can stand out — but so do edges
 * and fine textures, so the map is shown for human interpretation only.
 *
 * On the device the reference is a maximum-quality re-encode (there is no
 * lossless canvas), compared against a quality-90 re-encode.
 */
export async function errorLevelAnalysis(
  src: SourceImage,
  { quality = 0.9, scale = 18, max = 768 } = {},
): Promise<{ uri: string; meanError: number }> {
  const { w, h } = fitWithin(src.width, src.height, max);
  const [hi, lo] = await resizeAndSave(src.uri, w, h, [1, quality]);
  let a: Raster;
  let b: Raster;
  try {
    [a, b] = await Promise.all([decodeJpegFile(hi), decodeJpegFile(lo)]);
  } finally {
    safeDelete(hi);
    safeDelete(lo);
  }
  const n = a.width * a.height;
  const out = new Uint8Array(n * 3);
  let total = 0;
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    const e = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]));
    total += e;
    const v = Math.min(255, e * scale);
    out[p * 3] = v;
    out[p * 3 + 1] = v;
    out[p * 3 + 2] = v;
  }
  const png = encodePng(a.width, a.height, out);
  return { uri: await writeTempBytes("ela.png", png), meanError: total / n };
}

export interface DiffResult {
  uri: string;
  alignable: boolean;
  changedArea: number;
  region?: { x: number; y: number; w: number; h: number };
}

/**
 * Pixel difference between a suspected image and the original, resized to the
 * same frame. Changes are aggregated into cells so compression noise is ignored.
 */
export async function differenceMap(original: SourceImage, suspect: SourceImage, max = 512): Promise<DiffResult> {
  const ratioA = original.width / original.height;
  const ratioB = suspect.width / suspect.height;
  const alignable = Math.abs(ratioA - ratioB) / ratioA < 0.04;

  const { w, h } = fitWithin(original.width, original.height, max);
  const [ra, rb] = await Promise.all([rasterize(original.uri, w, h), rasterize(suspect.uri, w, h)]);
  const a = ra.data;
  const b = rb.data;

  const gray = (d: Uint8Array, i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  const diff = new Float32Array(w * h);
  for (let p = 0; p < w * h; p++) diff[p] = Math.abs(gray(a, p * 4) - gray(b, p * 4));

  // Cell aggregation
  const CELL = 16;
  const cols = Math.ceil(w / CELL);
  const rows = Math.ceil(h / CELL);
  let changed = 0;
  let minX = cols, minY = rows, maxX = -1, maxY = -1;
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      let sum = 0, n = 0;
      for (let y = cy * CELL; y < Math.min(h, (cy + 1) * CELL); y++) {
        for (let x = cx * CELL; x < Math.min(w, (cx + 1) * CELL); x++) {
          sum += diff[y * w + x];
          n++;
        }
      }
      if (sum / n > 26) {
        changed++;
        minX = Math.min(minX, cx); minY = Math.min(minY, cy);
        maxX = Math.max(maxX, cx); maxY = Math.max(maxY, cy);
      }
    }
  }

  // Heatmap: dimmed grayscale original with changes highlighted.
  const out = new Uint8Array(w * h * 3);
  for (let p = 0; p < w * h; p++) {
    const base = gray(a, p * 4) * 0.35 + 30;
    const t = Math.min(1, Math.max(0, (diff[p] - 18) / 70));
    out[p * 3] = base * (1 - t) + 235 * t;
    out[p * 3 + 1] = base * (1 - t) + 64 * t;
    out[p * 3 + 2] = base * (1 - t) + 52 * t;
  }

  const changedArea = changed / (cols * rows);
  return {
    uri: await writeTempBytes("diff.png", encodePng(w, h, out)),
    alignable,
    changedArea,
    region:
      maxX >= 0
        ? {
            x: (minX * CELL) / w,
            y: (minY * CELL) / h,
            w: Math.min(1, ((maxX - minX + 1) * CELL) / w),
            h: Math.min(1, ((maxY - minY + 1) * CELL) / h),
          }
        : undefined,
  };
}
