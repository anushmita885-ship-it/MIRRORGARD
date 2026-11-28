import type {
  AssistantMessage,
  AuditEvent,
  ComparisonResult,
  ConsentDeclaration,
  ConsentEntry,
  DashboardSummary,
  DiscoveryResult,
  DiscoveryScan,
  DiscoveryStatus,
  EvidenceItem,
  EvidenceKind,
  ExportedFile,
  Fingerprint,
  ID,
  Incident,
  IncidentPatch,
  IncidentReport,
  IntegrityReport,
  LineageGraph,
  LocalFile,
  NewConsentEntry,
  NewEvidence,
  NewIncident,
  NewTakedown,
  PlatformGuide,
  ProtectedMedia,
  ProtectionCase,
  ProtectionPartner,
  RecurrenceCheck,
  RegisterMediaInput,
  Session,
  SupportResource,
  TakedownRequest,
  TakedownUpdate,
  TimelineEvent,
  TrackedIdentifier,
  User,
} from "./types";

export interface LabResult {
  fingerprint: Fingerprint;
  report: IntegrityReport;
  original?: { fingerprint: Fingerprint };
  comparison?: ComparisonResult;
}

export interface ItemRef {
  refType: "evidence" | "media";
  refId: ID;
}

export type RecurrenceResolution = { type: "link"; incidentId: ID } | { type: "dismiss" };

/**
 * Everything the UI needs from a backend. Two implementations exist:
 *  - `mock`  — runs fully on the device (SQLite key-value store + app files) for demos
 *  - `http`  — talks to the FastAPI service (see API_CONTRACT.md)
 */
export interface MirrorgardApi {
  mode: "mock" | "http";

  auth: {
    /** Synchronous read of the persisted session (null when signed out) */
    getSession(): Session | null;
    signIn(email: string, password: string): Promise<Session>;
    signUp(input: { name: string; email: string; password: string; sampleData: boolean }): Promise<Session>;
    requestPasswordReset(email: string): Promise<void>;
    signOut(): Promise<void>;
    updateProfile(patch: { name?: string; email?: string }): Promise<User>;
  };

  dashboard: {
    summary(): Promise<DashboardSummary>;
  };

  incidents: {
    list(): Promise<Incident[]>;
    get(id: ID): Promise<Incident>;
    create(input: NewIncident): Promise<Incident>;
    update(id: ID, patch: IncidentPatch): Promise<Incident>;
    remove(id: ID): Promise<void>;
    timeline(id: ID): Promise<TimelineEvent[]>;
    addNote(id: ID, text: string): Promise<TimelineEvent>;
    lineage(id: ID): Promise<LineageGraph>;
    report(id: ID): Promise<IncidentReport>;
    /** Records in the timeline + audit trail that a report was exported */
    markReportExported(id: ID, evidenceIds: ID[]): Promise<void>;
  };

  evidence: {
    list(filter?: { incidentId?: ID; kind?: EvidenceKind }): Promise<EvidenceItem[]>;
    get(id: ID): Promise<EvidenceItem>;
    add(input: NewEvidence): Promise<EvidenceItem>;
    update(id: ID, patch: { label?: string; note?: string; sensitive?: boolean }): Promise<EvidenceItem>;
    remove(id: ID): Promise<void>;
    /** Runs integrity analysis, optionally against another evidence item / media as the original */
    analyse(id: ID, original?: ItemRef): Promise<IntegrityReport>;
    /** a = reference (usually the original), b = the item being compared */
    compare(a: ItemRef, b: ItemRef): Promise<ComparisonResult>;
    audit(filter?: { evidenceId?: ID; incidentId?: ID }): Promise<AuditEvent[]>;
    logView(id: ID): Promise<void>;
    /** Zip of the selected originals + manifest.json with hashes and audit trail */
    exportPackage(ids: ID[]): Promise<ExportedFile>;
  };

  media: {
    list(): Promise<ProtectedMedia[]>;
    get(id: ID): Promise<ProtectedMedia>;
    register(input: RegisterMediaInput): Promise<ProtectedMedia>;
    update(id: ID, patch: { title?: string; consent?: ConsentDeclaration }): Promise<ProtectedMedia>;
    remove(id: ID): Promise<void>;
  };

  consent: {
    list(filter?: { mediaId?: ID; incidentId?: ID }): Promise<ConsentEntry[]>;
    append(entry: NewConsentEntry): Promise<ConsentEntry>;
    /** Re-computes the hash chain to confirm no entry was altered */
    verify(): Promise<{ valid: boolean; checked: number; brokenAt?: ID }>;
  };

  lab: {
    /** One-off analysis — nothing is stored unless the user saves it to an incident */
    analyse(file: LocalFile, original?: LocalFile): Promise<LabResult>;
  };

  takedowns: {
    list(filter?: { incidentId?: ID }): Promise<TakedownRequest[]>;
    create(input: NewTakedown): Promise<TakedownRequest>;
    update(id: ID, patch: TakedownUpdate): Promise<TakedownRequest>;
    remove(id: ID): Promise<void>;
    platforms(): Promise<PlatformGuide[]>;
  };

  discovery: {
    scans(): Promise<DiscoveryScan[]>;
    results(filter?: { scanId?: ID; mediaId?: ID; status?: DiscoveryStatus }): Promise<DiscoveryResult[]>;
    /**
     * `serverConsent`: the user agreed, for this scan, to upload the photos to
     * their server for its reverse image search. Without it the scan stays local.
     */
    start(mediaIds: ID[], opts?: { serverConsent?: boolean }): Promise<DiscoveryScan>;
    review(resultId: ID, status: DiscoveryStatus, incidentId?: ID): Promise<DiscoveryResult>;
  };

  recurrence: {
    checks(): Promise<RecurrenceCheck[]>;
    check(file: LocalFile, sourceUrl?: string): Promise<RecurrenceCheck>;
    resolve(checkId: ID, resolution: RecurrenceResolution): Promise<RecurrenceCheck>;
    identifiers(): Promise<TrackedIdentifier[]>;
    addIdentifier(input: { type: "url" | "account"; value: string; platform?: string; incidentId: ID }): Promise<TrackedIdentifier>;
  };

  protection: {
    partners(): Promise<ProtectionPartner[]>;
    cases(): Promise<ProtectionCase[]>;
    recordCase(input: Omit<ProtectionCase, "id" | "createdAt">): Promise<ProtectionCase>;
    removeCase(id: ID): Promise<void>;
  };

  resources: {
    list(): Promise<SupportResource[]>;
  };

  assistant: {
    history(): Promise<AssistantMessage[]>;
    /** Returns the stored user message followed by the assistant reply */
    send(text: string): Promise<AssistantMessage[]>;
    clear(): Promise<void>;
  };

  files: {
    /** Resolves a stored blob key to a displayable URL */
    url(blobKey: string): Promise<string>;
  };

  account: {
    exportAll(): Promise<ExportedFile>;
    deleteAll(): Promise<void>;
    /** Mock mode only — restores the sample workspace */
    resetDemo?(): Promise<void>;
  };
}
