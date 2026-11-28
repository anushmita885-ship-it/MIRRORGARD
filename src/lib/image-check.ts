/**
 * Check on Image: the server runs real detectors on a photo (Smaug for AI-generated
 * images, Effort for face swaps, TruFor for edits, plus metadata) and combines them
 * into one report. Server-only (the models need PyTorch and ~2 GB of weights), so
 * this talks to the backend directly.
 *
 * Flow: per-check upload consent → private upload (/integrity/upload) →
 * POST /image-check (queued, ~1–3 min on a laptop CPU) → poll GET /image-check/{id}
 * → optional heatmap download with the bearer token.
 */
import { useQuery } from "@tanstack/react-query";
import { backend, getServerSession, isLive, useBackendStatus, useServerSession } from "@/lib/api/backend";
import type { CheckScoreBand, CheckSectionStatus, ImageCheckJobDto, ImageCheckStage, ImageCheckVerdict } from "@/lib/api/backend";
import type { LocalFile } from "@/lib/api/types";
import { safeDelete } from "@/lib/files";
import { downloadAuthed, downloadOriginal, serverReady } from "@/lib/shield";
import type { Tone } from "@/theme";

export const isCheckRunning = (job?: Pick<ImageCheckJobDto, "status"> | null) => job?.status === "pending" || job?.status === "processing";

export type ImageCheckAvailability = "no-server" | "missing" | "signed-out" | "ready";

/** Can this phone use Check on Image right now? */
export function useImageCheckAvailability(): ImageCheckAvailability {
  const status = useBackendStatus();
  const session = useServerSession();
  if (status.state !== "online") return "no-server";
  if (!isLive("POST", "/image-check") || !isLive("POST", "/integrity/upload")) return "missing";
  if (!session || !getServerSession()) return "signed-out";
  return "ready";
}

export const useImageCheckEngine = (enabled: boolean) =>
  useQuery({ queryKey: ["image-check", "engine"], queryFn: backend.imageCheck.engine, enabled, staleTime: 60_000 });

export const useImageChecks = (enabled: boolean) =>
  useQuery({ queryKey: ["image-check", "list"], queryFn: () => backend.imageCheck.list({ limit: 20 }), enabled });

/** One check, polled every 1.5 s while the server is still working on it. */
export const useImageCheck = (id: string | undefined) =>
  useQuery({
    queryKey: ["image-check", "job", id],
    queryFn: () => backend.imageCheck.get(id!),
    enabled: !!id,
    refetchInterval: (q) => (isCheckRunning(q.state.data) ? 1500 : false),
  });

/** The picked photo, by check, so the report can show it without a download. */
const originals = new Map<string, string>();
export const checkedPhotoFor = (checkId: string) => originals.get(checkId);

/** Uploads the photo privately (converting HEIC first) and queues the check. */
export async function startImageCheck(file: LocalFile): Promise<ImageCheckJobDto> {
  const upload = await serverReady(file);
  const converted = upload.uri !== file.uri;
  let image;
  try {
    image = await backend.images.upload(upload);
  } finally {
    if (converted) safeDelete(upload.uri);
  }
  const job = await backend.imageCheck.create({ image_id: String(image.id), converted_on_device: converted });
  originals.set(String(job.check_id), file.uri);
  return job;
}

/* Keys start with "file" so app-wide refreshes after edits don't re-download them. */
export const useCheckedPhoto = (checkId: string | undefined, imageId: string | undefined) =>
  useQuery({
    queryKey: ["file", "image-check-photo", imageId],
    queryFn: () => downloadOriginal(imageId!),
    enabled: !!checkId && !!imageId && !originals.has(checkId),
    staleTime: Infinity,
  });

export const useCheckHeatmap = (checkId: string | undefined, available: boolean) =>
  useQuery({
    queryKey: ["file", "image-check-heatmap", checkId],
    queryFn: () => downloadAuthed(backend.imageCheck.heatmapPath(checkId!), `heatmap-${checkId!.slice(0, 8)}.png`),
    enabled: !!checkId && available,
    staleTime: Infinity,
  });

/* ── wording ── */

export const STAGES: { stage: ImageCheckStage; label: string }[] = [
  { stage: "metadata", label: "Reading the file's details" },
  { stage: "ai_generated", label: "Checking for AI generation" },
  { stage: "faces", label: "Looking for face swaps" },
  { stage: "manipulation", label: "Looking for edits and pasted-in areas" },
  { stage: "report", label: "Putting the report together" },
];

const ORDER: ImageCheckStage[] = ["queued", "reading", "metadata", "ai_generated", "faces", "manipulation", "report", "done"];
/** -1 = not started, 0 = running, 1 = done */
export const stageState = (current: ImageCheckStage, stage: ImageCheckStage) => Math.sign(ORDER.indexOf(current) - ORDER.indexOf(stage)) as -1 | 0 | 1;

export const VERDICT: Record<ImageCheckVerdict, { tone: Tone; short: string }> = {
  likely_ai_generated: { tone: "danger", short: "Likely AI" },
  possible_deepfake: { tone: "danger", short: "Possible deepfake" },
  likely_manipulated: { tone: "warning", short: "Likely edited" },
  inconclusive: { tone: "neutral", short: "Inconclusive" },
  no_strong_signals: { tone: "success", short: "No strong signals" },
  analysis_unavailable: { tone: "neutral", short: "Unavailable" },
};

export function sectionTone(status: CheckSectionStatus, band: CheckScoreBand | null): Tone {
  if (band === "high") return "danger";
  if (band === "uncertain") return "warning";
  if (band === "low") return "success";
  return status === "failed" ? "danger" : "neutral";
}

export function sectionPill(status: CheckSectionStatus, band: CheckScoreBand | null): string {
  if (band === "high") return "Signal found";
  if (band === "uncertain") return "Unsure";
  if (band === "low") return "No strong signal";
  return { completed: "Done", inconclusive: "Unsure", not_applicable: "Not applicable", unavailable: "Not available", failed: "Didn't run" }[status];
}

export const CONFIDENCE_LABEL = { low: "Low confidence", medium: "Medium confidence", high: "High confidence" } as const;
