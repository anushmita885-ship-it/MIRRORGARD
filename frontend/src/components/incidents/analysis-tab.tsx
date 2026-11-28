"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LoaderCircle, ScanSearch } from "lucide-react";
import { CompareView } from "@/components/analysis/compare-view";
import { IntegrityReportView } from "@/components/analysis/integrity-report";
import { EmptyState, Section } from "@/components/common/page";
import { EvidenceThumb } from "@/components/evidence/evidence-card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import type { ItemRef } from "@/lib/api/contract";
import type { Incident } from "@/lib/api/types";
import { EVIDENCE_KIND_LABEL } from "@/lib/format";
import { useApiMutation, useEvidence, useMedia } from "@/lib/queries";
import { cn } from "@/lib/utils";

const refKey = (r?: ItemRef) => (r ? `${r.refType}:${r.refId}` : "");
const parseRef = (k: string): ItemRef | undefined => {
  const [refType, refId] = k.split(":");
  return refId ? { refType: refType as ItemRef["refType"], refId } : undefined;
};

export function AnalysisTab({ incident, initialItem }: { incident: Incident; initialItem?: string }) {
  const { data: evidence, isLoading } = useEvidence({ incidentId: incident.id });
  const { data: media } = useMedia();

  const images = useMemo(
    () =>
      (evidence ?? [])
        .filter((e) => e.fingerprint?.pHash && e.blobKey && !e.mimeType?.startsWith("video/"))
        .sort((a, b) => (a.kind === "suspected" ? -1 : 0) - (b.kind === "suspected" ? -1 : 0)),
    [evidence],
  );
  const originals = useMemo(() => images.filter((e) => e.kind === "original"), [images]);
  const linkedMedia = useMemo(() => (media ?? []).filter((m) => incident.linkedMediaIds.includes(m.id)), [media, incident.linkedMediaIds]);

  const [chosenId, setSelectedId] = useState<string | undefined>(initialItem);
  const [chosenRef, setReference] = useState<string>("");

  // Fall back to sensible defaults until the user picks: first suspected image, first original.
  const selectedId =
    chosenId && images.some((e) => e.id === chosenId)
      ? chosenId
      : (images.find((e) => e.kind === "suspected" && e.integrity) ?? images.find((e) => e.kind === "suspected") ?? images[0])?.id;
  const reference =
    chosenRef ||
    (originals[0]
      ? refKey({ refType: "evidence", refId: originals[0].id })
      : linkedMedia[0]
        ? refKey({ refType: "media", refId: linkedMedia[0].id })
        : "");

  const selected = images.find((e) => e.id === selectedId);
  const ref = parseRef(reference);
  const refIsSelf = ref?.refType === "evidence" && ref.refId === selectedId;

  const comparison = useQuery({
    queryKey: ["compare", reference, selectedId],
    queryFn: () => api.evidence.compare(ref!, { refType: "evidence", refId: selectedId! }),
    enabled: !!ref && !!selectedId && !refIsSelf,
    staleTime: Infinity,
  });

  const analyse = useApiMutation(() => api.evidence.analyse(selectedId!, refIsSelf ? undefined : ref), { success: "Analysis updated" });

  if (isLoading) return <Skeleton className="h-96 rounded-xl" />;
  if (!images.length) {
    return (
      <EmptyState
        icon={<ScanSearch />}
        title="Nothing to analyse yet"
        description="Add a suspected image in the Evidence tab — it's analysed automatically, and compared with your original if you add one."
      />
    );
  }

  const refSide = ref?.refType === "evidence" ? images.find((e) => e.id === ref.refId) : undefined;
  const refMedia = ref?.refType === "media" ? linkedMedia.find((m) => m.id === ref.refId) : undefined;

  return (
    <div className="grid gap-6 lg:grid-cols-[15rem_1fr]">
      <div className="space-y-2">
        <p className="px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">Images</p>
        <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {images.map((e) => (
            <button
              key={e.id}
              onClick={() => setSelectedId(e.id)}
              className={cn(
                "flex w-56 shrink-0 items-center gap-3 rounded-lg border p-2 text-left transition-colors lg:w-full",
                e.id === selectedId ? "border-foreground bg-muted/50" : "hover:bg-muted/40",
              )}
            >
              <EvidenceThumb item={e} className="size-12 shrink-0 overflow-hidden rounded-md" compact interactive={false} />
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium">{e.label}</span>
                <span className="block text-xs text-muted-foreground">{EVIDENCE_KIND_LABEL[e.kind]}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {selected && (
        <div className="min-w-0 space-y-6">
          <Section
            title={selected.label}
            description="Integrity analysis"
            actions={
              <Button size="sm" variant={selected.integrity ? "outline" : "default"} onClick={() => analyse.mutate(undefined)} disabled={analyse.isPending}>
                {analyse.isPending ? <LoaderCircle className="animate-spin" /> : <ScanSearch />}
                {selected.integrity ? "Re-run" : "Analyse"}
              </Button>
            }
          >
            {selected.integrity ? (
              <IntegrityReportView report={selected.integrity} sensitive={selected.sensitive} />
            ) : (
              <p className="text-sm text-muted-foreground">Not analysed yet. Analysis runs on metadata, compression and — if you choose a reference — comparison with your original.</p>
            )}
          </Section>

          <Section
            title="Compare with a reference"
            description="Usually your original photo."
            actions={
              <Select value={reference} onValueChange={setReference}>
                <SelectTrigger size="sm" className="w-48">
                  <SelectValue placeholder="Choose reference" />
                </SelectTrigger>
                <SelectContent>
                  {!!linkedMedia.length && (
                    <SelectGroup>
                      <SelectLabel>Registered media</SelectLabel>
                      {linkedMedia.map((m) => (
                        <SelectItem key={m.id} value={refKey({ refType: "media", refId: m.id })}>
                          {m.title}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  )}
                  <SelectGroup>
                    <SelectLabel>Evidence</SelectLabel>
                    {images
                      .filter((e) => e.id !== selectedId)
                      .map((e) => (
                        <SelectItem key={e.id} value={refKey({ refType: "evidence", refId: e.id })}>
                          {e.label}
                        </SelectItem>
                      ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            }
          >
            {!ref || refIsSelf ? (
              <p className="text-sm text-muted-foreground">Choose a reference image to compare against.</p>
            ) : comparison.isLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin" /> Comparing…
              </div>
            ) : comparison.isError ? (
              <p className="text-sm text-destructive">{(comparison.error as Error).message}</p>
            ) : (
              <CompareView
                a={{
                  blobKey: refSide?.blobKey ?? refMedia?.blobKey,
                  label: refSide?.label ?? refMedia?.title ?? "Reference",
                  fingerprint: refSide?.fingerprint ?? refMedia?.fingerprint,
                  sensitive: refSide?.sensitive ?? false,
                }}
                b={{ blobKey: selected.blobKey, label: selected.label, fingerprint: selected.fingerprint, sensitive: selected.sensitive }}
                comparison={comparison.data}
              />
            )}
          </Section>
        </div>
      )}
    </div>
  );
}
