/**
 * One typed function per backend endpoint. Paths are relative to /api/v1
 * (the client adds it). See MIRRORGARD_BACKEND/docs/API_CONTRACT.md.
 */
import { formData, request, type UploadFile } from "./client";
import type {
  AnalysisCreateRequest,
  AnalysisDto,
  ConsentActivityDto,
  ConsentCategoriesDto,
  ConsentCreateRequest,
  ConsentDto,
  ConsentPhotoDto,
  ConsentPhotoLinkRequest,
  ConsentPolicyDto,
  ConsentPolicyUpdateRequest,
  ConsentPolicyVersionDto,
  GatewayProcessDto,
  GatewayProcessRequest,
  GatewayTransformationsDto,
  HealthResponse,
  ImageCheckCreateRequest,
  ImageCheckEngineDto,
  ImageCheckJobDto,
  ImageRecordDto,
  ImageTraceMatchDto,
  ImageTraceProviderDto,
  ImageTraceSearchDto,
  ImageTraceSearchRequest,
  IncidentCreateRequest,
  IncidentDto,
  IncidentUpdateRequest,
  LoginRequest,
  MediaCreateRequest,
  MediaDto,
  Page,
  ProfileUpdateRequest,
  RegisterRequest,
  RemoteId,
  ShieldCreateRequest,
  ShieldEngineDto,
  ShieldJobDto,
  TakedownCreateRequest,
  TakedownDto,
  TokenResponse,
  TraceReviewRequest,
  UserDto,
} from "./types";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ContractEndpoint {
  module: string;
  method: HttpMethod;
  /** Path template relative to /api/v1, e.g. "/incidents/{incident_id}" */
  path: string;
  /** What the app does with it once the server has it */
  usedFor: string;
}

/** The backend's endpoint table (implemented, then planned), in API_CONTRACT.md order. */
export const CONTRACT_ENDPOINTS: ContractEndpoint[] = [
  { module: "Health", method: "GET", path: "/health", usedFor: "Connection status" },
  { module: "Account", method: "POST", path: "/auth/register", usedFor: "Create account" },
  { module: "Account", method: "POST", path: "/auth/login", usedFor: "Sign in" },
  { module: "Account", method: "GET", path: "/users/me", usedFor: "Your name" },
  { module: "Account", method: "PATCH", path: "/users/me", usedFor: "Change your name" },
  { module: "Image integrity", method: "POST", path: "/integrity/upload", usedFor: "Private upload for server checks" },
  { module: "Image integrity", method: "GET", path: "/integrity", usedFor: "—" },
  { module: "Image integrity", method: "GET", path: "/integrity/{image_id}", usedFor: "—" },
  { module: "Image integrity", method: "GET", path: "/integrity/{image_id}/preview", usedFor: "—" },
  { module: "Incidents", method: "POST", path: "/incidents", usedFor: "Backs up new cases" },
  { module: "Incidents", method: "GET", path: "/incidents", usedFor: "Brings in cases from the server" },
  { module: "Incidents", method: "GET", path: "/incidents/{incident_id}", usedFor: "—" },
  { module: "Incidents", method: "PATCH", path: "/incidents/{incident_id}", usedFor: "Syncs status and edits" },
  { module: "Forensic analysis", method: "POST", path: "/analysis", usedFor: "AI-generation, face and forensic checks" },
  { module: "Forensic analysis", method: "GET", path: "/analysis", usedFor: "—" },
  { module: "Forensic analysis", method: "GET", path: "/analysis/{analysis_id}", usedFor: "Waiting for slow analyses" },
  { module: "Image trace", method: "GET", path: "/image-trace/provider", usedFor: "Is reverse image search set up?" },
  { module: "Image trace", method: "POST", path: "/image-trace/searches", usedFor: "Exposure scans" },
  { module: "Image trace", method: "GET", path: "/image-trace/searches", usedFor: "—" },
  { module: "Image trace", method: "GET", path: "/image-trace/searches/{search_id}", usedFor: "—" },
  { module: "Image trace", method: "DELETE", path: "/image-trace/searches/{search_id}", usedFor: "—" },
  { module: "Image trace", method: "PATCH", path: "/image-trace/matches/{match_id}/review", usedFor: "Your review of a match" },
  { module: "Image trace", method: "POST", path: "/image-trace/matches/{match_id}/save-to-incident", usedFor: "—" },
  { module: "Deepfake shield", method: "GET", path: "/shield/engine", usedFor: "Is the shield set up?" },
  { module: "Deepfake shield", method: "POST", path: "/shield", usedFor: "Cloak the faces in a photo" },
  { module: "Deepfake shield", method: "GET", path: "/shield", usedFor: "Your shielded photos" },
  { module: "Deepfake shield", method: "GET", path: "/shield/{shield_id}", usedFor: "Progress and protection report" },
  { module: "Deepfake shield", method: "GET", path: "/shield/{shield_id}/image", usedFor: "Download the shielded copy" },
  { module: "Deepfake shield", method: "DELETE", path: "/shield/{shield_id}", usedFor: "Remove it from the server" },
  { module: "Check on Image", method: "GET", path: "/image-check/engine", usedFor: "Which detectors are set up?" },
  { module: "Check on Image", method: "POST", path: "/image-check", usedFor: "AI, deepfake and edit detection" },
  { module: "Check on Image", method: "GET", path: "/image-check", usedFor: "Your recent checks" },
  { module: "Check on Image", method: "GET", path: "/image-check/{check_id}", usedFor: "Progress and report" },
  { module: "Check on Image", method: "GET", path: "/image-check/{check_id}/heatmap", usedFor: "Highlighted edited area" },
  { module: "Check on Image", method: "DELETE", path: "/image-check/{check_id}", usedFor: "Delete a report" },
  { module: "AI consent", method: "GET", path: "/identity-consent/policy", usedFor: "Your AI consent policy" },
  { module: "AI consent", method: "PUT", path: "/identity-consent/policy", usedFor: "Save what AI may do with your face" },
  { module: "AI consent", method: "POST", path: "/identity-consent/policy/revoke", usedFor: "Revoke every permission" },
  { module: "AI consent", method: "GET", path: "/identity-consent/policy/versions", usedFor: "Policy history" },
  { module: "AI consent", method: "GET", path: "/identity-consent/photos", usedFor: "Shielded photos under your policy" },
  { module: "AI consent", method: "POST", path: "/identity-consent/photos", usedFor: "Link a shielded photo" },
  { module: "AI consent", method: "DELETE", path: "/identity-consent/photos/{link_id}", usedFor: "Unlink a photo" },
  { module: "AI consent", method: "GET", path: "/identity-consent/activity", usedFor: "Who checked your photos" },
  { module: "AI consent", method: "GET", path: "/consent-verification/categories", usedFor: "The AI-use categories" },
  { module: "AI consent", method: "POST", path: "/consent-verification/verify", usedFor: "For AI platforms (not called by the app)" },
  { module: "AI consent", method: "GET", path: "/demo-gateway/transformations", usedFor: "Demo AI platform's request types" },
  { module: "AI consent", method: "POST", path: "/demo-gateway/requests", usedFor: "Try the demo AI platform" },
  { module: "Media registration", method: "POST", path: "/media", usedFor: "Backs up protected-photo records" },
  { module: "Media registration", method: "GET", path: "/media/{media_id}", usedFor: "—" },
  { module: "Image DNA", method: "POST", path: "/fingerprint", usedFor: "—" },
  { module: "Image DNA", method: "GET", path: "/fingerprint/{fingerprint_id}", usedFor: "—" },
  { module: "Consent ledger", method: "POST", path: "/consent", usedFor: "Backs up ledger entries" },
  { module: "Consent ledger", method: "GET", path: "/consent/{media_id}", usedFor: "—" },
  { module: "Evidence vault", method: "POST", path: "/vault", usedFor: "—" },
  { module: "Evidence vault", method: "GET", path: "/vault/{media_id}", usedFor: "—" },
  { module: "Takedown assistance", method: "POST", path: "/takedown", usedFor: "Backs up takedown requests" },
  { module: "Takedown assistance", method: "GET", path: "/takedown/{request_id}", usedFor: "—" },
];

const id = (v: RemoteId) => encodeURIComponent(String(v));
type Paging = { limit?: number; offset?: number };

export const backend = {
  health: (baseUrl?: string) => request<HealthResponse>("GET", "/health", { auth: false, timeoutMs: 6000, baseUrl }),

  auth: {
    register: (body: RegisterRequest) => request<UserDto>("POST", "/auth/register", { body, auth: false }),
    login: (body: LoginRequest) => request<TokenResponse>("POST", "/auth/login", { body, auth: false }),
  },

  users: {
    me: () => request<UserDto>("GET", "/users/me"),
    update: (body: ProfileUpdateRequest) => request<UserDto>("PATCH", "/users/me", { body }),
  },

  images: {
    /** multipart `file`: JPEG, PNG or WebP up to 10 MB, kept privately on the server */
    upload: async (file: UploadFile) =>
      request<ImageRecordDto>("POST", "/integrity/upload", { form: await formData({}, { file }), timeoutMs: 60_000 }),
    get: (imageId: RemoteId) => request<ImageRecordDto>("GET", `/integrity/${id(imageId)}`),
  },

  incidents: {
    create: (body: IncidentCreateRequest) => request<IncidentDto>("POST", "/incidents", { body }),
    list: (page: Paging = {}) => request<Page<IncidentDto>>("GET", "/incidents", { query: page }),
    get: (incidentId: RemoteId) => request<IncidentDto>("GET", `/incidents/${id(incidentId)}`),
    update: (incidentId: RemoteId, body: IncidentUpdateRequest) => request<IncidentDto>("PATCH", `/incidents/${id(incidentId)}`, { body }),
  },

  analysis: {
    /** Runs synchronously on the server today (202 with a completed report); models can be slow. */
    create: (body: AnalysisCreateRequest) => request<AnalysisDto>("POST", "/analysis", { body, timeoutMs: 120_000 }),
    get: (analysisId: RemoteId) => request<AnalysisDto>("GET", `/analysis/${id(analysisId)}`),
  },

  imageTrace: {
    provider: () => request<ImageTraceProviderDto>("GET", "/image-trace/provider", { timeoutMs: 8000 }),
    search: (body: ImageTraceSearchRequest) => request<ImageTraceSearchDto>("POST", "/image-trace/searches", { body, timeoutMs: 90_000 }),
    review: (matchId: RemoteId, body: TraceReviewRequest) =>
      request<ImageTraceMatchDto>("PATCH", `/image-trace/matches/${id(matchId)}/review`, { body }),
  },

  shield: {
    engine: () => request<ShieldEngineDto>("GET", "/shield/engine", { timeoutMs: 8000 }),
    /** Queues the job and returns at once (202); poll `get` for progress. */
    create: (body: ShieldCreateRequest) => request<ShieldJobDto>("POST", "/shield", { body }),
    list: (page: Paging = {}) => request<Page<ShieldJobDto>>("GET", "/shield", { query: page }),
    get: (shieldId: RemoteId) => request<ShieldJobDto>("GET", `/shield/${id(shieldId)}`),
    remove: (shieldId: RemoteId) => request<void>("DELETE", `/shield/${id(shieldId)}`),
    /** Path for the JPEG download (needs the bearer token; see lib/shield.ts). */
    imagePath: (shieldId: RemoteId) => `/shield/${id(shieldId)}/image`,
  },

  imageCheck: {
    engine: () => request<ImageCheckEngineDto>("GET", "/image-check/engine", { timeoutMs: 8000 }),
    /** Queues the check and returns at once (202); poll `get` for the stage and report. */
    create: (body: ImageCheckCreateRequest) => request<ImageCheckJobDto>("POST", "/image-check", { body }),
    list: (page: Paging = {}) => request<Page<ImageCheckJobDto>>("GET", "/image-check", { query: page }),
    get: (checkId: RemoteId) => request<ImageCheckJobDto>("GET", `/image-check/${id(checkId)}`),
    remove: (checkId: RemoteId) => request<void>("DELETE", `/image-check/${id(checkId)}`),
    /** Path for the transparent PNG overlay (needs the bearer token; see lib/image-check.ts). */
    heatmapPath: (checkId: RemoteId) => `/image-check/${id(checkId)}/heatmap`,
  },

  identityConsent: {
    categories: () => request<ConsentCategoriesDto>("GET", "/consent-verification/categories", { auth: false, timeoutMs: 8000 }),
    /** 404 when no policy has been set up yet */
    policy: () => request<ConsentPolicyDto>("GET", "/identity-consent/policy"),
    savePolicy: (body: ConsentPolicyUpdateRequest) => request<ConsentPolicyDto>("PUT", "/identity-consent/policy", { body }),
    revoke: () => request<ConsentPolicyDto>("POST", "/identity-consent/policy/revoke"),
    versions: (page: Paging = {}) => request<Page<ConsentPolicyVersionDto>>("GET", "/identity-consent/policy/versions", { query: page }),
    photos: (page: Paging = {}) => request<Page<ConsentPhotoDto>>("GET", "/identity-consent/photos", { query: page }),
    /** Idempotent: 201 new link, 200 if already linked */
    link: (body: ConsentPhotoLinkRequest) => request<ConsentPhotoDto>("POST", "/identity-consent/photos", { body }),
    unlink: (linkId: RemoteId) => request<void>("DELETE", `/identity-consent/photos/${id(linkId)}`),
    activity: (page: Paging = {}) => request<Page<ConsentActivityDto>>("GET", "/identity-consent/activity", { query: page }),
  },

  /** MIRRORGARD-integrated demonstration AI platform (on the server; never runs AI). */
  demoGateway: {
    transformations: () => request<GatewayTransformationsDto>("GET", "/demo-gateway/transformations"),
    send: (body: GatewayProcessRequest) => request<GatewayProcessDto>("POST", "/demo-gateway/requests", { body, timeoutMs: 20_000 }),
  },

  /* Planned on the server — used automatically once they appear in its OpenAPI schema. */
  media: {
    create: (body: MediaCreateRequest) => request<MediaDto>("POST", "/media", { body }),
  },
  consent: {
    create: (body: ConsentCreateRequest) => request<ConsentDto>("POST", "/consent", { body }),
  },
  takedown: {
    create: (body: TakedownCreateRequest) => request<TakedownDto>("POST", "/takedown", { body }),
  },
};
