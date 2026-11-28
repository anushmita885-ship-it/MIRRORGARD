"use client";

import { useState } from "react";
import { FileImage, Plus } from "lucide-react";
import { EmptyState } from "@/components/common/page";
import { AddEvidenceDialog } from "@/components/evidence/add-evidence-dialog";
import { EvidenceCard } from "@/components/evidence/evidence-card";
import { EvidenceSheet } from "@/components/evidence/evidence-sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { EvidenceKind, Incident } from "@/lib/api/types";
import { EVIDENCE_KIND_LABEL } from "@/lib/format";
import { useEvidence } from "@/lib/queries";

export function EvidenceTab({ incident }: { incident: Incident }) {
  const { data: evidence, isLoading } = useEvidence({ incidentId: incident.id });
  const [kind, setKind] = useState<"all" | EvidenceKind>("all");
  const [openId, setOpenId] = useState<string>();

  const kinds = Array.from(new Set((evidence ?? []).map((e) => e.kind)));
  const list = (evidence ?? []).filter((e) => kind === "all" || e.kind === kind);
  const open = evidence?.find((e) => e.id === openId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup type="single" value={kind} onValueChange={(v) => v && setKind(v as typeof kind)} variant="outline" size="sm" className="flex-wrap">
          <ToggleGroupItem value="all" className="px-3">
            All <span className="ml-1 text-muted-foreground tabular">{evidence?.length ?? 0}</span>
          </ToggleGroupItem>
          {kinds.map((k) => (
            <ToggleGroupItem key={k} value={k} className="px-3">
              {EVIDENCE_KIND_LABEL[k]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <AddEvidenceDialog incident={incident} />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/5] rounded-xl" />
          ))}
        </div>
      ) : list.length ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {list.map((e) => (
            <EvidenceCard key={e.id} item={e} onOpen={() => setOpenId(e.id)} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FileImage />}
          title="No evidence yet"
          description="Add the suspected image, your original, screenshots and links. Each file is fingerprinted when it's added."
          action={
            <AddEvidenceDialog
              incident={incident}
              trigger={
                <Button size="sm">
                  <Plus /> Add evidence
                </Button>
              }
            />
          }
        />
      )}

      <EvidenceSheet item={open} open={!!open} onOpenChange={(o) => !o && setOpenId(undefined)} />
    </div>
  );
}
