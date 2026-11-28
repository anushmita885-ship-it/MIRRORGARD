"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, ChevronDown, Ellipsis } from "lucide-react";
import { CopyButton } from "@/components/common/copy";
import { TakedownStatusPill } from "@/components/common/status";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { PLATFORM_GUIDES } from "@/lib/api/reference";
import type { TakedownRequest, TakedownStatus } from "@/lib/api/types";
import { TAKEDOWN_STATUS_LABEL, formatDate, formatDateTime, formatRelative } from "@/lib/format";
import { useApiMutation } from "@/lib/queries";
import { cn } from "@/lib/utils";

const platformName = (id: string) => PLATFORM_GUIDES.find((p) => p.id === id)?.name ?? id;
const NEXT: TakedownStatus[] = ["submitted", "pending", "removed", "rejected", "escalated"];

function UpdateDialog({
  takedown,
  status,
  onClose,
}: {
  takedown: TakedownRequest;
  status: TakedownStatus | "reference" | "followup" | null;
  onClose: () => void;
}) {
  const [ref, setRef] = useState(takedown.referenceNumber ?? "");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(takedown.followUpAt?.slice(0, 10) ?? "");
  const update = useApiMutation(
    () =>
      api.takedowns.update(takedown.id, {
        ...(status && status !== "reference" && status !== "followup" ? { status } : {}),
        ...(status === "reference" ? { referenceNumber: ref.trim() } : {}),
        ...(status === "followup" ? { followUpAt: date ? new Date(date).toISOString() : undefined } : {}),
        note: note.trim() || undefined,
      }),
    { success: "Updated" },
  );

  const title =
    status === "reference" ? "Reference number" : status === "followup" ? "Follow-up reminder" : status ? `Mark as ${TAKEDOWN_STATUS_LABEL[status].toLowerCase()}` : "";

  return (
    <Dialog open={!!status} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{platformName(takedown.platformId)} · {takedown.url}</DialogDescription>
        </DialogHeader>
        {status === "reference" && (
          <div className="space-y-1.5">
            <Label htmlFor="ref">Reference / case number</Label>
            <Input id="ref" value={ref} onChange={(e) => setRef(e.target.value)} autoFocus />
          </div>
        )}
        {status === "followup" && (
          <div className="space-y-1.5">
            <Label htmlFor="fu">Remind me on</Label>
            <Input id="fu" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        )}
        {status === "rejected" && (
          <p className="rounded-lg bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
            A rejection isn&apos;t the end. You can escalate to the platform&apos;s Grievance Officer, then to the Grievance Appellate
            Committee (gac.gov.in), and report on cybercrime.gov.in.
          </p>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="note">Note (optional)</Label>
          <Textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Received an automated reply" />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => update.mutate(undefined, { onSuccess: onClose })} disabled={update.isPending}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TakedownRow({ t, incidentTitle }: { t: TakedownRequest; incidentTitle?: string }) {
  const [dialog, setDialog] = useState<TakedownStatus | "reference" | "followup" | null>(null);
  const remove = useApiMutation(() => api.takedowns.remove(t.id), { success: "Removed" });
  const overdue = t.followUpAt && new Date(t.followUpAt) < new Date() && !["removed", "rejected"].includes(t.status);

  return (
    <Collapsible className="group/row">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
        <div className="min-w-0 flex-1 basis-60">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium">{platformName(t.platformId)}</p>
            {t.referenceNumber && <span className="font-mono text-xs text-muted-foreground">#{t.referenceNumber}</span>}
          </div>
          <a href={t.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-0.5 flex max-w-full items-center gap-1 truncate text-xs text-muted-foreground hover:text-foreground">
            <span className="truncate">{t.url}</span>
            <ArrowUpRight className="size-3 shrink-0" />
          </a>
          {incidentTitle && (
            <Link href={`/incidents/${t.incidentId}?tab=takedowns`} className="mt-1 block truncate text-xs text-muted-foreground hover:text-foreground">
              {incidentTitle}
            </Link>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          {t.followUpAt && !["removed", "rejected"].includes(t.status) && (
            <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-status-pending")}>
              <CalendarClock className="size-3.5" />
              {overdue ? "Follow up now" : `Follow up ${formatRelative(t.followUpAt)}`}
            </span>
          )}
          <span className="hidden tabular sm:inline">Updated {formatDate(t.updatedAt)}</span>
        </div>
        <TakedownStatusPill status={t.status} />
        <div className="flex items-center gap-1">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Show history">
              <ChevronDown className="transition-transform group-data-[state=open]/row:rotate-180" />
            </Button>
          </CollapsibleTrigger>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Update takedown">
                <Ellipsis />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel className="text-xs text-muted-foreground">Update status</DropdownMenuLabel>
              {NEXT.filter((s) => s !== t.status).map((s) => (
                <DropdownMenuItem key={s} onSelect={() => setDialog(s)}>
                  {TAKEDOWN_STATUS_LABEL[s]}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setDialog("reference")}>Add reference number</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setDialog("followup")}>Set follow-up date</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => remove.mutate(undefined)}>
                Delete request
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <CollapsibleContent>
        <div className="grid gap-5 border-t bg-surface px-5 py-4 md:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">History</p>
            <ol className="space-y-2">
              {[...t.history].reverse().map((h, i) => (
                <li key={i} className="flex gap-3 text-[13px]">
                  <span className="w-28 shrink-0 text-xs text-muted-foreground tabular">{formatDateTime(h.at)}</span>
                  <span>
                    {TAKEDOWN_STATUS_LABEL[h.status]}
                    {h.note && <span className="text-muted-foreground"> — {h.note}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Complaint sent</p>
              <CopyButton value={t.complaintText} label="Copy" />
            </div>
            <pre className="max-h-48 overflow-auto rounded-lg border bg-background p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-muted-foreground">
              {t.complaintText}
            </pre>
          </div>
        </div>
      </CollapsibleContent>
      <UpdateDialog takedown={t} status={dialog} onClose={() => setDialog(null)} />
    </Collapsible>
  );
}

export function TakedownList({ takedowns, incidentTitles }: { takedowns: TakedownRequest[]; incidentTitles?: Record<string, string> }) {
  return (
    <div className="divide-y overflow-hidden rounded-xl border bg-card">
      {takedowns.map((t) => (
        <TakedownRow key={t.id} t={t} incidentTitle={incidentTitles?.[t.incidentId]} />
      ))}
    </div>
  );
}
