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

/*
 * Dates are formatted by hand (en-IN style, e.g. "26 Nov 2026, 5:33 pm") so the
 * output is identical on Android and iOS, whatever Intl support the engine has.
 */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function valid(iso?: string | Date) {
  if (!iso) return undefined;
  const d = iso instanceof Date ? iso : new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function formatDate(iso?: string | Date) {
  const d = valid(iso);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : "—";
}

export function formatDateLong(iso?: string | Date) {
  const d = valid(iso);
  return d ? `${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}` : "—";
}

export function formatDayMonth(iso?: string | Date) {
  const d = valid(iso);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : "—";
}

export function formatTime(iso?: string | Date) {
  const d = valid(iso);
  if (!d) return "—";
  const h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

export function formatDateTime(iso?: string | Date) {
  const d = valid(iso);
  return d ? `${formatDate(d)}, ${formatTime(d)}` : "—";
}

/** "YYYY-MM-DD" in local time (for date pickers) */
export function toDateInput(iso?: string | Date) {
  const d = valid(iso);
  if (!d) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function formatRelative(iso?: string) {
  const d = valid(iso);
  if (!d) return "—";
  const diff = d.getTime() - Date.now();
  const abs = Math.abs(diff);
  const units: [string, number][] = [
    ["year", 31_536_000_000],
    ["month", 2_592_000_000],
    ["week", 604_800_000],
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
  ];
  for (const [unit, ms] of units) {
    if (abs >= ms) {
      const n = Math.round(abs / ms);
      if (unit === "day" && n === 1) return diff < 0 ? "yesterday" : "tomorrow";
      if (n === 1 && unit !== "hour" && unit !== "minute") return diff < 0 ? `last ${unit}` : `next ${unit}`;
      const label = `${n} ${unit}${n === 1 ? "" : "s"}`;
      return diff < 0 ? `${label} ago` : `in ${label}`;
    }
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
  server: "Server check",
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
