/**
 * MIRRORGARD domain types.
 *
 * These types are the contract between the frontend and the FastAPI backend.
 * Keep them in sync with `API_CONTRACT.md` (copied from the website in /frontend).
 */

export type ID = string;
/** ISO-8601 timestamp, e.g. "2026-11-20T09:14:00.000Z" */
export type ISODate = string;

/* ───────────────────────── Files ───────────────────────── */

/** A file on this device (picked from the library / files app, or written by the app). */
export interface LocalFile {
  /** file:// or content:// URI */
  uri: string;
  name: string;
  mimeType: string;
  size: number;
  /** Video duration in seconds, when the picker reports it */
  duration?: number;
  /** EXIF tags reported by the photo picker, when available */
  exif?: Record<string, unknown> | null;
}

/** A file the app produced for the user to share or save (zip, JSON, PDF). */
export interface ExportedFile {
  uri: string;
  name: string;
  mimeType: string;
}

/* ───────────────────────── Auth ───────────────────────── */

export interface User {
  id: ID;
  name: string;
  email: string;
  createdAt: ISODate;
}

export interface Session {
  user: User;
  token: string;
}

/* ─────────────────────── Fingerprints ─────────────────────── */

export interface Keyframe {
  /** seconds into the video */
  t: number;
  dHash: string;
  pHash: string;
}

export interface Fingerprint {
  /** Exact-file hash (hex) */
  sha256: string;
  /** 64-bit difference hash (16 hex chars) */
  dHash: string;
  /** 64-bit DCT perceptual hash (16 hex chars) */
  pHash: string;
  width?: number;
  height?: number;
  /** Video only — fingerprints of sampled keyframes */
  keyframes?: Keyframe[];
}

export type Relationship =
  | "exact_copy"
  | "near_duplicate"
  | "modified_variant"
  | "possible_relation"
  | "unrelated";

/* ─────────────────────── Protected media ─────────────────────── */

export type MediaKind = "image" | "video";
export type Audience = "private" | "friends" | "public" | "professional";

export interface ConsentDeclaration {
  sharedWhere: string;
  audience: Audience;
  intendedContext: string;
  permittedUse: string;
}

export interface ProtectedMedia {
  id: ID;
  title: string;
  kind: MediaKind;
  fileName: string;
  mimeType: string;
  size: number;
  addedAt: ISODate;
  fingerprint: Fingerprint;
  /**
   * Whether an encrypted copy is kept. When false only fingerprints are stored
   * (recommended for intimate images) and no preview exists.
   */
  storedCopy: boolean;
  /** Preview/thumbnail key (only when storedCopy) */
  blobKey?: string;
  /** Original file key (only when storedCopy) */
  fileKey?: string;
  consent: ConsentDeclaration;
  protection: {
    stopNcii: "not_started" | "prepared" | "submitted";
    caseRef?: string;
  };
  discovery: {
    lastScanAt?: ISODate;
    openMatches: number;
  };
}

export interface RegisterMediaInput {
  file: LocalFile;
  title: string;
  consent: ConsentDeclaration;
  storeCopy: boolean;
}

/* ─────────────────────── Consent ledger ─────────────────────── */

export type ConsentEntryType =
  | "declaration"
  | "update"
  | "misuse_reported"
  | "withdrawn";

export interface ConsentEntry {
  id: ID;
  mediaId: ID;
  at: ISODate;
  type: ConsentEntryType;
  declaration: ConsentDeclaration;
  note?: string;
  incidentId?: ID;
  /** SHA-256 of this entry's content + prevHash — makes the ledger tamper-evident */
  hash: string;
  prevHash: string;
}

export interface NewConsentEntry {
  mediaId: ID;
  type: ConsentEntryType;
  declaration: ConsentDeclaration;
  note?: string;
  incidentId?: ID;
}

/* ─────────────────────── Incidents ─────────────────────── */

export type IncidentStatus = "open" | "monitoring" | "resolved";

export type AbuseType =
  | "deepfake"
  | "manipulated"
  | "nonconsensual_sharing"
  | "sextortion"
  | "impersonation"
  | "harassment"
  | "other";

export type MinorInvolved = "no" | "yes" | "unsure";

export interface Incident {
  id: ID;
  title: string;
  abuseTypes: AbuseType[];
  status: IncidentStatus;
  createdAt: ISODate;
  updatedAt: ISODate;
  discoveredAt: ISODate;
  /** The victim's own account of what happened */
  account: string;
  platforms: string[];
  linkedMediaIds: ID[];
  involvesMinor: MinorInvolved;
  stats: {
    evidence: number;
    takedowns: number;
    pendingTakedowns: number;
    removedTakedowns: number;
  };
}

export interface NewIncident {
  title: string;
  abuseTypes: AbuseType[];
  discoveredAt: ISODate;
  account: string;
  platforms: string[];
  linkedMediaIds: ID[];
  involvesMinor: MinorInvolved;
}

export type IncidentPatch = Partial<
  Pick<Incident, "title" | "status" | "account" | "abuseTypes" | "platforms" | "linkedMediaIds">
>;

export type TimelineEventType =
  | "created"
  | "evidence"
  | "analysis"
  | "consent"
  | "takedown"
  | "status"
  | "recurrence"
  | "discovery"
  | "protection"
  | "report"
  | "note";

export interface TimelineEvent {
  id: ID;
  incidentId?: ID;
  at: ISODate;
  type: TimelineEventType;
  title: string;
  detail?: string;
}

/* ─────────────────────── Evidence vault ─────────────────────── */

export type EvidenceKind =
  | "original"
  | "suspected"
  | "screenshot"
  | "message"
  | "video"
  | "url"
  | "document";

export interface EvidenceItem {
  id: ID;
  incidentId: ID;
  kind: EvidenceKind;
  label: string;
  note?: string;
  fileName?: string;
  mimeType?: string;
  size?: number;
  /** For URL evidence, or where the file was found */
  url?: string;
  sourcePlatform?: string;
  addedAt: ISODate;
  /** When the user says the content was captured / first seen */
  capturedAt?: ISODate;
  fingerprint?: Fingerprint;
  /** Preview/thumbnail key */
  blobKey?: string;
  /** Original, bit-exact file key (what the SHA-256 refers to) */
  fileKey?: string;
  /** Sensitive items are blurred until explicitly revealed */
  sensitive: boolean;
  /** Linked protected media item (for originals) */
  mediaId?: ID;
  integrity?: IntegrityReport;
}

export interface NewEvidence {
  incidentId: ID;
  kind: EvidenceKind;
  label: string;
  note?: string;
  file?: LocalFile;
  url?: string;
  sourcePlatform?: string;
  capturedAt?: ISODate;
  sensitive: boolean;
  mediaId?: ID;
}

export type AuditAction =
  | "uploaded"
  | "fingerprinted"
  | "viewed"
  | "analysed"
  | "exported"
  | "included_in_report"
  | "deleted";

export interface AuditEvent {
  id: ID;
  at: ISODate;
  action: AuditAction;
  evidenceId?: ID;
  incidentId?: ID;
  detail?: string;
}

/* ─────────────────────── Integrity lab ─────────────────────── */

export type IndicatorStrength = "info" | "weak" | "moderate" | "strong";
export type IndicatorSource =
  | "metadata"
  | "compression"
  | "forensic"
  | "comparison"
  | "model"
  /** Checks run by the MIRRORGARD server (its AI detectors and forensic heuristics) */
  | "server";

export interface Indicator {
  id: string;
  source: IndicatorSource;
  strength: IndicatorStrength;
  title: string;
  detail: string;
}

export interface MetadataField {
  label: string;
  value: string;
}

export interface IntegrityReport {
  analysedAt: ISODate;
  fileName?: string;
  metadata: MetadataField[];
  hasLocation: boolean;
  indicators: Indicator[];
  summary: {
    level: "few" | "some" | "several";
    headline: string;
  };
  /** Error-level-analysis visualisation, resolved via files.url() */
  elaBlobKey?: string;
  /** Whether model-based (server) analysis contributed to this report */
  modelAnalysis: boolean;
}

export interface ComparisonResult {
  exactMatch: boolean;
  dHashDistance: number;
  pHashDistance: number;
  /** 0..1 */
  similarity: number;
  relationship: Relationship;
  /** Heatmap of pixel differences, resolved via files.url() */
  diffBlobKey?: string;
  /** False when the two images have different aspect ratios (likely cropped) */
  alignable: boolean;
  /** Fraction of the image with notable change, 0..1 */
  changedArea: number;
  /** Bounding box of the main changed region, normalised 0..1 */
  changedRegion?: { x: number; y: number; w: number; h: number };
}

/* ─────────────────────── Lineage ─────────────────────── */

export type LineageNodeRole = "original" | "variant" | "reupload";

export interface LineageNode {
  id: ID;
  refType: "evidence" | "media";
  refId: ID;
  role: LineageNodeRole;
  label: string;
  blobKey?: string;
  platform?: string;
  at: ISODate;
  sensitive: boolean;
}

export interface LineageEdge {
  id: ID;
  source: ID;
  target: ID;
  relationship: Relationship;
  similarity: number;
}

export interface LineageGraph {
  nodes: LineageNode[];
  edges: LineageEdge[];
}

/* ─────────────────────── Takedowns ─────────────────────── */

export type TakedownStatus =
  | "draft"
  | "submitted"
  | "pending"
  | "removed"
  | "rejected"
  | "escalated";

export interface TakedownHistoryEntry {
  at: ISODate;
  status: TakedownStatus;
  note?: string;
}

export interface TakedownRequest {
  id: ID;
  incidentId: ID;
  platformId: string;
  url: string;
  reportedAccount?: string;
  referenceNumber?: string;
  status: TakedownStatus;
  createdAt: ISODate;
  updatedAt: ISODate;
  submittedAt?: ISODate;
  followUpAt?: ISODate;
  complaintText: string;
  history: TakedownHistoryEntry[];
}

export interface NewTakedown {
  incidentId: ID;
  platformId: string;
  url: string;
  reportedAccount?: string;
  complaintText: string;
  status: TakedownStatus;
  referenceNumber?: string;
}

export interface TakedownUpdate {
  status?: TakedownStatus;
  referenceNumber?: string;
  followUpAt?: ISODate;
  note?: string;
}

export type PlatformCategory = "social" | "messaging" | "video" | "search" | "other";

export interface PlatformGuide {
  id: string;
  name: string;
  category: PlatformCategory;
  steps: string[];
  formUrl?: string;
  escalation: string;
  /** Typical first-response window as published or observed */
  expectedResponse: string;
  stopNcii: boolean;
}

/* ─────────────────────── Exposure discovery ─────────────────────── */

export type DiscoveryStatus = "needs_review" | "confirmed" | "dismissed";

export interface DiscoveryScan {
  id: ID;
  mediaIds: ID[];
  startedAt: ISODate;
  finishedAt?: ISODate;
  status: "running" | "complete" | "failed";
  resultCount: number;
  sourcesSearched: string[];
}

export interface DiscoveryResult {
  id: ID;
  scanId: ID;
  mediaId: ID;
  url: string;
  domain: string;
  pageTitle: string;
  firstSeen: ISODate;
  similarity: number;
  relationship: Relationship;
  status: DiscoveryStatus;
  incidentId?: ID;
}

/* ─────────────────────── Recurrence ─────────────────────── */

export interface RecurrenceMatch {
  refType: "evidence" | "media";
  refId: ID;
  incidentId?: ID;
  label: string;
  blobKey?: string;
  similarity: number;
  relationship: Relationship;
}

export interface RecurrenceCheck {
  id: ID;
  at: ISODate;
  fileName: string;
  blobKey?: string;
  fingerprint: Fingerprint;
  matches: RecurrenceMatch[];
  status: "needs_review" | "linked" | "no_match" | "dismissed";
  linkedIncidentId?: ID;
  sourceUrl?: string;
}

export interface TrackedIdentifier {
  id: ID;
  type: "url" | "account";
  value: string;
  platform?: string;
  incidentIds: ID[];
  firstSeen: ISODate;
  lastSeen: ISODate;
  occurrences: number;
}

/* ─────────────────────── Protection ─────────────────────── */

export type ProtectionService = "stopncii" | "takeitdown";

export interface ProtectionCase {
  id: ID;
  service: ProtectionService;
  mediaIds: ID[];
  caseNumber?: string;
  createdAt: ISODate;
  note?: string;
}

export interface ProtectionPartner {
  name: string;
  category: string;
}

/* ─────────────────────── Resources & assistant ─────────────────────── */

export type ResourceCategory =
  | "emergency"
  | "cybercrime"
  | "women"
  | "mental_health"
  | "child"
  | "protection"
  | "legal";

export interface SupportResource {
  id: string;
  name: string;
  description: string;
  category: ResourceCategory;
  phone?: string;
  url?: string;
  hours?: string;
}

export interface AssistantAction {
  label: string;
  href: string;
}

export interface AssistantMessage {
  id: ID;
  role: "user" | "assistant";
  content: string;
  at: ISODate;
  actions?: AssistantAction[];
}

/* ─────────────────────── Dashboard ─────────────────────── */

export interface DashboardSummary {
  openIncidents: number;
  protectedMedia: number;
  pendingTakedowns: number;
  removedTakedowns: number;
  needsReview: number;
  evidenceItems: number;
  followUpsDue: TakedownRequest[];
  recentActivity: TimelineEvent[];
}

/* ─────────────────────── Reports ─────────────────────── */

export interface ReportOptions {
  includeAccount: boolean;
  includeEvidence: boolean;
  includeIntegrity: boolean;
  includeLineage: boolean;
  includeConsent: boolean;
  includeTakedowns: boolean;
  includeTimeline: boolean;
  includeThumbnails: boolean;
  evidenceIds?: ID[];
}

export interface IncidentReport {
  generatedAt: ISODate;
  reportId: string;
  incident: Incident;
  evidence: EvidenceItem[];
  lineage: LineageGraph;
  consent: ConsentEntry[];
  media: ProtectedMedia[];
  takedowns: TakedownRequest[];
  timeline: TimelineEvent[];
}
