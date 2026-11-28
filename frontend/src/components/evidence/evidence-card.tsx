"use client";

import { FileText, Film, Link2 } from "lucide-react";
import { SensitiveMedia } from "@/components/media/sensitive-media";
import { Checkbox } from "@/components/ui/checkbox";
import type { EvidenceItem } from "@/lib/api/types";
import { EVIDENCE_KIND_LABEL, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

function hostname(url?: string) {
  try {
    return url ? new URL(url).hostname : "";
  } catch {
    return url ?? "";
  }
}

export function EvidenceThumb({ item, className, compact, interactive = true }: { item: EvidenceItem; className?: string; compact?: boolean; interactive?: boolean }) {
  if (item.blobKey) {
    return (
      <div className={cn("relative", className)}>
        <SensitiveMedia blobKey={item.blobKey} alt={item.label} sensitive={item.sensitive} evidenceId={item.id} className="size-full" compact={compact} interactive={interactive} />
        {item.mimeType?.startsWith("video/") && (
          <span className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-1 rounded bg-background/90 px-1.5 py-0.5 text-[10px] font-medium">
            <Film className="size-3" /> Video
          </span>
        )}
      </div>
    );
  }
  const Icon = item.kind === "url" ? Link2 : FileText;
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 bg-muted/60 p-3 text-center", className)}>
      <Icon className="size-5 text-muted-foreground" />
      {item.url && <span className="max-w-full truncate text-[11px] text-muted-foreground">{hostname(item.url)}</span>}
    </div>
  );
}

export function EvidenceCard({
  item,
  onOpen,
  selected,
  onSelect,
  subtitle,
}: {
  item: EvidenceItem;
  onOpen: () => void;
  selected?: boolean;
  onSelect?: (v: boolean) => void;
  subtitle?: string;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen();
      }}
      className={cn(
        "group relative cursor-pointer overflow-hidden rounded-xl border bg-card text-left transition-shadow outline-none hover:shadow-[0_2px_12px_-4px_rgba(0,0,0,0.12)] focus-visible:ring-3 focus-visible:ring-ring/40",
        selected && "ring-2 ring-foreground",
      )}
    >
      <EvidenceThumb item={item} className="aspect-[4/3] w-full" compact />
      {onSelect && (
        <div
          className={cn("absolute top-2 left-2 rounded bg-background/90 p-1 shadow-sm transition-opacity", selected ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100")}
          onClick={(e) => e.stopPropagation()}
        >
          <Checkbox checked={selected} onCheckedChange={(v) => onSelect(v === true)} aria-label={`Select ${item.label}`} />
        </div>
      )}
      <div className="space-y-1 border-t p-3">
        <p className="truncate text-[13px] font-medium">{item.label}</p>
        <p className="truncate text-xs text-muted-foreground">
          {EVIDENCE_KIND_LABEL[item.kind]}
          {item.sourcePlatform ? ` · ${item.sourcePlatform}` : ""} · {formatDate(item.capturedAt ?? item.addedAt)}
        </p>
        {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
        {item.integrity && (
          <p className="flex items-center gap-1.5 pt-0.5 text-[11px] text-muted-foreground">
            <span
              className={cn(
                "size-1.5 rounded-full",
                item.integrity.summary.level === "several" ? "bg-status-danger" : item.integrity.summary.level === "some" ? "bg-status-pending" : "bg-muted-foreground/50",
              )}
            />
            {item.integrity.summary.level === "several" ? "Several indicators" : item.integrity.summary.level === "some" ? "Some indicators" : "Few indicators"}
          </p>
        )}
      </div>
    </div>
  );
}
