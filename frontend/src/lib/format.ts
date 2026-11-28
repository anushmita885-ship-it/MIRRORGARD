import type {
  AbuseType,
  Audience,
  ConsentEntryType,
  DiscoveryStatus,
  EvidenceKind,
  IncidentStatus,
  IndicatorSource,
  IndicatorStrength,
  Relationship,
  TakedownStatus,
  TimelineEventType,
} from "@/lib/api/types";

const LOCALE = "en-IN";

export function formatDate(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric" });
}

export function formatDateTime(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(LOCALE, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export function formatTime(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString(LOCALE, { hour: "numeric", minute: "2-digit" });
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function formatRelative(iso?: string) {
  if (!iso) return "—";
  const diff = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(diff);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000_000],
    ["month", 2_592_000_000],
    ["week", 604_800_000],
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
  ];
  for (const [unit, ms] of units) {
    if (abs >= ms) return rtf.format(Math.round(diff / ms), unit);
  }
  return "just now";
}

export const percent = (n: number) => `${Math.round(n * 100)}%`;

export const ABUSE_TYPE_LABEL: Record<AbuseType, string> = {
  deepfake: "AI-generated / deepfake",
  manipulated: "Edited or morphed image",
  nonconsensual_sharing: "Shared without consent",
  sextortion: "Blackmail / sextortion",
  impersonation: "Fake profile / impersonation",
  harassment: "Harassment or threats",
  other: "Something else",
};

export const INCIDENT_STATUS_LABEL: Record<IncidentStatus, string> = {
  open: "Open",
  monitoring: "Monitoring",
  resolved: "Resolved",
};

export const EVIDENCE_KIND_LABEL: Record<EvidenceKind, string> = {
  original: "Original",
  suspected: "Suspected",
  screenshot: "Screenshot",
  message: "Message",
  video: "Video",
  url: "Link",
  document: "Document",
};

export const RELATIONSHIP_LABEL: Record<Relationship, string> = {
  exact_copy: "Exact copy",
  near_duplicate: "Same picture",
  modified_variant: "Modified variant",
  possible_relation: "Possibly related",
  unrelated: "No match",
};

export const RELATIONSHIP_HINT: Record<Relationship, string> = {
  exact_copy: "Byte-for-byte identical file (SHA-256 match).",
  near_duplicate: "Same image, resized, cropped slightly or recompressed.",
  modified_variant: "Shares structure with the source but parts have changed.",
  possible_relation: "Some shared structure — needs human review.",
  unrelated: "No measurable visual relationship.",
};

export const TAKEDOWN_STATUS_LABEL: Record<TakedownStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  pending: "Pending",
  removed: "Removed",
  rejected: "Rejected",
  escalated: "Escalated",
};

export const DISCOVERY_STATUS_LABEL: Record<DiscoveryStatus, string> = {
  needs_review: "Needs review",
  confirmed: "Confirmed misuse",
  dismissed: "Not misuse",
};

export const AUDIENCE_LABEL: Record<Audience, string> = {
  private: "Private",
  friends: "Friends",
  public: "Public",
  professional: "Professional",
};

export const CONSENT_TYPE_LABEL: Record<ConsentEntryType, string> = {
  declaration: "Declared",
  update: "Updated",
  misuse_reported: "Misuse reported",
  withdrawn: "Consent withdrawn",
};

export const STRENGTH_LABEL: Record<IndicatorStrength, string> = {
  info: "Context",
  weak: "Weak",
  moderate: "Moderate",
  strong: "Strong",
};

export const SOURCE_LABEL: Record<IndicatorSource, string> = {
  metadata: "Metadata",
  compression: "Format",
  forensic: "Forensics",
  comparison: "Comparison",
  model: "AI model",
};

export const TIMELINE_LABEL: Record<TimelineEventType, string> = {
  created: "Created",
  evidence: "Evidence",
  analysis: "Analysis",
  consent: "Consent",
  takedown: "Takedown",
  status: "Status",
  recurrence: "Reupload",
  discovery: "Discovery",
  protection: "Protection",
  report: "Report",
  note: "Note",
};

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
