/**
 * Pixel access on the device. React Native has no canvas, so images are
 * resized natively with expo-image-manipulator, saved as a near-lossless JPEG,
 * and decoded to RGBA in JavaScript with jpeg-js.
 */
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { decode as decodeJpeg } from "jpeg-js";
import { safeDelete } from "@/lib/files";

export interface Raster {
  width: number;
  height: number;
  /** RGBA, 4 bytes per pixel */
  data: Uint8Array;
}

/** Decodes a JPEG file to RGBA. */
export async function decodeJpegFile(uri: string): Promise<Raster> {
  const bytes = await new File(uri).bytes();
  const img = decodeJpeg(bytes, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 256 });
  return { width: img.width, height: img.height, data: img.data as Uint8Array };
}

export async function imageSize(uri: string): Promise<{ width: number; height: number }> {
  const ctx = ImageManipulator.manipulate(uri);
  try {
    const img = await ctx.renderAsync();
    const size = { width: img.width, height: img.height };
    img.release();
    return size;
  } finally {
    ctx.release();
  }
}

export function fitWithin(w: number, h: number, max: number) {
  const scale = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/**
 * Resizes an image to exactly w×h and saves it as JPEG at each requested quality.
 * Returns the saved file URIs in the same order.
 */
export async function resizeAndSave(uri: string, w: number, h: number, qualities: number[]): Promise<string[]> {
  const ctx = ImageManipulator.manipulate(uri).resize({ width: w, height: h });
  try {
    const img = await ctx.renderAsync();
    try {
      const out: string[] = [];
      for (const q of qualities) out.push((await img.saveAsync({ format: SaveFormat.JPEG, compress: q })).uri);
      return out;
    } finally {
      img.release();
    }
  } finally {
    ctx.release();
  }
}

/** Resizes to exactly w×h and returns RGBA pixels. */
export async function rasterize(uri: string, w: number, h: number): Promise<Raster> {
  const [saved] = await resizeAndSave(uri, w, h, [1]);
  try {
    return await decodeJpegFile(saved);
  } finally {
    safeDelete(saved);
  }
}

/** Luminance of every pixel (Rec. 601 weights, matching the website). */
export function luminance(r: Raster): Float64Array {
  const out = new Float64Array(r.width * r.height);
  for (let i = 0; i < out.length; i++) {
    out[i] = 0.299 * r.data[i * 4] + 0.587 * r.data[i * 4 + 1] + 0.114 * r.data[i * 4 + 2];
  }
  return out;
}
