import type {
  DiscoveryStatus,
  IncidentStatus,
  IndicatorStrength,
  Relationship,
  TakedownStatus,
} from "@/lib/api/types";
import {
  DISCOVERY_STATUS_LABEL,
  INCIDENT_STATUS_LABEL,
  RELATIONSHIP_LABEL,
  STRENGTH_LABEL,
  TAKEDOWN_STATUS_LABEL,
} from "@/lib/format";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "pending" | "success" | "danger" | "info" | "strong";

const DOT: Record<Tone, string> = {
  neutral: "bg-muted-foreground/50",
  pending: "bg-status-pending",
  success: "bg-status-success",
  danger: "bg-status-danger",
  info: "bg-status-info",
  strong: "bg-foreground",
};

export function StatusPill({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border bg-background px-2.5 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", DOT[tone])} aria-hidden />
      {children}
    </span>
  );
}

const TAKEDOWN_TONE: Record<TakedownStatus, Tone> = {
  draft: "neutral",
  submitted: "info",
  pending: "pending",
  removed: "success",
  rejected: "danger",
  escalated: "pending",
};

export function TakedownStatusPill({ status }: { status: TakedownStatus }) {
  return <StatusPill tone={TAKEDOWN_TONE[status]}>{TAKEDOWN_STATUS_LABEL[status]}</StatusPill>;
}

const INCIDENT_TONE: Record<IncidentStatus, Tone> = { open: "strong", monitoring: "pending", resolved: "success" };

export function IncidentStatusPill({ status }: { status: IncidentStatus }) {
  return <StatusPill tone={INCIDENT_TONE[status]}>{INCIDENT_STATUS_LABEL[status]}</StatusPill>;
}

const DISCOVERY_TONE: Record<DiscoveryStatus, Tone> = { needs_review: "pending", confirmed: "danger", dismissed: "neutral" };

export function DiscoveryStatusPill({ status }: { status: DiscoveryStatus }) {
  return <StatusPill tone={DISCOVERY_TONE[status]}>{DISCOVERY_STATUS_LABEL[status]}</StatusPill>;
}

const RELATION_TONE: Record<Relationship, Tone> = {
  exact_copy: "strong",
  near_duplicate: "strong",
  modified_variant: "danger",
  possible_relation: "pending",
  unrelated: "neutral",
};

export function RelationshipPill({ relationship }: { relationship: Relationship }) {
  return <StatusPill tone={RELATION_TONE[relationship]}>{RELATIONSHIP_LABEL[relationship]}</StatusPill>;
}

const STRENGTH_TONE: Record<IndicatorStrength, Tone> = { info: "neutral", weak: "info", moderate: "pending", strong: "danger" };

export function StrengthPill({ strength }: { strength: IndicatorStrength }) {
  return <StatusPill tone={STRENGTH_TONE[strength]}>{STRENGTH_LABEL[strength]}</StatusPill>;
}

/** Horizontal similarity bar, 0..1 */
export function SimilarityBar({ value, className, showLabel = true }: { value: number; className?: string; showLabel?: boolean }) {
  const pct = Math.round(value * 100);
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="h-1.5 w-full min-w-12 overflow-hidden rounded-full bg-muted" role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Visual similarity">
        <div className="h-full rounded-full bg-foreground transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
      {showLabel && <span className="w-9 shrink-0 text-right text-xs font-medium tabular">{pct}%</span>}
    </div>
  );
}
