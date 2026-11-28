/**
 * Request/response shapes of the MIRRORGARD FastAPI backend (snake_case).
 *
 * The implemented ones mirror the teammate's Pydantic schemas
 * (MIRRORGARD_BACKEND/app/schemas, docs/API_CONTRACT.md v1.4). The server
 * rejects unknown request fields with 422, so requests must match exactly.
 * Timestamps come back as naive UTC ISO strings ("2026-11-27T07:50:00.123456");
 * read them with `serverTime()`.
 *
 * The "planned" section is the app's proposal for modules the server doesn't
 * have yet — see API_INTEGRATION.md.
 */
import type { ConsentEntryType, Audience, TakedownStatus } from "@/lib/api/types";

export type RemoteId = string;

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

/* ── Health ── */

export interface HealthResponse {
  status: string;
  message?: string;
}

/* ── Auth & profile ── */

export interface RegisterRequest {
  email: string;
  /** 8–128 characters */
  password: string;
  display_name?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UserDto {
  id: RemoteId;
  email: string;
  display_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  /** seconds */
  expires_in: number;
  user: UserDto;
}

export interface ProfileUpdateRequest {
  /** 1–255 characters, or null to clear */
  display_name: string | null;
}

/* ── Image Integrity Lab (private server-side image storage) ── */

export interface ImageRecordDto {
  id: RemoteId;
  user_id: RemoteId;
  original_filename: string;
  sha256_hash: string;
  image_format: string;
  mime_type: string;
  file_size_bytes: number;
  width: number;
  height: number;
  has_exif: boolean;
  /** Only on upload / single-record reads */
  exif_metadata?: Record<string, unknown>;
  uploaded_at: string;
  integrity_note?: string;
}

/* ── Incidents ── */

export type ServerIncidentType = "image_misuse" | "deepfake_suspected" | "blackmail" | "impersonation" | "harassment" | "other";
export type ServerIncidentStatus = "open" | "reviewing" | "resolved" | "closed";

export interface IncidentCreateRequest {
  /** 1–200 characters */
  title: string;
  /** up to 5000 characters */
  description?: string | null;
  incident_type: ServerIncidentType;
  /** Server image record ids (from /integrity/upload) owned by the user */
  evidence_image_ids?: RemoteId[];
}

export interface IncidentUpdateRequest {
  title?: string;
  description?: string | null;
  status?: ServerIncidentStatus;
}

export interface IncidentDto {
  id: RemoteId;
  user_id: RemoteId;
  title: string;
  description: string | null;
  incident_type: ServerIncidentType;
  status: ServerIncidentStatus;
  evidence_count: number;
  created_at: string;
  updated_at: string;
  /** Detail responses only */
  evidence?: ImageRecordDto[];
}

/* ── Forensic analysis ── */

export interface AnalysisCreateRequest {
  image_id: RemoteId;
}

export interface AnalysisIndicatorDto {
  type: string;
  severity: "low" | "medium" | "high" | string;
  description: string;
  value?: number | string | null;
}

export interface DetectorSectionDto {
  /** completed | inconclusive | unavailable | failed | not_applicable */
  status: string;
  model_id: string;
  model_version: string;
  /** e.g. likely_ai_generated, likely_human_created, face_manipulation_signal, no_face_detected */
  label: string;
  /** Uncalibrated model score 0..1, not a probability */
  raw_score?: number | null;
  score_type?: string | null;
  face_manipulation_indicators?: string[];
  explanation: string;
  limitations: string;
}

export interface TraditionalForensicsDto {
  status: string;
  model_name: string;
  model_version: string;
  risk_classification: string;
  indicators: AnalysisIndicatorDto[];
  explanation: string;
  limitations: string;
}

export interface AnalysisDto {
  analysis_id: RemoteId;
  image_id: RemoteId;
  model_name: string;
  model_version: string;
  status: "pending" | "completed" | "failed";
  risk_classification: "low" | "medium" | "high" | "undetermined";
  confidence_score: number | null;
  /** Traditional heuristics plus AI / face-manipulation signals, combined */
  detected_indicators: AnalysisIndicatorDto[];
  limitations_explanation: string;
  ai_detection?: DetectorSectionDto | null;
  deepfake_detection?: DetectorSectionDto | null;
  traditional_forensics?: TraditionalForensicsDto | null;
  /** label: no_strong_indicators | indicators_detected | inconclusive | partial_traditional_only | failed */
  overall_assessment?: { label: string; explanation: string } | null;
  created_at: string;
  completed_at: string | null;
}

/* ── Image Trace (opt-in reverse image search) ── */

export interface ImageTraceProviderDto {
  available: boolean;
  provider_name: string;
  display_name: string;
  privacy_disclosure: string;
  supported_match_types: string[];
  unavailable_reason: string | null;
}

export interface ImageTraceSearchRequest {
  image_id: RemoteId;
  /** The server refuses to search unless this is true */
  consent_given: true;
}

export type TraceReviewStatus = "unreviewed" | "safe" | "suspicious" | "confirmed_misuse";

export interface ImageTraceMatchDto {
  id: RemoteId;
  search_id: RemoteId;
  domain: string;
  result_url: string;
  thumbnail_url: string | null;
  page_title: string | null;
  match_type: string | null;
  /** 0..1 when the provider reports one */
  similarity_score: number | null;
  review_status: TraceReviewStatus;
  user_notes: string | null;
  incident_id: RemoteId | null;
  created_at: string;
  updated_at: string;
}

export interface ImageTraceSearchDto {
  id: RemoteId;
  image_id: RemoteId;
  image_original_filename: string;
  provider_name: string;
  provider_display_name: string;
  consent_given: boolean;
  consent_timestamp: string;
  status: "completed" | "failed" | string;
  match_count: number;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
  /** Detail responses only */
  matches?: ImageTraceMatchDto[];
}

export interface TraceReviewRequest {
  review_status: TraceReviewStatus;
  user_notes?: string | null;
}

/* ── Deepfake Shield (identity cloak; app/schemas/shield.py) ── */

/** low = 6/255 (subtle), medium = 8/255 (default), high = 12/255 (visible texture) */
export type ShieldStrength = "low" | "medium" | "high";
export type ShieldStatus = "pending" | "processing" | "completed" | "failed";
export type ProtectionLevel = "strong" | "partial" | "weak";

export interface ShieldEngineDto {
  available: boolean;
  detail: string;
  target_model: string;
  validator_model: string;
  detector_model: string;
  strengths: ShieldStrength[];
  notice: string;
}

export interface ShieldCreateRequest {
  /** From POST /integrity/upload */
  image_id: RemoteId;
  strength?: ShieldStrength;
}

/** Cosine similarity of a face to the original photo's face; null when no face was found. */
export interface ShieldVariantDto {
  name: "as_saved" | "jpeg_75" | "social_1080";
  label: string;
  description: string;
  faces_found: number;
  target_similarity: number | null;
  target_similarity_unprotected: number | null;
  validator_similarity: number | null;
  validator_similarity_unprotected: number | null;
}

export interface ShieldReportDto {
  engine_version: string;
  protection_level: ProtectionLevel;
  summary: string;
  faces_detected: number;
  faces_protected: number;
  strength: ShieldStrength;
  epsilon_255: number;
  target_model: string;
  validator_model: string;
  detector_model: string;
  /** Below this the target model reads a different person (InsightFace's guidance) */
  target_different_below: number;
  /** At or above this the target model reads the same person */
  target_same_from: number;
  /** At or above this the validator model reads the same person */
  validator_same_from: number;
  variants: ShieldVariantDto[];
  quality: { psnr_db: number; ssim: number; face_ssim: number; max_pixel_change: number };
  metadata_removed: boolean;
  duration_seconds: number;
  limitations: string;
}

export interface ShieldJobDto {
  shield_id: RemoteId;
  image_id: RemoteId;
  strength: ShieldStrength;
  status: ShieldStatus;
  /** 0..1 */
  progress: number;
  error_message: string | null;
  output: { mime_type: string; width: number; height: number; file_size_bytes: number; sha256: string } | null;
  report: ShieldReportDto | null;
  created_at: string;
  completed_at: string | null;
}

/* ── Check on Image (AI-generated / deepfake / edit detection; app/schemas/image_check.py) ── */

export type ImageCheckStatus = "pending" | "processing" | "completed" | "failed";
export type ImageCheckStage = "queued" | "reading" | "metadata" | "ai_generated" | "faces" | "manipulation" | "report" | "done";
export type CheckSectionStatus = "completed" | "inconclusive" | "not_applicable" | "unavailable" | "failed";
/** Each model's raw score, banded with the report's `thresholds` (not a calibrated probability). */
export type CheckScoreBand = "low" | "uncertain" | "high";
export type CheckSignalStrength = "strong" | "moderate" | "weak" | "info";
export type ImageCheckVerdict =
  | "likely_ai_generated"
  | "likely_manipulated"
  | "possible_deepfake"
  | "no_strong_signals"
  | "inconclusive"
  | "analysis_unavailable";

export interface ImageCheckCreateRequest {
  /** From POST /integrity/upload */
  image_id: RemoteId;
  /** True when the app re-encoded the photo first (HEIC → JPEG), so original metadata is gone */
  converted_on_device?: boolean;
}

export interface CheckModelInfoDto {
  key: string;
  name: string;
  version: string;
  licence: string;
  source: string;
}

export interface CheckSignalDto {
  code: string;
  title: string;
  detail: string;
  strength: CheckSignalStrength;
}

export interface CheckSectionDto {
  status: CheckSectionStatus;
  verdict: string;
  title: string;
  summary: string;
  score: number | null;
  band: CheckScoreBand | null;
  signals: CheckSignalDto[];
  limitations: string[];
  model: CheckModelInfoDto | null;
  duration_seconds: number | null;
}

export interface CheckFaceDto {
  index: number;
  /** x, y, width, height in image pixels (after EXIF rotation) */
  box: number[];
  size_px: number;
  position: string;
  score: number | null;
  band: CheckScoreBand | null;
  quality: "ok" | "blurry" | "small" | "skipped";
  note: string | null;
}

export interface CheckMetadataFactsDto {
  format: string;
  mime_type: string;
  width: number;
  height: number;
  file_size_bytes: number;
  has_exif: boolean;
  has_xmp: boolean;
  has_c2pa: boolean;
  camera: string | null;
  software: string | null;
  captured_at: string | null;
  gps_present: boolean;
  jpeg_quality: number | null;
  digital_source_type: string | null;
  generator: string | null;
  ai_declared: boolean;
  ai_edit_declared: boolean;
  animated: boolean;
  converted_on_device: boolean;
}

export interface ImageCheckReportDto {
  engine_version: string;
  overall: {
    verdict: ImageCheckVerdict;
    /** How strongly the evidence supports the verdict; null when nothing could run */
    confidence: "low" | "medium" | "high" | null;
    headline: string;
    summary: string;
    reasons: string[];
    /** Which combination rule decided (docs: app/services/image_check/report.py) */
    rule: string;
  };
  ai_generated: CheckSectionDto & { crop_scores: number[] | null };
  face_manipulation: CheckSectionDto & { faces: CheckFaceDto[]; faces_detected: number };
  manipulation: CheckSectionDto & {
    flagged_area: number | null;
    analysed_size: number[] | null;
    /** Native-resolution tiles the edit detector ran on */
    tiles: number | null;
    heatmap_available: boolean;
  };
  metadata: CheckSectionDto & { facts: CheckMetadataFactsDto };
  image: { width: number; height: number; format: string; file_size_bytes: number; converted_on_device: boolean };
  models: CheckModelInfoDto[];
  /** Per section: scores below `low` = no strong signal, at or above `high` = a finding */
  thresholds: Record<"ai_generated" | "face_manipulation" | "manipulation", { low: number; high: number }>;
  limitations: string[];
  duration_seconds: number;
}

export interface ImageCheckJobDto {
  check_id: RemoteId;
  image_id: RemoteId;
  status: ImageCheckStatus;
  stage: ImageCheckStage;
  /** 0..1 */
  progress: number;
  error_message: string | null;
  report: ImageCheckReportDto | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface ImageCheckEngineDto {
  available: boolean;
  detail: string;
  models: (CheckModelInfoDto & { purpose: string; available: boolean; loaded: boolean; detail: string })[];
  notice: string;
  limitations: string[];
}

/* ── Identity Consent (AI-use consent; app/schemas/identity_consent.py) ── */

export type ConsentRuleDecision = "allowed" | "denied";
export type ConsentPolicyStatus = "active" | "revoked";
/** Per photo: "updated" = the policy changed after linking (the latest version applies). */
export type PhotoConsentStatus = "active" | "updated" | "revoked" | "no_policy";
export type ConsentVerificationDecision =
  | "allowed"
  | "denied"
  | "consent_unavailable"
  | "record_not_found"
  | "verification_unavailable"
  | "invalid_request";

export interface ConsentCategoryDto {
  key: string;
  label: string;
  description: string;
  /** Grouping only: every category is denied until allowed */
  sensitive: boolean;
  /** false = locked to denied (explicit / sexualised edits) */
  can_allow: boolean;
}

export interface ConsentCategoriesDto {
  items: ConsentCategoryDto[];
  default_decision: "denied";
  notice: string;
}

export interface ConsentPolicyUpdateRequest {
  /** The full rule set; any category not "allowed" is denied */
  rules: Record<string, ConsentRuleDecision>;
}

export interface ConsentPolicyDto {
  policy_id: RemoteId;
  owner_id: RemoteId;
  version: number;
  status: ConsentPolicyStatus;
  rules: Record<string, ConsentRuleDecision>;
  allowed_categories: string[];
  revoked_at: string | null;
  created_at: string;
  updated_at: string;
  linked_photos: number;
}

export interface ConsentPolicyVersionDto {
  version: number;
  status: ConsentPolicyStatus;
  change: "created" | "updated" | "revoked" | "restored";
  rules: Record<string, ConsentRuleDecision>;
  created_at: string;
}

export interface ConsentPhotoLinkRequest {
  shield_id: RemoteId;
}

export interface ConsentPhotoDto {
  link_id: RemoteId;
  shield_id: RemoteId;
  /** Opaque handle platforms send ("mgc_…"); reveals nothing about the owner */
  consent_reference: string;
  /** SHA-256 of the shielded JPEG */
  image_sha256: string;
  protection_level: ProtectionLevel | null;
  strength: ShieldStrength;
  shielded_at: string | null;
  linked_at: string;
  policy_version_at_link: number | null;
  policy_version: number | null;
  consent_status: PhotoConsentStatus;
}

export interface ConsentActivityDto {
  verification_id: RemoteId;
  platform_name: string;
  category: string;
  category_label: string;
  decision: ConsentVerificationDecision;
  reason: string;
  policy_version: number | null;
  link_id: RemoteId | null;
  shield_id: RemoteId | null;
  created_at: string;
}

/* Demonstration gateway (a stand-in AI platform on the server) */

export interface GatewayTransformationDto {
  key: string;
  label: string;
  description: string;
  category: string;
  category_label: string;
}

export interface GatewayTransformationsDto {
  gateway: string;
  notice: string;
  items: GatewayTransformationDto[];
}

export interface GatewayProcessRequest {
  transformation: string;
  consent_reference?: string;
  image_sha256?: string;
}

export interface GatewayProcessDto {
  gateway: string;
  outcome: "allowed" | "blocked_by_consent" | "blocked_unverified";
  headline: string;
  explanation: string;
  transformation: string;
  transformation_label: string;
  category: string;
  category_label: string;
  verification: {
    decision: ConsentVerificationDecision;
    reason: string;
    http_status: number | null;
    policy_version: number | null;
    verification_id: RemoteId | null;
    message: string;
  };
  /** Always false: the demo never runs an AI model */
  processed: false;
  notice: string;
}

/* ── Planned modules (app proposal, not on the server yet) ── */

export interface MediaCreateRequest {
  title: string;
  description?: string;
  media_type: "image" | "video";
  file_name?: string;
  mime_type?: string;
  size_bytes?: number;
  sha256?: string;
}

export interface MediaDto {
  id: RemoteId;
}

export interface ConsentCreateRequest {
  media_id: RemoteId;
  entry_type: ConsentEntryType;
  shared_where: string;
  audience: Audience;
  intended_context: string;
  permitted_use: string;
  note?: string;
  recorded_at: string;
  /** The on-device hash chain, so the server can verify it too */
  entry_hash: string;
  prev_hash: string;
}

export interface ConsentDto {
  id: RemoteId;
}

export interface TakedownCreateRequest {
  incident_id?: RemoteId;
  platform: string;
  url: string;
  reported_account?: string;
  complaint_text: string;
  status: TakedownStatus;
  reference_number?: string;
}

export interface TakedownDto {
  id: RemoteId;
}
