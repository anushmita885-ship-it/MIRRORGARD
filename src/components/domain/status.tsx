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
import type { Tone } from "@/theme";
import { Pill } from "@/components/ui/surface";

export const CASE_TONE: Record<IncidentStatus, Tone> = { open: "accent", monitoring: "info", resolved: "success" };

export const TAKEDOWN_TONE: Record<TakedownStatus, Tone> = {
  draft: "neutral",
  submitted: "info",
  pending: "warning",
  removed: "success",
  rejected: "danger",
  escalated: "accent",
};

export const RELATIONSHIP_TONE: Record<Relationship, Tone> = {
  exact_copy: "danger",
  near_duplicate: "danger",
  modified_variant: "warning",
  possible_relation: "info",
  unrelated: "neutral",
};

export const STRENGTH_TONE: Record<IndicatorStrength, Tone> = { strong: "danger", moderate: "warning", weak: "info", info: "neutral" };

export const DISCOVERY_TONE: Record<DiscoveryStatus, Tone> = { needs_review: "warning", confirmed: "danger", dismissed: "neutral" };

export function CaseStatusPill({ status, size }: { status: IncidentStatus; size?: "sm" | "md" }) {
  return (
    <Pill tone={CASE_TONE[status]} dot size={size}>
      {INCIDENT_STATUS_LABEL[status]}
    </Pill>
  );
}

export function TakedownStatusPill({ status, size }: { status: TakedownStatus; size?: "sm" | "md" }) {
  return (
    <Pill tone={TAKEDOWN_TONE[status]} dot size={size}>
      {TAKEDOWN_STATUS_LABEL[status]}
    </Pill>
  );
}

export function RelationshipPill({ relationship, size }: { relationship: Relationship; size?: "sm" | "md" }) {
  return (
    <Pill tone={RELATIONSHIP_TONE[relationship]} size={size}>
      {RELATIONSHIP_LABEL[relationship]}
    </Pill>
  );
}

export function StrengthPill({ strength }: { strength: IndicatorStrength }) {
  return (
    <Pill tone={STRENGTH_TONE[strength]} size="sm">
      {STRENGTH_LABEL[strength]}
    </Pill>
  );
}

export function DiscoveryStatusPill({ status }: { status: DiscoveryStatus }) {
  return (
    <Pill tone={DISCOVERY_TONE[status]} size="sm" dot>
      {DISCOVERY_STATUS_LABEL[status]}
    </Pill>
  );
}
