"use client";

import { useState } from "react";
import Link from "next/link";
import { LoaderCircle, Plus, ShieldCheck, ShieldX } from "lucide-react";
import { HashText } from "@/components/common/copy";
import { Field } from "@/components/common/field";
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
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api } from "@/lib/api";
import type { Audience, ConsentEntry, ConsentEntryType, ID, ProtectedMedia } from "@/lib/api/types";
import { AUDIENCE_OPTIONS } from "@/lib/constants";
import { AUDIENCE_LABEL, CONSENT_TYPE_LABEL, formatDateTime } from "@/lib/format";
import { useApiMutation } from "@/lib/queries";
import { cn } from "@/lib/utils";

const TYPE_DOT: Record<ConsentEntryType, string> = {
  declaration: "bg-foreground",
  update: "bg-status-info",
  misuse_reported: "bg-status-danger",
  withdrawn: "bg-status-pending",
};

export function ConsentEntryList({
  entries,
  media,
  incidentTitles,
}: {
  entries: ConsentEntry[];
  media?: ProtectedMedia[];
  incidentTitles?: Record<string, string>;
}) {
  const title = (id: string) => media?.find((m) => m.id === id)?.title ?? "Deleted media";
  return (
    <ol className="relative space-y-3">
      {entries.map((e) => (
        <li key={e.id} className="rounded-xl border bg-card p-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium">
              <span className={cn("size-1.5 rounded-full", TYPE_DOT[e.type])} />
              {CONSENT_TYPE_LABEL[e.type]}
            </span>
            <Link href={`/media/${e.mediaId}`} className="text-sm font-medium hover:underline">
              {title(e.mediaId)}
            </Link>
            <span className="ml-auto text-xs text-muted-foreground tabular">{formatDateTime(e.at)}</span>
          </div>
          {e.note && <p className="mt-2 text-[13px] leading-relaxed">{e.note}</p>}
          <dl className="mt-3 grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Shared on</dt>
              <dd>
                {e.declaration.sharedWhere} <span className="text-muted-foreground">· {AUDIENCE_LABEL[e.declaration.audience]}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Intended context</dt>
              <dd>{e.declaration.intendedContext}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Permitted use</dt>
              <dd>{e.declaration.permittedUse}</dd>
            </div>
          </dl>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t pt-2.5 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              Entry hash <HashText value={e.hash} chars={8} className="text-[11px]" />
            </span>
            <span className="inline-flex items-center gap-1.5">
              Previous <HashText value={e.prevHash} chars={8} className="text-[11px]" />
            </span>
            {e.incidentId && incidentTitles?.[e.incidentId] && (
              <Link href={`/incidents/${e.incidentId}`} className="hover:text-foreground hover:underline">
                {incidentTitles[e.incidentId]}
              </Link>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function VerifyLedgerButton() {
  const [result, setResult] = useState<{ valid: boolean; checked: number } | null>(null);
  const verify = useApiMutation(() => api.consent.verify());
  return (
    <div className="flex items-center gap-3">
      {result && (
        <span className={cn("inline-flex items-center gap-1.5 text-xs", result.valid ? "text-status-success" : "text-status-danger")}>
          {result.valid ? <ShieldCheck className="size-4" /> : <ShieldX className="size-4" />}
          {result.valid ? `All ${result.checked} entries intact` : "Chain broken — an entry was altered"}
        </span>
      )}
      <Button variant="outline" onClick={() => verify.mutate(undefined, { onSuccess: setResult })} disabled={verify.isPending}>
        {verify.isPending ? <LoaderCircle className="animate-spin" /> : <ShieldCheck />}
        Verify integrity
      </Button>
    </div>
  );
}

export function RecordConsentDialog({
  media,
  incidentId,
  defaultMediaId,
  defaultType = "misuse_reported",
  trigger,
}: {
  media: ProtectedMedia[];
  incidentId?: ID;
  defaultMediaId?: ID;
  defaultType?: ConsentEntryType;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [mediaId, setMediaId] = useState<ID | undefined>(defaultMediaId ?? media[0]?.id);
  const [type, setType] = useState<ConsentEntryType>(defaultType);
  const current = media.find((m) => m.id === mediaId);
  const [decl, setDecl] = useState(current?.consent);
  const [note, setNote] = useState("");

  const append = useApiMutation(
    () =>
      api.consent.append({
        mediaId: mediaId!,
        type,
        declaration: type === "update" && decl ? decl : current!.consent,
        note: note.trim() || undefined,
        incidentId,
      }),
    { success: "Added to the consent ledger" },
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setDecl(media.find((m) => m.id === mediaId)?.consent);
        else setNote("");
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline">
            <Plus /> Add ledger entry
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add to the consent ledger</DialogTitle>
          <DialogDescription>
            Entries are timestamped and chained — they can be added to, never silently edited.
          </DialogDescription>
        </DialogHeader>
        <Field label="Media">
          <Select
            value={mediaId}
            onValueChange={(v) => {
              setMediaId(v);
              setDecl(media.find((m) => m.id === v)?.consent);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose media" />
            </SelectTrigger>
            <SelectContent>
              {media.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <ToggleGroup type="single" value={type} onValueChange={(v) => v && setType(v as ConsentEntryType)} variant="outline" size="sm" className="flex-wrap">
          <ToggleGroupItem value="misuse_reported" className="px-3">Report misuse</ToggleGroupItem>
          <ToggleGroupItem value="update" className="px-3">Update consent</ToggleGroupItem>
          <ToggleGroupItem value="withdrawn" className="px-3">Withdraw consent</ToggleGroupItem>
        </ToggleGroup>

        {type === "update" && decl && (
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Shared on">
                <Input value={decl.sharedWhere} onChange={(e) => setDecl({ ...decl, sharedWhere: e.target.value })} />
              </Field>
              <Field label="Audience">
                <Select value={decl.audience} onValueChange={(v) => setDecl({ ...decl, audience: v as Audience })}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AUDIENCE_OPTIONS.map((a) => (
                      <SelectItem key={a.value} value={a.value}>
                        {AUDIENCE_LABEL[a.value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="Intended context">
              <Input value={decl.intendedContext} onChange={(e) => setDecl({ ...decl, intendedContext: e.target.value })} />
            </Field>
            <Field label="Permitted use">
              <Input value={decl.permittedUse} onChange={(e) => setDecl({ ...decl, permittedUse: e.target.value })} />
            </Field>
          </div>
        )}

        <Field
          label={type === "misuse_reported" ? "What happened?" : "Note"}
          optional={type !== "misuse_reported"}
          hint={type === "misuse_reported" ? "In your own words — where it appeared and what you never agreed to." : undefined}
        >
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <p className="text-xs leading-relaxed text-muted-foreground">
          This records your own declaration. It is not, by itself, legal proof of consent or ownership.
        </p>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!mediaId || append.isPending || (type === "misuse_reported" && !note.trim())}
            onClick={() => append.mutate(undefined, { onSuccess: () => setOpen(false) })}
          >
            Add entry
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
