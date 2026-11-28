import Link from "next/link";
import {
  CircleDot,
  FileImage,
  FileText,
  FolderOpen,
  MessageSquareText,
  Radar,
  Repeat2,
  ScanSearch,
  ScrollText,
  Send,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import type { TimelineEvent, TimelineEventType } from "@/lib/api/types";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

const ICON: Record<TimelineEventType, LucideIcon> = {
  created: FolderOpen,
  evidence: FileImage,
  analysis: ScanSearch,
  consent: ScrollText,
  takedown: Send,
  status: CircleDot,
  recurrence: Repeat2,
  discovery: Radar,
  protection: ShieldCheck,
  report: FileText,
  note: MessageSquareText,
};

export function Timeline({
  events,
  compact = false,
  linkIncidents = false,
  incidentTitles,
}: {
  events: TimelineEvent[];
  compact?: boolean;
  linkIncidents?: boolean;
  incidentTitles?: Record<string, string>;
}) {
  return (
    <ol className="relative">
      {events.map((e, i) => {
        const Icon = ICON[e.type];
        const last = i === events.length - 1;
        const body = (
          <>
            <p className={cn("leading-snug", compact ? "text-[13px]" : "text-sm")}>{e.title}</p>
            {e.detail && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{e.detail}</p>}
            <p className="mt-1 text-[11px] text-muted-foreground tabular" title={formatDateTime(e.at)}>
              {compact ? formatRelative(e.at) : formatDateTime(e.at)}
              {linkIncidents && e.incidentId && incidentTitles?.[e.incidentId] && (
                <span> · {incidentTitles[e.incidentId]}</span>
              )}
            </p>
          </>
        );
        return (
          <li key={e.id} className="relative flex gap-3 pb-5 last:pb-0">
            {!last && <span className="absolute top-7 bottom-0 left-[13px] w-px bg-border" aria-hidden />}
            <span className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border bg-background">
              <Icon className="size-3.5 text-muted-foreground" />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              {linkIncidents && e.incidentId ? (
                <Link href={`/incidents/${e.incidentId}`} className="block rounded-sm hover:opacity-80">
                  {body}
                </Link>
              ) : (
                body
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
