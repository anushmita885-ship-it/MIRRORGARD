/**
 * Device file helpers: the private blob store (the app's IndexedDB), file
 * pickers, and sharing/saving exports.
 */
import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";
import type { ExportedFile, LocalFile } from "@/lib/api/types";
import { readJSON, writeJSON } from "@/lib/storage";

/* ───────────────────────── Blob store ───────────────────────── */

const INDEX_KEY = "mg.blobs.v1";

interface BlobEntry {
  name: string;
  mimeType: string;
}

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",
  "image/svg+xml": "svg",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "application/pdf": "pdf",
  "application/json": "json",
  "application/zip": "zip",
};

export function extensionFor(mimeType: string, fallbackName?: string) {
  const fromName = fallbackName?.match(/\.([a-z0-9]{1,5})$/i)?.[1];
  return EXT[mimeType] ?? fromName?.toLowerCase() ?? "bin";
}

function blobDir() {
  const dir = new Directory(Paths.document, "mirrorgard", "blobs");
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function tempDir() {
  const dir = new Directory(Paths.cache, "mirrorgard-tmp");
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

const safeName = (key: string) => key.replace(/[^a-z0-9_-]/gi, "_");

function index() {
  return readJSON<Record<string, BlobEntry>>(INDEX_KEY, {});
}

/** Short-lived files (e.g. Integrity Lab results the user hasn't saved) */
const tempBlobs = new Map<string, BlobEntry & { uri: string }>();

/** Copies a file into the private store under `key`. */
export async function putFile(key: string, sourceUri: string, mimeType: string) {
  const name = `${safeName(key)}.${extensionFor(mimeType)}`;
  const dest = new File(blobDir(), name);
  if (dest.exists) dest.delete();
  await new File(sourceUri).copy(dest);
  writeJSON(INDEX_KEY, { ...index(), [key]: { name, mimeType } });
}

/** Writes bytes into the private store under `key`. */
export async function putBytes(key: string, bytes: Uint8Array, mimeType: string) {
  const name = `${safeName(key)}.${extensionFor(mimeType)}`;
  const dest = new File(blobDir(), name);
  if (dest.exists) dest.delete();
  dest.create();
  await dest.write(bytes);
  writeJSON(INDEX_KEY, { ...index(), [key]: { name, mimeType } });
}

/** Registers an already-written temporary file (not persisted across launches). */
export function putTempFile(key: string, uri: string, mimeType: string) {
  tempBlobs.set(key, { uri, name: key, mimeType });
}

export function blobFile(key: string): { uri: string; mimeType: string } | undefined {
  const temp = tempBlobs.get(key);
  if (temp) return { uri: temp.uri, mimeType: temp.mimeType };
  const entry = index()[key];
  if (!entry) return undefined;
  const file = new File(blobDir(), entry.name);
  return file.exists ? { uri: file.uri, mimeType: entry.mimeType } : undefined;
}

export function deleteBlob(key?: string) {
  if (!key) return;
  const temp = tempBlobs.get(key);
  if (temp) {
    tempBlobs.delete(key);
    safeDelete(temp.uri);
    return;
  }
  const all = index();
  const entry = all[key];
  if (!entry) return;
  safeDelete(new File(blobDir(), entry.name).uri);
  delete all[key];
  writeJSON(INDEX_KEY, all);
}

export function clearBlobs() {
  tempBlobs.clear();
  try {
    const dir = new Directory(Paths.document, "mirrorgard", "blobs");
    if (dir.exists) dir.delete();
  } catch {
    /* ignore */
  }
  writeJSON(INDEX_KEY, {});
}

export function safeDelete(uri?: string) {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    /* ignore */
  }
}

/** A fresh file in the app's temp folder. */
export function tempFile(name: string) {
  const f = new File(tempDir(), `${Date.now().toString(36)}-${name}`);
  if (f.exists) f.delete();
  return f;
}

export async function writeTempBytes(name: string, bytes: Uint8Array) {
  const f = tempFile(name);
  f.create();
  await f.write(bytes);
  return f.uri;
}

export async function writeTempText(name: string, text: string) {
  const f = tempFile(name);
  f.create();
  await f.write(text);
  return f.uri;
}

/* ───────────────────────── Pickers ───────────────────────── */

function guessMime(name: string, fallback = "application/octet-stream") {
  const ext = name.split(".").pop()?.toLowerCase();
  const hit = Object.entries(EXT).find(([, e]) => e === ext);
  if (hit) return hit[0];
  if (ext === "jpeg") return "image/jpeg";
  if (ext === "m4v") return "video/mp4";
  return fallback;
}

function fileSize(uri: string) {
  try {
    return new File(uri).size ?? 0;
  } catch {
    return 0;
  }
}

/** Photos & videos from the library, original bytes where the OS allows it. */
export async function pickFromLibrary({
  multiple = false,
  allowVideo = true,
}: { multiple?: boolean; allowVideo?: boolean } = {}): Promise<LocalFile[]> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: allowVideo ? ["images", "videos"] : ["images"],
    allowsMultipleSelection: multiple,
    allowsEditing: false,
    quality: 1,
    exif: true,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
  });
  if (res.canceled || !res.assets) return [];
  return res.assets.map((a, i) => {
    const name = a.fileName ?? `${a.type === "video" ? "video" : "image"}-${Date.now()}-${i}.${a.type === "video" ? "mp4" : "jpg"}`;
    return {
      uri: a.uri,
      name,
      mimeType: a.mimeType ?? guessMime(name, a.type === "video" ? "video/mp4" : "image/jpeg"),
      size: a.fileSize ?? fileSize(a.uri),
      duration: a.duration ? a.duration / 1000 : undefined,
      exif: a.exif ?? null,
    };
  });
}

/** Any file from the Files app / document provider. */
export async function pickDocuments({
  multiple = false,
  types = ["image/*", "video/*", "application/pdf"],
}: { multiple?: boolean; types?: string[] } = {}): Promise<LocalFile[]> {
  const res = await DocumentPicker.getDocumentAsync({ type: types, multiple, copyToCacheDirectory: true });
  if (res.canceled || !res.assets) return [];
  return res.assets.map((a) => ({
    uri: a.uri,
    name: a.name,
    mimeType: a.mimeType ?? guessMime(a.name),
    size: a.size ?? fileSize(a.uri),
  }));
}

/* ───────────────────────── Sharing ───────────────────────── */

/** Opens the system share sheet so the user can save or send an export. */
export async function shareFile(file: ExportedFile, dialogTitle?: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing isn't available on this device.");
  await Sharing.shareAsync(file.uri, { mimeType: file.mimeType, dialogTitle: dialogTitle ?? file.name, UTI: utiFor(file.mimeType) });
}

function utiFor(mime: string) {
  if (mime === "application/pdf") return "com.adobe.pdf";
  if (mime === "application/zip") return "public.zip-archive";
  if (mime === "application/json") return "public.json";
  if (mime.startsWith("image/")) return "public.image";
  if (mime.startsWith("video/")) return "public.movie";
  return undefined;
}

export function formatBytes(bytes?: number) {
  if (bytes === undefined || bytes === null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
