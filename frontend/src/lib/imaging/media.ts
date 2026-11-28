/** Browser-side media helpers: decoding, thumbnails and video keyframes. */

export function isImage(file: Blob) {
  return file.type.startsWith("image/");
}

export function isVideo(file: Blob) {
  return file.type.startsWith("video/");
}

export async function loadBitmap(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob);
  } catch {
    // Some formats (e.g. SVG) need to go through an <img> element first.
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      await img.decode();
      return await createImageBitmap(img);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export function fitWithin(w: number, h: number, max: number) {
  const scale = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

export async function canvasToBlob(
  canvas: OffscreenCanvas,
  type = "image/jpeg",
  quality = 0.86,
): Promise<Blob> {
  return canvas.convertToBlob({ type, quality });
}

/** Downscaled preview stored for display — the original bytes are kept separately. */
export async function makeThumbnail(source: ImageBitmap, max = 960): Promise<Blob> {
  const { w, h } = fitWithin(source.width, source.height, max);
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);
  return canvasToBlob(canvas, "image/jpeg", 0.82);
}

function once(target: EventTarget, event: string, timeoutMs = 8000) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      target.removeEventListener(event, handler);
      reject(new Error(`Timed out waiting for ${event}`));
    }, timeoutMs);
    const handler = () => {
      clearTimeout(timer);
      target.removeEventListener(event, handler);
      resolve();
    };
    target.addEventListener(event, handler);
  });
}

export interface ExtractedFrames {
  duration: number;
  width: number;
  height: number;
  frames: { t: number; bitmap: ImageBitmap }[];
}

/**
 * Samples evenly spaced keyframes from a video in the browser.
 * (The backend uses FFmpeg for scene-aware keyframes; this is the local equivalent.)
 */
export async function extractVideoFrames(file: Blob, count = 6): Promise<ExtractedFrames> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.crossOrigin = "anonymous";
  video.src = url;
  try {
    await once(video, "loadeddata", 15000);
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const frames: { t: number; bitmap: ImageBitmap }[] = [];
    const n = duration > 0 ? count : 1;
    for (let i = 0; i < n; i++) {
      const t = duration > 0 ? (duration * (i + 0.5)) / n : 0;
      if (Math.abs(video.currentTime - t) > 0.01) {
        const seeked = once(video, "seeked");
        video.currentTime = t;
        await seeked;
      }
      frames.push({ t: Math.round(t * 100) / 100, bitmap: await createImageBitmap(video) });
    }
    return { duration, width: video.videoWidth, height: video.videoHeight, frames };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

export function formatBytes(bytes?: number) {
  if (bytes === undefined || bytes === null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
