"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Download, Play, ScanSearch, Trash2 } from "lucide-react";
import { IntegritySummary } from "@/components/analysis/integrity-report";
import { KeyValue } from "@/components/common/page";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import type { AuditAction, EvidenceItem } from "@/lib/api/types";
import { EVIDENCE_KIND_LABEL, downloadBlob, formatDateTime } from "@/lib/format";
import { formatBytes } from "@/lib/imaging/media";
import { useApiMutation, useAudit } from "@/lib/queries";
import { FingerprintCard } from "./fingerprint-card";

const AUDIT_LABEL: Record<AuditAction, string> = {
  uploaded: "Added",
  fingerprinted: "Fingerprinted",
  viewed: "Viewed",
  analysed: "Analysed",
  exported: "Exported",
  included_in_report: "Included in report",
  deleted: "Deleted",
};

function VideoPlayer({ fileKey, label }: { fileKey: string; label: string }) {
  const [url, setUrl] = useState<string>();
  if (!url) {
    return (
      <Button variant="outline" size="sm" onClick={async () => setUrl(await api.files.url(fileKey))}>
        <Play /> Play video
      </Button>
    );
  }
  return <video src={url} controls className="w-full rounded-lg bg-black" aria-label={label} />;
}

export function EvidenceSheet({
  item,
  open,
  onOpenChange,
  incidentTitle,
}: {
  item?: EvidenceItem;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  incidentTitle?: string;
}) {
  const { data: audit } = useAudit(item ? { evidenceId: item.id } : undefined);
  const [note, setNote] = useState<string | null>(null);

  const update = useApiMutation((patch: { note?: string; sensitive?: boolean }) => api.evidence.update(item!.id, patch), { success: "Saved" });
  const remove = useApiMutation(() => api.evidence.remove(item!.id), { success: "Evidence deleted" });

  async function download() {
    if (!item?.fileKey && !item?.blobKey) return;
    const url = await api.files.url((item.fileKey ?? item.blobKey)!);
    const blob = await (await fetch(url)).blob();
    downloadBlob(blob, item.fileName ?? `${item.id}`);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setNote(null);
      }}
    >
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-xl">
        {item && (
          <>
            <SheetHeader className="border-b">
              <div className="flex items-center gap-2">
                <Badge variant="outline">{EVIDENCE_KIND_LABEL[item.kind]}</Badge>
                {item.sensitive && <Badge variant="secondary">Sensitive</Badge>}
              </div>
              <SheetTitle className="pr-8 text-base">{item.label}</SheetTitle>
              {incidentTitle && (
                <SheetDescription>
                  <Link href={`/incidents/${item.incidentId}`} className="hover:text-foreground hover:underline">
                    {incidentTitle}
                  </Link>
                </SheetDescription>
              )}
            </SheetHeader>

            <div className="space-y-6 p-4">
              {item.blobKey && (
                <SensitiveMedia
                  blobKey={item.blobKey}
                  alt={item.label}
                  sensitive={item.sensitive}
                  evidenceId={item.id}
                  className="aspect-[4/3] w-full rounded-lg"
                  fit="contain"
                />
              )}
              {item.mimeType?.startsWith("video/") && item.fileKey && <VideoPlayer fileKey={item.fileKey} label={item.label} />}

              <KeyValue
                items={[
                  { label: "Added", value: formatDateTime(item.addedAt) },
                  ...(item.capturedAt ? [{ label: "Seen / captured", value: formatDateTime(item.capturedAt) }] : []),
                  ...(item.sourcePlatform ? [{ label: "Platform", value: item.sourcePlatform }] : []),
                  ...(item.url
                    ? [
                        {
                          label: "URL",
                          value: (
                            <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 break-all underline-offset-4 hover:underline">
                              {item.url}
                              <ArrowUpRight className="size-3 shrink-0" />
                            </a>
                          ),
                        },
                      ]
                    : []),
                  ...(item.fileName ? [{ label: "File", value: `${item.fileName} · ${formatBytes(item.size)}` }] : []),
                ]}
              />

              {item.fingerprint && (
                <div className="space-y-2">
                  <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Image DNA</h3>
                  <FingerprintCard fingerprint={item.fingerprint} />
                </div>
              )}

              {item.integrity && (
                <div className="space-y-2">
                  <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Integrity</h3>
                  <IntegritySummary report={item.integrity} />
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/incidents/${item.incidentId}?tab=analysis&item=${item.id}`} onClick={() => onOpenChange(false)}>
                      <ScanSearch /> Open full analysis
                    </Link>
                  </Button>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="ev-note" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Note
                </Label>
                <Textarea id="ev-note" rows={3} value={note ?? item.note ?? ""} onChange={(e) => setNote(e.target.value)} placeholder="Anything worth remembering about this item" />
                {note !== null && note !== (item.note ?? "") && (
                  <Button size="sm" onClick={() => update.mutate({ note }, { onSuccess: () => setNote(null) })} disabled={update.isPending}>
                    Save note
                  </Button>
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg border px-4 py-3">
                <Label htmlFor="ev-sens" className="text-sm font-normal">
                  Keep blurred until revealed
                </Label>
                <Switch id="ev-sens" checked={item.sensitive} onCheckedChange={(v) => update.mutate({ sensitive: v })} />
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Audit trail</h3>
                <ol className="divide-y rounded-lg border text-[13px]">
                  {(audit ?? []).map((a) => (
                    <li key={a.id} className="flex items-baseline justify-between gap-4 px-3 py-2">
                      <span>
                        {AUDIT_LABEL[a.action]}
                        {a.detail && <span className="text-muted-foreground"> · {a.detail}</span>}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular">{formatDateTime(a.at)}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-wrap gap-2 border-t pt-4">
                {(item.fileKey || item.blobKey) && (
                  <Button variant="outline" size="sm" onClick={download}>
                    <Download /> Download original
                  </Button>
                )}
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm" className="ml-auto">
                      <Trash2 /> Delete
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent size="sm">
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete this evidence?</AlertDialogTitle>
                      <AlertDialogDescription>
                        The file and its fingerprints are permanently removed. The deletion itself is noted in the incident&apos;s audit trail.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep it</AlertDialogCancel>
                      <AlertDialogAction variant="destructive" onClick={() => remove.mutate(undefined, { onSuccess: () => onOpenChange(false) })}>
                        Delete permanently
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
