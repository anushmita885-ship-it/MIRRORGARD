import { canvasToBlob, fitWithin, loadBitmap } from "./media";

function draw(source: CanvasImageSource, w: number, h: number) {
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);
  return { canvas, ctx, data: ctx.getImageData(0, 0, w, h) };
}

/**
 * Error level analysis: re-saves the image as JPEG and amplifies the difference.
 * Regions with a different compression history can stand out — but so do edges
 * and fine textures, so the map is shown for human interpretation only.
 */
export async function errorLevelAnalysis(
  bitmap: ImageBitmap,
  { quality = 0.9, scale = 18, max = 1024 } = {},
): Promise<{ blob: Blob; meanError: number }> {
  const { w, h } = fitWithin(bitmap.width, bitmap.height, max);
  const a = draw(bitmap, w, h);
  const resaved = await canvasToBlob(a.canvas, "image/jpeg", quality);
  const b = draw(await loadBitmap(resaved), w, h);

  const out = a.ctx.createImageData(w, h);
  let total = 0;
  for (let i = 0; i < out.data.length; i += 4) {
    const e = Math.max(
      Math.abs(a.data.data[i] - b.data.data[i]),
      Math.abs(a.data.data[i + 1] - b.data.data[i + 1]),
      Math.abs(a.data.data[i + 2] - b.data.data[i + 2]),
    );
    total += e;
    const v = Math.min(255, e * scale);
    out.data[i] = v;
    out.data[i + 1] = v;
    out.data[i + 2] = v;
    out.data[i + 3] = 255;
  }
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext("2d")!.putImageData(out, 0, 0);
  return { blob: await canvasToBlob(canvas, "image/jpeg", 0.85), meanError: total / (w * h) };
}

export interface DiffResult {
  blob: Blob;
  alignable: boolean;
  changedArea: number;
  region?: { x: number; y: number; w: number; h: number };
}

/**
 * Pixel difference between a suspected image and the original, resized to the
 * same frame. Changes are aggregated into cells so compression noise is ignored.
 */
export async function differenceMap(
  original: ImageBitmap,
  suspect: ImageBitmap,
  max = 640,
): Promise<DiffResult> {
  const ratioA = original.width / original.height;
  const ratioB = suspect.width / suspect.height;
  const alignable = Math.abs(ratioA - ratioB) / ratioA < 0.04;

  const { w, h } = fitWithin(original.width, original.height, max);
  const a = draw(original, w, h).data.data;
  const b = draw(suspect, w, h).data.data;

  const gray = (d: Uint8ClampedArray, i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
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
  const out = new ImageData(w, h);
  for (let p = 0; p < w * h; p++) {
    const base = gray(a, p * 4) * 0.35 + 30;
    const t = Math.min(1, Math.max(0, (diff[p] - 18) / 70));
    out.data[p * 4] = base * (1 - t) + 235 * t;
    out.data[p * 4 + 1] = base * (1 - t) + 64 * t;
    out.data[p * 4 + 2] = base * (1 - t) + 52 * t;
    out.data[p * 4 + 3] = 255;
  }
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext("2d")!.putImageData(out, 0, 0);

  const changedArea = changed / (cols * rows);
  return {
    blob: await canvasToBlob(canvas, "image/jpeg", 0.85),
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
