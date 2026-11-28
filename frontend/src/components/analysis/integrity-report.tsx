"use client";

import { ChevronDown, Cpu, Info, MapPin } from "lucide-react";
import { KeyValue } from "@/components/common/page";
import { StrengthPill } from "@/components/common/status";
import { SensitiveMedia } from "@/components/media/sensitive-media";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { IndicatorStrength, IntegrityReport } from "@/lib/api/types";
import { SOURCE_LABEL, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const ORDER: Record<IndicatorStrength, number> = { strong: 0, moderate: 1, weak: 2, info: 3 };

const LEVEL_STYLE = {
  several: "border-status-danger/30 bg-status-danger/5",
  some: "border-status-pending/40 bg-status-pending/5",
  few: "bg-muted/40",
};

export function IntegritySummary({ report, className }: { report: IntegrityReport; className?: string }) {
  return (
    <div className={cn("rounded-xl border p-4", LEVEL_STYLE[report.summary.level], className)}>
      <p className="text-sm font-medium text-balance">{report.summary.headline}</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        These are indicators, not a verdict. Detection tools can be wrong in both directions — read each one and decide what
        it means alongside what you know.
      </p>
    </div>
  );
}

export function IntegrityReportView({ report, sensitive = false }: { report: IntegrityReport; sensitive?: boolean }) {
  const indicators = [...report.indicators].sort((a, b) => ORDER[a.strength] - ORDER[b.strength]);
  return (
    <div className="space-y-5">
      <IntegritySummary report={report} />

      {report.hasLocation && (
        <div className="flex gap-2.5 rounded-lg border border-status-info/30 bg-status-info/5 p-3 text-xs leading-relaxed">
          <MapPin className="mt-0.5 size-4 shrink-0 text-status-info" />
          This file contains location data. Don&apos;t share it with anyone except through an export you control.
        </div>
      )}

      <div>
        <h3 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Indicators</h3>
        <ul className="divide-y rounded-xl border">
          {indicators.map((ind) => (
            <li key={ind.id} className="flex gap-4 p-4">
              <div className="w-24 shrink-0 space-y-1.5">
                <StrengthPill strength={ind.strength} />
                <p className="flex items-center gap-1 pl-1 text-[11px] text-muted-foreground">
                  {ind.source === "model" && <Cpu className="size-3" />}
                  {SOURCE_LABEL[ind.source]}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium">{ind.title}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{ind.detail}</p>
              </div>
            </li>
          ))}
        </ul>
        {!report.modelAnalysis && (
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            These indicators were computed on your device. Model-based signals are added when the analysis service is connected.
          </p>
        )}
      </div>

      {report.elaBlobKey && (
        <div>
          <h3 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Error level map</h3>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,14rem)_1fr]">
            <SensitiveMedia blobKey={report.elaBlobKey} alt="Error level analysis map" sensitive={sensitive} className="aspect-[4/5] rounded-lg bg-black" fit="contain" />
            <div className="space-y-2 text-[13px] leading-relaxed text-muted-foreground">
              <p>
                The image was re-saved and compared with itself. Parts edited or pasted in at a different time can re-compress
                differently and appear <span className="text-foreground">brighter than similar areas around them</span>.
              </p>
              <p>Edges, text and fine textures are always brighter — that alone isn&apos;t a sign of editing. Look for uneven patches on otherwise smooth areas like skin or background.</p>
            </div>
          </div>
        </div>
      )}

      <Collapsible>
        <CollapsibleTrigger className="group flex w-full items-center justify-between rounded-lg border px-4 py-2.5 text-sm hover:bg-muted/40">
          File details
          <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-3">
          <KeyValue items={report.metadata.map((m) => ({ label: m.label, value: m.value }))} className="rounded-lg border px-4 py-3" />
        </CollapsibleContent>
      </Collapsible>

      <p className="text-[11px] text-muted-foreground">Analysed {formatDateTime(report.analysedAt)}</p>
    </div>
  );
}
