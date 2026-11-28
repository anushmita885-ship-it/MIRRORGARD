import type {
  ComparisonResult,
  Fingerprint,
  Indicator,
  IntegrityReport,
  MetadataField,
} from "@/lib/api/types";
import { compareFingerprints, dHash, pHash, refineRelationship, sha256Hex } from "./hash";
import { extractMetadata } from "./metadata";
import { differenceMap, errorLevelAnalysis } from "./forensics";
import { extractVideoFrames, formatBytes, isImage, isVideo, loadBitmap, makeThumbnail } from "./media";

export interface ProcessedMedia {
  kind: "image" | "video" | "other";
  fingerprint: Fingerprint;
  thumbnail?: Blob;
  /** Representative frame (image itself, or the middle keyframe) */
  bitmap?: ImageBitmap;
  duration?: number;
}

/** Generates Image DNA for a file: SHA-256, dHash, pHash (+ keyframes for video). */
export async function processMedia(file: Blob): Promise<ProcessedMedia> {
  const sha256 = await sha256Hex(file);

  if (isVideo(file)) {
    const { frames, width, height, duration } = await extractVideoFrames(file, 6);
    const keyframes = frames.map((f) => ({ t: f.t, dHash: dHash(f.bitmap), pHash: pHash(f.bitmap) }));
    const middle = frames[Math.floor(frames.length / 2)];
    return {
      kind: "video",
      fingerprint: {
        sha256,
        dHash: keyframes[Math.floor(keyframes.length / 2)]?.dHash ?? "",
        pHash: keyframes[Math.floor(keyframes.length / 2)]?.pHash ?? "",
        width,
        height,
        keyframes,
      },
      thumbnail: middle ? await makeThumbnail(middle.bitmap) : undefined,
      bitmap: middle?.bitmap,
      duration,
    };
  }

  if (isImage(file)) {
    const bitmap = await loadBitmap(file);
    return {
      kind: "image",
      fingerprint: {
        sha256,
        dHash: dHash(bitmap),
        pHash: pHash(bitmap),
        width: bitmap.width,
        height: bitmap.height,
      },
      thumbnail: await makeThumbnail(bitmap),
      bitmap,
    };
  }

  return { kind: "other", fingerprint: { sha256, dHash: "", pHash: "" } };
}

const AI_SIZES = new Set([512, 576, 640, 704, 768, 832, 896, 960, 1024, 1152, 1216, 1280, 1344, 1536, 1792, 2048]);

function fmtDate(d?: Date) {
  return d
    ? d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "Not recorded";
}

let counter = 0;
const nextId = () => `ind_${Date.now().toString(36)}_${(counter++).toString(36)}`;

export interface LocalAnalysis {
  report: Omit<IntegrityReport, "elaBlobKey">;
  elaBlob?: Blob;
  comparison?: Omit<ComparisonResult, "diffBlobKey">;
  diffBlob?: Blob;
}

/**
 * Builds an explainable integrity report from metadata, compression,
 * error-level analysis and (optionally) comparison with the original.
 * It never produces a "deepfake / not deepfake" verdict.
 */
export async function analyseIntegrity(
  file: Blob & { name?: string },
  processed: ProcessedMedia,
  original?: { fingerprint: Fingerprint; bitmap?: ImageBitmap },
): Promise<LocalAnalysis> {
  const indicators: Indicator[] = [];
  const meta = await extractMetadata(file);
  const w = processed.fingerprint.width ?? 0;
  const h = processed.fingerprint.height ?? 0;

  // ── Metadata ──
  if (meta.aiSignatures.length) {
    indicators.push({
      id: nextId(),
      source: "metadata",
      strength: "strong",
      title: "AI tool signature in file data",
      detail: `The file's embedded data mentions: ${meta.aiSignatures.join(", ")}. Generators often leave these traces, though they can also be added or removed by anyone.`,
    });
  }
  if (meta.editorSignatures.length) {
    indicators.push({
      id: nextId(),
      source: "metadata",
      strength: "moderate",
      title: "Editing software recorded",
      detail: `This file was saved by ${meta.editorSignatures.join(", ")}. Editing is common and not proof of manipulation, but it shows the file is not straight from a camera.`,
    });
  }
  if (processed.kind === "image" && !meta.make && !meta.model) {
    indicators.push({
      id: nextId(),
      source: "metadata",
      strength: "weak",
      title: "No camera information",
      detail:
        "There is no record of the device that took this image. This is normal for screenshots and images downloaded from social media, and also typical of AI-generated images.",
    });
  }
  if (meta.capturedAt && meta.modifiedAt && Math.abs(meta.modifiedAt.getTime() - meta.capturedAt.getTime()) > 60_000) {
    indicators.push({
      id: nextId(),
      source: "metadata",
      strength: "weak",
      title: "Saved again after capture",
      detail: `Captured ${fmtDate(meta.capturedAt)}, last modified ${fmtDate(meta.modifiedAt)}.`,
    });
  }
  if (meta.hasLocation) {
    indicators.push({
      id: nextId(),
      source: "metadata",
      strength: "info",
      title: "Location data embedded",
      detail:
        "This file contains GPS coordinates. Keep it in your vault, and remove location data before sharing copies with anyone.",
    });
  }
  if (meta.hasContentCredentials) {
    indicators.push({
      id: nextId(),
      source: "metadata",
      strength: "info",
      title: "Content Credentials present",
      detail:
        "The file carries a C2PA provenance manifest, which may record how it was created or edited. It can be inspected with a Content Credentials viewer.",
    });
  }

  // ── Dimensions & compression ──
  if (processed.kind === "image" && AI_SIZES.has(w) && AI_SIZES.has(h)) {
    indicators.push({
      id: nextId(),
      source: "compression",
      strength: "weak",
      title: "Dimensions common for AI generators",
      detail: `${w} × ${h} px matches the sizes popular image generators output. Many other images share these sizes too.`,
    });
  }
  if (file.type === "image/jpeg" && w && h) {
    const bpp = (file.size * 8) / (w * h);
    if (bpp < 0.8) {
      indicators.push({
        id: nextId(),
        source: "compression",
        strength: "info",
        title: "Heavily compressed",
        detail:
          "This looks like a re-shared copy (messaging apps and social networks compress images). Compression hides fine detail, so analysis is less reliable.",
      });
    }
  }

  // ── Error level analysis ──
  let elaBlob: Blob | undefined;
  if (processed.bitmap && processed.kind === "image") {
    try {
      const ela = await errorLevelAnalysis(processed.bitmap);
      elaBlob = ela.blob;
      indicators.push({
        id: nextId(),
        source: "forensic",
        strength: "info",
        title: "Error level map generated",
        detail:
          "Areas that look noticeably brighter than similar surroundings can point to pasted or regenerated regions. Edges and textures are naturally bright — interpret with care.",
      });
    } catch {
      /* non-fatal */
    }
  }

  // ── Comparison with the original ──
  let comparison: LocalAnalysis["comparison"];
  let diffBlob: Blob | undefined;
  if (original) {
    const hc = compareFingerprints(original.fingerprint, processed.fingerprint);
    let changedArea = 0;
    let region: ComparisonResult["changedRegion"];
    let alignable = false;
    if (original.bitmap && processed.bitmap && !hc.exactMatch) {
      try {
        const diff = await differenceMap(original.bitmap, processed.bitmap);
        diffBlob = diff.blob;
        changedArea = diff.changedArea;
        region = diff.region;
        alignable = diff.alignable;
      } catch {
        /* non-fatal */
      }
    }
    const relationship = refineRelationship(hc.relationship, alignable, changedArea);
    comparison = { ...hc, relationship, changedArea, changedRegion: region, alignable };
    const pct = Math.round(hc.similarity * 100);

    if (relationship === "exact_copy") {
      indicators.push({
        id: nextId(), source: "comparison", strength: "info",
        title: "Identical to your original",
        detail: "Byte-for-byte the same file (SHA-256 match). This is a direct copy, not an edit.",
      });
    } else if (relationship === "near_duplicate") {
      indicators.push({
        id: nextId(), source: "comparison", strength: "info",
        title: "Same picture as your original",
        detail: `Visual similarity ${pct}%. Consistent with resizing, cropping or recompression of your image rather than editing.`,
      });
    } else if (relationship === "modified_variant") {
      const localised = alignable && changedArea >= 0.02 && changedArea < 0.35;
      indicators.push({
        id: nextId(), source: "comparison", strength: localised ? "strong" : "moderate",
        title: localised ? "Derived from your original, with localised changes" : "Derived from your original, with visible changes",
        detail: localised
          ? `Visual similarity ${pct}%. About ${Math.round(changedArea * 100)}% of the frame differs, concentrated in one region — a pattern consistent with face or body replacement.`
          : `Visual similarity ${pct}%. The overall structure matches your image but parts of it differ.`,
      });
    } else if (relationship === "possible_relation") {
      indicators.push({
        id: nextId(), source: "comparison", strength: "weak",
        title: "May be related to your original",
        detail: `Visual similarity ${pct}%. Some structure is shared; heavier edits, crops or generation could explain the gap. Needs human review.`,
      });
    } else {
      indicators.push({
        id: nextId(), source: "comparison", strength: "info",
        title: "No visual match with the original provided",
        detail: "The two images do not share a measurable structure. If you have another original, try comparing with that one.",
      });
    }
  }

  const strong = indicators.filter((i) => i.strength === "strong").length;
  const moderate = indicators.filter((i) => i.strength === "moderate").length;
  const weak = indicators.filter((i) => i.strength === "weak").length;
  const level: IntegrityReport["summary"]["level"] =
    strong >= 1 || moderate >= 2 ? "several" : moderate === 1 || weak >= 2 ? "some" : "few";
  const headline = {
    several: "Several indicators suggest this image may have been manipulated.",
    some: "Some indicators are worth a closer look.",
    few: "Few indicators found. This does not confirm the image is authentic.",
  }[level];

  const metadata: MetadataField[] = [
    { label: "File type", value: file.type || "Unknown" },
    { label: "Dimensions", value: w && h ? `${w} × ${h} px` : "—" },
    { label: "File size", value: formatBytes(file.size) },
    { label: "Camera", value: [meta.make, meta.model].filter(Boolean).join(" ") || "Not recorded" },
    { label: "Software", value: meta.software ?? "Not recorded" },
    { label: "Captured", value: fmtDate(meta.capturedAt) },
    { label: "Modified", value: fmtDate(meta.modifiedAt) },
    { label: "Location data", value: meta.hasLocation ? "Present" : "None" },
    { label: "Content Credentials", value: meta.hasContentCredentials ? "Present" : "Not found" },
  ];
  if (processed.duration) metadata.splice(2, 0, { label: "Duration", value: `${processed.duration.toFixed(1)} s` });

  return {
    report: {
      analysedAt: new Date().toISOString(),
      fileName: file.name,
      metadata,
      hasLocation: meta.hasLocation,
      indicators,
      summary: { level, headline },
      modelAnalysis: false,
    },
    elaBlob,
    comparison,
    diffBlob,
  };
}
