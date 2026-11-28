"use client";

import { useMemo, useState } from "react";
import { Download, FolderLock, Lock, Search } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/common/page";
import { EvidenceCard } from "@/components/evidence/evidence-card";
import { EvidenceSheet } from "@/components/evidence/evidence-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import type { EvidenceKind } from "@/lib/api/types";
import { EVIDENCE_KIND_LABEL, downloadBlob } from "@/lib/format";
import { useApiMutation, useEvidence, useIncidents } from "@/lib/queries";

export default function VaultPage() {
  const { data: evidence, isLoading } = useEvidence();
  const { data: incidents } = useIncidents();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"all" | EvidenceKind>("all");
  const [incident, setIncident] = useState("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string>();

  const titles = useMemo(() => Object.fromEntries((incidents ?? []).map((i) => [i.id, i.title])), [incidents]);
  const list = (evidence ?? []).filter(
    (e) =>
      (kind === "all" || e.kind === kind) &&
      (incident === "all" || e.incidentId === incident) &&
      (!query || `${e.label} ${e.note ?? ""} ${e.url ?? ""} ${e.sourcePlatform ?? ""}`.toLowerCase().includes(query.toLowerCase())),
  );
  const open = evidence?.find((e) => e.id === openId);

  const exportZip = useApiMutation(() => api.evidence.exportPackage(selected), { success: () => `Exported ${selected.length} item${selected.length === 1 ? "" : "s"}` });

  return (
    <>
      <PageHeader
        title="Evidence vault"
        description="Every file you've added, across all incidents. Hashed on arrival, with a record of every view and export."
        actions={
          <Button
            disabled={!selected.length || exportZip.isPending}
            onClick={() =>
              exportZip.mutate(undefined, {
                onSuccess: (blob) => downloadBlob(blob, `mirrorgard-evidence-${new Date().toISOString().slice(0, 10)}.zip`),
              })
            }
          >
            <Download /> Export {selected.length ? `${selected.length} selected` : "selected"}
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border bg-surface px-4 py-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Lock className="size-3.5 text-foreground" />
          {api.mode === "mock" ? "Demo mode — stored in this browser only" : "Encrypted at rest"}
        </span>
        <span>SHA-256 fingerprint on every file</span>
        <span>Audit trail for views, analysis and exports</span>
        <span>Exports include a manifest for verification</span>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search labels, notes, links…" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-8" />
        </div>
        <Select value={kind} onValueChange={(v) => setKind(v as typeof kind)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {(Object.keys(EVIDENCE_KIND_LABEL) as EvidenceKind[]).map((k) => (
              <SelectItem key={k} value={k}>
                {EVIDENCE_KIND_LABEL[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={incident} onValueChange={setIncident}>
          <SelectTrigger className="w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All incidents</SelectItem>
            {incidents?.map((i) => (
              <SelectItem key={i.id} value={i.id}>
                {i.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {list.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelected(selected.length === list.length ? [] : list.map((e) => e.id))}
          >
            {selected.length === list.length ? "Clear selection" : "Select all"}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/5] rounded-xl" />
          ))}
        </div>
      ) : list.length ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {list.map((e) => (
            <EvidenceCard
              key={e.id}
              item={e}
              subtitle={titles[e.incidentId]}
              onOpen={() => setOpenId(e.id)}
              selected={selected.includes(e.id)}
              onSelect={(v) => setSelected(v ? [...selected, e.id] : selected.filter((x) => x !== e.id))}
            />
          ))}
        </div>
      ) : (
        <EmptyState icon={<FolderLock />} title={evidence?.length ? "Nothing matches these filters" : "Your vault is empty"} description="Evidence you add to incidents appears here." />
      )}

      <EvidenceSheet item={open} open={!!open} onOpenChange={(o) => !o && setOpenId(undefined)} incidentTitle={open ? titles[open.incidentId] : undefined} />
    </>
  );
}
