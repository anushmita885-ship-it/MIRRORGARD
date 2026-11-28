"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Info, LoaderCircle, Radar, X } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/common/page";
import { DiscoveryStatusPill, RelationshipPill, SimilarityBar } from "@/components/common/status";
import { DnaGlyph } from "@/components/media/dna-glyph";
import { SensitiveMedia } from "@/components/media/sensitive-media";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import type { DiscoveryResult, DiscoveryStatus, ProtectedMedia } from "@/lib/api/types";
import { formatDate, formatDateTime, formatRelative } from "@/lib/format";
import { useApiMutation, useDiscoveryResults, useIncidents, useMedia, useScans } from "@/lib/queries";
import { cn } from "@/lib/utils";

function RunScanDialog({ media }: { media: ProtectedMedia[] }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const start = useApiMutation(() => api.discovery.start(picked), { success: "Scan started" });
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setPicked(media.map((m) => m.id));
      }}
    >
      <DialogTrigger asChild>
        <Button disabled={!media.length}>
          <Radar /> Run scan
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Scan for copies</DialogTitle>
          <DialogDescription>Only fingerprints are used to search. Your images are never posted anywhere.</DialogDescription>
        </DialogHeader>
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {media.map((m) => {
            const on = picked.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setPicked(on ? picked.filter((x) => x !== m.id) : [...picked, m.id])}
                aria-pressed={on}
                className={cn("flex w-full items-center gap-3 rounded-lg border p-2.5 text-left", on ? "border-foreground bg-muted/50" : "hover:bg-muted/40")}
              >
                <DnaGlyph hash={m.fingerprint.pHash} className="size-8 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px]">{m.title}</span>
                  <span className="block text-[11px] text-muted-foreground">
                    {m.discovery.lastScanAt ? `Last scanned ${formatRelative(m.discovery.lastScanAt)}` : "Never scanned"}
                  </span>
                </span>
                {on && <Check className="size-4" />}
              </button>
            );
          })}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button disabled={!picked.length || start.isPending} onClick={() => start.mutate(undefined, { onSuccess: () => setOpen(false) })}>
            Scan {picked.length} item{picked.length === 1 ? "" : "s"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmMisuseDialog({ result }: { result: DiscoveryResult }) {
  const [open, setOpen] = useState(false);
  const { data: incidents } = useIncidents();
  const [incidentId, setIncidentId] = useState<string>();
  const confirm = useApiMutation(() => api.discovery.review(result.id, "confirmed", incidentId), { success: "Added to the incident as evidence" });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">This is misuse</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add to an incident</DialogTitle>
          <DialogDescription>The link is saved as evidence so you can request a takedown.</DialogDescription>
        </DialogHeader>
        {incidents?.length ? (
          <Select value={incidentId} onValueChange={setIncidentId}>
            <SelectTrigger className="w-full">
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
        ) : (
          <p className="text-sm text-muted-foreground">You don&apos;t have an incident yet.</p>
        )}
        <DialogFooter>
          <Button asChild variant="ghost">
            <Link href="/incidents/new">New incident</Link>
          </Button>
          <Button disabled={!incidentId || confirm.isPending} onClick={() => confirm.mutate(undefined, { onSuccess: () => setOpen(false) })}>
            Confirm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ResultRow({ r, media, incidentTitle }: { r: DiscoveryResult; media?: ProtectedMedia; incidentTitle?: string }) {
  const dismiss = useApiMutation(() => api.discovery.review(r.id, "dismissed"), { success: "Marked as not misuse" });
  const reopen = useApiMutation(() => api.discovery.review(r.id, "needs_review"));
  return (
    <li className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div className="size-14 shrink-0 overflow-hidden rounded-lg border">
          {media?.blobKey ? <SensitiveMedia blobKey={media.blobKey} alt={media.title} className="size-full" compact /> : <DnaGlyph hash={media?.fingerprint.pHash} className="size-full p-2" />}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{r.pageTitle}</p>
          <a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1 truncate text-xs text-muted-foreground hover:text-foreground" title="Opening the page may show the content">
            {r.domain}
            <ArrowUpRight className="size-3 shrink-0" />
          </a>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            Matches “{media?.title ?? "deleted media"}” · first seen {formatDate(r.firstSeen)}
            {incidentTitle && ` · ${incidentTitle}`}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-4 sm:w-[24rem] sm:justify-end">
        <div className="w-32 space-y-1.5">
          <SimilarityBar value={r.similarity} />
          <RelationshipPill relationship={r.relationship} />
        </div>
        {r.status === "needs_review" ? (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => dismiss.mutate(undefined)} aria-label="Not misuse">
              <X /> Not misuse
            </Button>
            <ConfirmMisuseDialog result={r} />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <DiscoveryStatusPill status={r.status} />
            <Button size="xs" variant="ghost" onClick={() => reopen.mutate(undefined)}>
              Undo
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}

export default function DiscoveryPage() {
  const { data: media } = useMedia();
  const { data: incidents } = useIncidents();
  const { data: scansNow } = useScans();
  const running = scansNow?.some((s) => s.status === "running") ?? false;
  const { data: scans } = useScans(running);
  const { data: results, isLoading } = useDiscoveryResults();
  const [tab, setTab] = useState<DiscoveryStatus>("needs_review");

  const titles = Object.fromEntries((incidents ?? []).map((i) => [i.id, i.title]));
  const count = (s: DiscoveryStatus) => (results ?? []).filter((r) => r.status === s).length;
  const activeScan = (scans ?? scansNow)?.find((s) => s.status === "running");

  return (
    <>
      <PageHeader
        title="Exposure discovery"
        description="Search for possible copies of your registered media on the public web. Every match waits for your review — nothing happens automatically."
        actions={<RunScanDialog media={media ?? []} />}
      />

      <div className="mb-6 flex gap-3 rounded-xl border bg-surface p-4 text-[13px] leading-relaxed">
        <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <p className="text-muted-foreground">
          <span className="font-medium text-foreground">What this can and can&apos;t see.</span> Discovery uses authorised search APIs over publicly indexed pages. It can&apos;t see private accounts, chats or closed groups, and coverage of the web is incomplete
          {api.mode === "mock" ? ". In demo mode, results are simulated with fictional sites." : "."}
        </p>
      </div>

      {activeScan && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border p-4 text-sm">
          <LoaderCircle className="size-4 animate-spin" />
          Scanning {activeScan.mediaIds.length} item{activeScan.mediaIds.length === 1 ? "" : "s"}… started {formatRelative(activeScan.startedAt)}
        </div>
      )}

      <Tabs value={tab} onValueChange={(v) => setTab(v as DiscoveryStatus)}>
        <TabsList variant="line" className="mb-4 border-b">
          <TabsTrigger value="needs_review" className="flex-none px-3">
            Needs review <span className="ml-1 text-xs text-muted-foreground tabular">{count("needs_review")}</span>
          </TabsTrigger>
          <TabsTrigger value="confirmed" className="flex-none px-3">
            Confirmed <span className="ml-1 text-xs text-muted-foreground tabular">{count("confirmed")}</span>
          </TabsTrigger>
          <TabsTrigger value="dismissed" className="flex-none px-3">
            Not misuse <span className="ml-1 text-xs text-muted-foreground tabular">{count("dismissed")}</span>
          </TabsTrigger>
        </TabsList>
        {(["needs_review", "confirmed", "dismissed"] as DiscoveryStatus[]).map((s) => (
          <TabsContent key={s} value={s}>
            {isLoading ? (
              <Skeleton className="h-48 rounded-xl" />
            ) : count(s) ? (
              <ul className="divide-y overflow-hidden rounded-xl border bg-card">
                {results!
                  .filter((r) => r.status === s)
                  .map((r) => (
                    <ResultRow key={r.id} r={r} media={media?.find((m) => m.id === r.mediaId)} incidentTitle={r.incidentId ? titles[r.incidentId] : undefined} />
                  ))}
              </ul>
            ) : (
              <EmptyState
                icon={<Radar />}
                title={s === "needs_review" ? "Nothing to review" : s === "confirmed" ? "No confirmed misuse" : "Nothing dismissed"}
                description={s === "needs_review" ? (media?.length ? "Run a scan to look for copies of your registered media." : "Register media first, then run a scan.") : undefined}
              />
            )}
          </TabsContent>
        ))}
      </Tabs>

      {!!scans?.length && (
        <section className="mt-10">
          <h2 className="mb-3 text-sm font-medium">Scan history</h2>
          <ul className="divide-y rounded-xl border text-[13px]">
            {scans.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <span>
                  {s.mediaIds.length} item{s.mediaIds.length === 1 ? "" : "s"} · {s.sourcesSearched.join(", ")}
                </span>
                <span className="text-xs text-muted-foreground tabular">
                  {s.status === "running" ? "Running…" : `${s.resultCount} result${s.resultCount === 1 ? "" : "s"} · ${formatDateTime(s.finishedAt ?? s.startedAt)}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
