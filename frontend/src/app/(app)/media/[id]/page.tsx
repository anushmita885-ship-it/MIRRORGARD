"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Fingerprint, Pencil, Radar, ShieldCheck, Trash2 } from "lucide-react";
import { ConsentEntryList, RecordConsentDialog } from "@/components/consent/consent-entries";
import { EmptyState, KeyValue, Section } from "@/components/common/page";
import { FingerprintCard } from "@/components/evidence/fingerprint-card";
import { DnaGlyph } from "@/components/media/dna-glyph";
import { SensitiveMedia } from "@/components/media/sensitive-media";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { AUDIENCE_LABEL, formatDate, formatRelative } from "@/lib/format";
import { formatBytes } from "@/lib/imaging/media";
import { useApiMutation, useConsent, useIncidents, useMedia, useMediaItem } from "@/lib/queries";

export default function MediaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: m, isLoading, isError } = useMediaItem(id);
  const { data: allMedia } = useMedia();
  const { data: entries } = useConsent({ mediaId: id });
  const { data: incidents } = useIncidents();
  const remove = useApiMutation(() => api.media.remove(id), { success: "Media and its fingerprints deleted" });

  if (isLoading) return <Skeleton className="h-[32rem] rounded-xl" />;
  if (isError || !m) {
    return (
      <EmptyState
        title="Media not found"
        action={
          <Button asChild size="sm" variant="outline">
            <Link href="/media">Back</Link>
          </Button>
        }
      />
    );
  }

  const related = incidents?.filter((i) => i.linkedMediaIds.includes(m.id)) ?? [];
  const titles = Object.fromEntries((incidents ?? []).map((i) => [i.id, i.title]));

  return (
    <>
      <Link href="/media" className="mb-5 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Protected media
      </Link>
      <header className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-muted-foreground">
            {m.kind === "video" ? "Video" : "Image"} · registered {formatDate(m.addedAt)}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{m.title}</h1>
        </div>
        <div className="flex gap-2">
          {allMedia && (
            <RecordConsentDialog
              media={allMedia}
              defaultMediaId={m.id}
              defaultType="update"
              trigger={
                <Button variant="outline">
                  <Pencil /> Update consent
                </Button>
              }
            />
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Delete media">
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent size="sm">
              <AlertDialogHeader>
                <AlertDialogTitle>Delete “{m.title}”?</AlertDialogTitle>
                <AlertDialogDescription>
                  Its file, fingerprints, discovery results and ledger entries are permanently removed. Incidents keep their own evidence.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep it</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => remove.mutate(undefined, { onSuccess: () => router.replace("/media") })}>
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.25fr]">
        <div className="space-y-6">
          <div className="overflow-hidden rounded-xl border">
            {m.storedCopy && m.blobKey ? (
              <SensitiveMedia blobKey={m.blobKey} alt={m.title} className="aspect-[4/5] w-full" fit="contain" />
            ) : (
              <div className="flex aspect-[4/5] flex-col items-center justify-center gap-3 bg-muted/40 p-8 text-center">
                <DnaGlyph hash={m.fingerprint.pHash} className="size-32" />
                <p className="flex items-center gap-1.5 text-sm font-medium">
                  <Fingerprint className="size-4" /> Fingerprint only
                </p>
                <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">No copy of this file is stored. It can still be matched against edited and re-uploaded versions.</p>
              </div>
            )}
          </div>
          <FingerprintCard fingerprint={m.fingerprint} />
          {m.fingerprint.keyframes && (
            <div>
              <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Keyframe fingerprints</p>
              <div className="flex flex-wrap gap-3">
                {m.fingerprint.keyframes.map((k) => (
                  <figure key={k.t} className="space-y-1 text-center">
                    <DnaGlyph hash={k.pHash} className="size-12" />
                    <figcaption className="text-[10px] text-muted-foreground tabular">{k.t.toFixed(1)}s</figcaption>
                  </figure>
                ))}
              </div>
            </div>
          )}
          <KeyValue
            className="rounded-xl border px-4 py-3"
            items={[
              { label: "File", value: m.fileName },
              { label: "Size", value: formatBytes(m.size) },
              { label: "Stored", value: m.storedCopy ? "Encrypted copy + fingerprints" : "Fingerprints only" },
            ]}
          />
        </div>

        <div className="space-y-6">
          <Section title="Consent declaration" description="How you intended this to be used.">
            <KeyValue
              items={[
                { label: "Shared on", value: m.consent.sharedWhere },
                { label: "Audience", value: AUDIENCE_LABEL[m.consent.audience] },
                { label: "Intended context", value: m.consent.intendedContext },
                { label: "Permitted use", value: m.consent.permittedUse },
              ]}
            />
          </Section>

          <div className="grid gap-3 sm:grid-cols-2">
            <Link href="/protect" className="group rounded-xl border bg-card p-4 hover:bg-muted/40">
              <ShieldCheck className="size-4 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">Prevention</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {m.protection.stopNcii === "submitted" ? "StopNCII case recorded" : "Not yet protected with StopNCII"}
              </p>
            </Link>
            <Link href="/discovery" className="group rounded-xl border bg-card p-4 hover:bg-muted/40">
              <Radar className="size-4 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">Exposure</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {m.discovery.lastScanAt
                  ? `${m.discovery.openMatches} to review · scanned ${formatRelative(m.discovery.lastScanAt)}`
                  : "Never scanned"}
              </p>
            </Link>
          </div>

          {related.length > 0 && (
            <Section title="Linked incidents">
              <ul className="space-y-2">
                {related.map((i) => (
                  <li key={i.id}>
                    <Link href={`/incidents/${i.id}`} className="group flex items-center justify-between rounded-lg border px-3 py-2 text-sm hover:bg-muted/40">
                      {i.title}
                      <ArrowRight className="size-4 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <div>
            <p className="mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">Ledger history</p>
            {entries ? <ConsentEntryList entries={entries} media={allMedia} incidentTitles={titles} /> : <Skeleton className="h-32" />}
          </div>
        </div>
      </div>
    </>
  );
}
