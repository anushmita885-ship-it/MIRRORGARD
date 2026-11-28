import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { IncidentStatusPill } from "@/components/common/status";
import type { Incident } from "@/lib/api/types";
import { ABUSE_TYPE_LABEL, formatRelative } from "@/lib/format";

export function IncidentRow({ incident }: { incident: Incident }) {
  const { stats } = incident;
  return (
    <Link
      href={`/incidents/${incident.id}`}
      className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/40"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-medium">{incident.title}</p>
        </div>
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {incident.abuseTypes.map((t) => ABUSE_TYPE_LABEL[t]).join(" · ")}
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular">
          <span>{stats.evidence} evidence</span>
          <span>
            {stats.removedTakedowns}/{stats.takedowns} removed
          </span>
          {stats.pendingTakedowns > 0 && <span className="text-foreground">{stats.pendingTakedowns} awaiting response</span>}
          <span>Updated {formatRelative(incident.updatedAt)}</span>
        </div>
      </div>
      <IncidentStatusPill status={incident.status} />
      <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
