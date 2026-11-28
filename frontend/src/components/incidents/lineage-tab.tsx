"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LoaderCircle, Workflow } from "lucide-react";
import { CompareView } from "@/components/analysis/compare-view";
import { EmptyState } from "@/components/common/page";
import { EvidenceSheet } from "@/components/evidence/evidence-sheet";
import { LineageList, LineageMap } from "@/components/lineage/lineage-map";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import type { Incident, LineageEdge, LineageNode } from "@/lib/api/types";
import { useEvidence, useLineage, useMedia } from "@/lib/queries";

export function LineageTab({ incident }: { incident: Incident }) {
  const { data: graph, isLoading } = useLineage(incident.id);
  const { data: evidence } = useEvidence({ incidentId: incident.id });
  const { data: media } = useMedia();
  const [openEvidence, setOpenEvidence] = useState<string>();
  const [edge, setEdge] = useState<LineageEdge>();

  const hashes = useMemo(() => {
    const out: Record<string, string | undefined> = {};
    evidence?.forEach((e) => (out[e.id] = e.fingerprint?.pHash));
    media?.forEach((m) => (out[m.id] = m.fingerprint.pHash));
    return out;
  }, [evidence, media]);

  const nodeById = (id?: string) => graph?.nodes.find((n) => n.id === id);
  const src = nodeById(edge?.source);
  const dst = nodeById(edge?.target);
  const toRef = (n: LineageNode) => ({ refType: n.refType, refId: n.refId });

  const comparison = useQuery({
    queryKey: ["compare", src && `${src.refType}:${src.refId}`, dst?.refId],
    queryFn: () => api.evidence.compare(toRef(src!), toRef(dst!)),
    enabled: !!src && !!dst,
    staleTime: Infinity,
  });

  if (isLoading || !graph) return <Skeleton className="h-[30rem] rounded-xl" />;
  if (graph.nodes.length < 2) {
    return (
      <EmptyState
        icon={<Workflow />}
        title="Not enough images for a lineage map"
        description="Add your original and at least one suspected image. The map links them by visual similarity."
      />
    );
  }

  const fp = (n?: LineageNode) => (n?.refType === "media" ? media?.find((m) => m.id === n.refId)?.fingerprint : evidence?.find((e) => e.id === n?.refId)?.fingerprint);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
        <span>Click an image to open it, or a connection to compare the two.</span>
        <span className="flex items-center gap-1.5">
          <span className="h-px w-5 bg-foreground/60" /> Same picture / copy
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-5 bg-foreground/80" /> Modified variant
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-5 border-t border-dashed border-foreground/60" /> Possibly related
        </span>
      </div>

      <LineageMap
        graph={graph}
        hashes={hashes}
        onNodeSelect={(n) => n.refType === "evidence" && setOpenEvidence(n.refId)}
        onEdgeSelect={setEdge}
      />

      <div>
        <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Possible relationships</p>
        <LineageList graph={graph} />
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Relationships are inferred from perceptual similarity and timing. They show how images <em>may</em> be connected — not who made them.
        </p>
      </div>

      <EvidenceSheet item={evidence?.find((e) => e.id === openEvidence)} open={!!openEvidence} onOpenChange={(o) => !o && setOpenEvidence(undefined)} />

      <Dialog open={!!edge} onOpenChange={(o) => !o && setEdge(undefined)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {src?.label} → {dst?.label}
            </DialogTitle>
            <DialogDescription>How these two images compare.</DialogDescription>
          </DialogHeader>
          {comparison.isLoading || !src || !dst ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" /> Comparing…
            </div>
          ) : (
            <CompareView
              a={{ blobKey: src.blobKey, label: src.label, fingerprint: fp(src), sensitive: src.sensitive }}
              b={{ blobKey: dst.blobKey, label: dst.label, fingerprint: fp(dst), sensitive: dst.sensitive }}
              comparison={comparison.data}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
