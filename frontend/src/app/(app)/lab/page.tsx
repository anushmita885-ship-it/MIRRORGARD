"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FolderInput, LoaderCircle, RotateCcw, ScanSearch } from "lucide-react";
import { toast } from "sonner";
import { CompareView } from "@/components/analysis/compare-view";
import { IntegrityReportView } from "@/components/analysis/integrity-report";
import { PageHeader, Section } from "@/components/common/page";
import { FingerprintCard } from "@/components/evidence/fingerprint-card";
import { FileDropzone, SelectedFile } from "@/components/media/file-dropzone";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api";
import type { LabResult } from "@/lib/api/contract";
import { useIncidents } from "@/lib/queries";

function useObjectUrl(file: File | null) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : undefined), [file]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return url;
}

export default function LabPage() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data: incidents } = useIncidents();
  const [suspect, setSuspect] = useState<File | null>(null);
  const [original, setOriginal] = useState<File | null>(null);
  const [result, setResult] = useState<LabResult | null>(null);
  const [target, setTarget] = useState<string>();
  const suspectUrl = useObjectUrl(suspect);
  const originalUrl = useObjectUrl(original);

  const analyse = useMutation({
    mutationFn: () => api.lab.analyse(suspect!, original ?? undefined),
    onSuccess: setResult,
    onError: (e: Error) => toast.error("Analysis failed", { description: e.message }),
  });

  const save = useMutation({
    mutationFn: async () => {
      await api.evidence.add({ incidentId: target!, kind: "suspected", label: `Suspected — ${suspect!.name}`, file: suspect!, sensitive: true });
      if (original) await api.evidence.add({ incidentId: target!, kind: "original", label: `Original — ${original.name}`, file: original, sensitive: false });
    },
    onSuccess: async () => {
      await qc.invalidateQueries();
      toast.success("Saved to incident", {
        action: { label: "Open", onClick: () => router.push(`/incidents/${target}?tab=analysis`) },
      });
    },
    onError: (e: Error) => toast.error("Couldn't save", { description: e.message }),
  });

  function reset() {
    setSuspect(null);
    setOriginal(null);
    setResult(null);
  }

  return (
    <>
      <PageHeader
        title="Integrity lab"
        description="Check whether an image may have been edited or generated. Nothing is saved unless you add it to an incident."
        actions={
          result && (
            <Button variant="outline" onClick={reset}>
              <RotateCcw /> New check
            </Button>
          )
        }
      />

      {!result ? (
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="text-[13px] font-medium">Suspected image</p>
              {suspect ? <SelectedFile file={suspect} onRemove={() => setSuspect(null)} /> : <FileDropzone accept="image/*" onFiles={([f]) => setSuspect(f)} title="Add the suspected image" hint="JPG, PNG, WebP, HEIC" />}
            </div>
            <div className="space-y-2">
              <p className="text-[13px] font-medium">
                Your original <span className="font-normal text-muted-foreground">(optional)</span>
              </p>
              {original ? <SelectedFile file={original} onRemove={() => setOriginal(null)} /> : <FileDropzone accept="image/*" onFiles={([f]) => setOriginal(f)} title="Add your original" hint="Enables comparison and a difference map" />}
            </div>
          </div>
          <Button className="w-full" size="lg" disabled={!suspect || analyse.isPending} onClick={() => analyse.mutate()}>
            {analyse.isPending ? <LoaderCircle className="animate-spin" /> : <ScanSearch />}
            {analyse.isPending ? "Analysing on your device…" : "Analyse"}
          </Button>
          <div className="grid gap-4 text-[13px] leading-relaxed text-muted-foreground sm:grid-cols-3">
            <p>
              <span className="font-medium text-foreground">Metadata</span> — camera, software, dates, location and Content Credentials.
            </p>
            <p>
              <span className="font-medium text-foreground">Forensics</span> — an error-level map that can reveal regions with a different editing history.
            </p>
            <p>
              <span className="font-medium text-foreground">Comparison</span> — perceptual hashes and a difference map against your original.
            </p>
          </div>
          <p className="rounded-lg border border-dashed p-3 text-xs leading-relaxed text-muted-foreground">
            No tool can say for certain whether an image is a deepfake. You&apos;ll get explainable indicators and how strong each one is — use them alongside what you know.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <Section title="Findings">
            <IntegrityReportView report={result.report} sensitive />
          </Section>

          <div className="space-y-6">
            {original && result.comparison && suspectUrl && originalUrl && (
              <Section title="Compared with your original">
                <CompareView
                  a={{ url: originalUrl, label: "Original", fingerprint: result.original?.fingerprint, sensitive: false }}
                  b={{ url: suspectUrl, label: "Suspected", fingerprint: result.fingerprint, sensitive: true }}
                  comparison={result.comparison}
                />
              </Section>
            )}
            <Section title="Image DNA">
              <FingerprintCard fingerprint={result.fingerprint} compareTo={result.original?.fingerprint.pHash} />
            </Section>
            <Section title="Keep this as evidence" description="Adds the file(s) to an incident's vault with their fingerprints.">
              {incidents?.length ? (
                <div className="flex gap-2">
                  <Select value={target} onValueChange={setTarget}>
                    <SelectTrigger className="min-w-0 flex-1">
                      <SelectValue placeholder="Choose incident" />
                    </SelectTrigger>
                    <SelectContent>
                      {incidents.map((i) => (
                        <SelectItem key={i.id} value={i.id}>
                          {i.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button disabled={!target || save.isPending} onClick={() => save.mutate()}>
                    {save.isPending ? <LoaderCircle className="animate-spin" /> : <FolderInput />} Save
                  </Button>
                </div>
              ) : (
                <Button asChild variant="outline" size="sm">
                  <Link href="/incidents/new">Create an incident first</Link>
                </Button>
              )}
            </Section>
          </div>
        </div>
      )}
    </>
  );
}
