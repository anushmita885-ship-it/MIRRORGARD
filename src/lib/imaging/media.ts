/** Device-side media helpers: thumbnails, perceptual hashes and video keyframes. */
import * as VideoThumbnails from "expo-video-thumbnails";
import { safeDelete } from "@/lib/files";
import { fitWithin, rasterize, resizeAndSave } from "./decode";
import { dHash, pHash } from "./hash";

export { formatBytes } from "@/lib/files";
export { fitWithin } from "./decode";

export const isImage = (mimeType: string) => mimeType.startsWith("image/") && mimeType !== "image/svg+xml";
export const isVideo = (mimeType: string) => mimeType.startsWith("video/");

/** pHash (32×32 DCT) and dHash (9×8) of an image file. */
export async function perceptualHashes(uri: string) {
  const [r32, r9] = await Promise.all([rasterize(uri, 32, 32), rasterize(uri, 9, 8)]);
  return { pHash: pHash(r32), dHash: dHash(r9) };
}

/** Downscaled JPEG preview for display — the original bytes are kept separately. Returns a temp URI. */
export async function makeThumbnail(uri: string, width: number, height: number, max = 960): Promise<string> {
  const { w, h } = fitWithin(width, height, max);
  const [saved] = await resizeAndSave(uri, w, h, [0.82]);
  return saved;
}

export interface ExtractedFrames {
  duration: number;
  width: number;
  height: number;
  frames: { t: number; uri: string }[];
}

/**
 * Samples evenly spaced frames from a video on the device.
 * (The backend uses FFmpeg for scene-aware keyframes; this is the local equivalent.)
 * When the duration is unknown, frames are sampled at fixed offsets and
 * duplicates past the end of the clip are dropped.
 */
export async function extractVideoFrames(uri: string, durationSec?: number, count = 6): Promise<ExtractedFrames> {
  const times =
      durationSec && durationSec > 0
      ? Array.from({ length: count }, (_, i) => (durationSec * (i + 0.5)) / count)
      : [0.5, 1.5, 3, 5, 8, 12];
  const frames: { t: number; uri: string }[] = [];
  let width = 0;
  let height = 0;
  for (const t of times) {
    try {
      const thumb = await VideoThumbnails.getThumbnailAsync(uri, { time: Math.round(t * 1000), quality: 0.9 });
      width ||= thumb.width;
      height ||= thumb.height;
      frames.push({ t: Math.round(t * 100) / 100, uri: thumb.uri });
    } catch {
      if (frames.length) break; // past the end of the clip
    }
  }
  if (!frames.length) throw new Error("Couldn't read frames from this video.");
  return { duration: durationSec ?? frames[frames.length - 1].t, width, height, frames };
}

export function cleanupFrames(frames: { uri: string }[], keep?: string) {
  frames.forEach((f) => f.uri !== keep && safeDelete(f.uri));
}
