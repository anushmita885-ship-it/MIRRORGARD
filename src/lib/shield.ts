/**
 * Deepfake shield: the server cloaks the faces in a photo so face-swap tools
 * built on InsightFace ArcFace read a different identity. Server-only (it needs
 * PyTorch and a face model), so this talks to the backend directly.
 *
 * Flow: private upload (/integrity/upload) → POST /shield (queued, ~1–3 min on
 * a laptop CPU) → poll GET /shield/{id} → download the JPEG with the bearer token.
 */
import { useQuery } from "@tanstack/react-query";
import { File } from "expo-file-system";
import { Platform } from "react-native";
import { BackendError, backend, endpointUrl, getServerSession, isLive, useBackendStatus, useServerSession } from "@/lib/api/backend";
import type { ShieldJobDto, ShieldStrength } from "@/lib/api/backend";
import type { LocalFile } from "@/lib/api/types";
import { safeDelete, shareFile, writeTempBytes } from "@/lib/files";
import { fitWithin, imageSize, resizeAndSave } from "@/lib/imaging/decode";

/** `eps`: the largest change to any pixel, out of 255 (matches the server's presets). */
export const SHIELD_STRENGTHS: { value: ShieldStrength; label: string; hint: string; eps: number }[] = [
  { value: "low", label: "Subtle", hint: "Hardest to see. Often only partial protection.", eps: 6 },
  { value: "medium", label: "Balanced", hint: "Recommended. A faint texture up close.", eps: 8 },
  { value: "high", label: "Maximum", hint: "Strongest, with visible texture on the face.", eps: 12 },
];

export const strengthLabel = (s: ShieldStrength) => SHIELD_STRENGTHS.find((x) => x.value === s)?.label ?? s;

export const isShieldRunning = (job?: Pick<ShieldJobDto, "status"> | null) => job?.status === "pending" || job?.status === "processing";

export type ShieldAvailability = "no-server" | "missing" | "signed-out" | "ready";

/** Can this phone use the shield right now? */
export function useShieldAvailability(): ShieldAvailability {
  const status = useBackendStatus();
  const session = useServerSession();
  if (status.state !== "online") return "no-server";
  if (!isLive("POST", "/shield") || !isLive("POST", "/integrity/upload")) return "missing";
  if (!session || !getServerSession()) return "signed-out";
  return "ready";
}

export const useShieldEngine = (enabled: boolean) =>
  useQuery({ queryKey: ["shield", "engine"], queryFn: backend.shield.engine, enabled, staleTime: 60_000 });

export const useShieldJobs = (enabled: boolean) =>
  useQuery({ queryKey: ["shield", "list"], queryFn: () => backend.shield.list({ limit: 20 }), enabled });

/** One job, polled every 1.5 s while the server is still working on it. */
export const useShieldJob = (id: string | undefined) =>
  useQuery({
    queryKey: ["shield", "job", id],
    queryFn: () => backend.shield.get(id!),
    enabled: !!id,
    refetchInterval: (q) => (isShieldRunning(q.state.data) ? 1500 : false),
  });

/** The photo the person picked, by job, so the result can show before/after without a download. */
const originals = new Map<string, string>();
export const originalFor = (shieldId: string) => originals.get(shieldId);

const SERVER_TYPES = ["image/jpeg", "image/png", "image/webp"];
const SERVER_MAX_BYTES = 10 * 1024 * 1024;
/** Long side for converted photos: keeps a 48 MP iPhone shot under the 10 MB limit, faces stay large. */
const CONVERT_MAX_SIDE = 4032;

/**
 * The server reads JPEG, PNG and WebP up to 10 MB. iPhone photos are usually HEIC
 * (the picker hands over the original), so those, and anything too large, are
 * converted on the phone to a high-quality JPEG first.
 */
export async function serverReady(file: LocalFile): Promise<LocalFile> {
  if (Platform.OS === "web") return file;
  if (SERVER_TYPES.includes(file.mimeType) && (file.size ?? 0) <= SERVER_MAX_BYTES) return file;
  const { width, height } = await imageSize(file.uri);
  const { w, h } = fitWithin(width, height, CONVERT_MAX_SIDE);
  const [uri] = await resizeAndSave(file.uri, w, h, [0.92]);
  return { uri, name: `${file.name.replace(/\.[a-z0-9]+$/i, "")}.jpg`, mimeType: "image/jpeg", size: new File(uri).size ?? 0 };
}

/** Uploads the photo privately and queues the cloak. */
export async function startShield(file: LocalFile, strength: ShieldStrength): Promise<ShieldJobDto> {
  const upload = await serverReady(file);
  let image;
  try {
    image = await backend.images.upload(upload);
  } finally {
    if (upload.uri !== file.uri) safeDelete(upload.uri);
  }
  const job = await backend.shield.create({ image_id: String(image.id), strength });
  originals.set(job.shield_id, file.uri);
  return job;
}

/** GETs a private image with the bearer token: a temp file on phones, an object URL on the web. */
export async function downloadAuthed(path: string, fileName: string): Promise<string> {
  const session = getServerSession();
  if (!session) throw new BackendError(401, "Sign in to your MIRRORGARD server again.");
  let res: Response;
  try {
    res = await fetch(endpointUrl(path), { headers: { Authorization: `Bearer ${session.access_token}` } });
  } catch (e) {
    throw new BackendError(0, "Couldn't reach the server.", (e as Error).message);
  }
  if (!res.ok) throw new BackendError(res.status, "Couldn't download the photo.");
  if (Platform.OS === "web") {
    return (URL as unknown as { createObjectURL(b: Blob): string }).createObjectURL(await res.blob());
  }
  return writeTempBytes(fileName, new Uint8Array(await res.arrayBuffer()));
}

export const downloadShielded = (shieldId: string) => downloadAuthed(backend.shield.imagePath(shieldId), `shielded-${shieldId.slice(0, 8)}.jpg`);

/** The original upload, for before/after when the picked file isn't in memory any more. */
export const downloadOriginal = (imageId: string) => downloadAuthed(`/integrity/${encodeURIComponent(imageId)}/preview`, `original-${imageId.slice(0, 8)}.jpg`);

/* Keys start with "file" so app-wide refreshes after edits don't re-download them. */
export const useShieldedImage = (shieldId: string | undefined, ready: boolean) =>
  useQuery({ queryKey: ["file", "shielded", shieldId], queryFn: () => downloadShielded(shieldId!), enabled: !!shieldId && ready, staleTime: Infinity });

export const useShieldOriginal = (shieldId: string | undefined, imageId: string | undefined) =>
  useQuery({
    queryKey: ["file", "shield-original", imageId],
    queryFn: () => downloadOriginal(imageId!),
    enabled: !!shieldId && !!imageId && !originals.has(shieldId),
    staleTime: Infinity,
  });

/** Share sheet on phones (Save Image, send…); a file download on the web. */
export async function saveShielded(uri: string, name: string) {
  if (Platform.OS === "web") {
    const doc = (globalThis as { document?: { createElement(tag: "a"): { href: string; download: string; click(): void } } }).document;
    if (!doc) return;
    const a = doc.createElement("a");
    a.href = uri;
    a.download = name;
    a.click();
    return;
  }
  await shareFile({ uri, name, mimeType: "image/jpeg" }, "Save or share your shielded photo");
}
