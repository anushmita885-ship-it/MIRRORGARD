"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Check, LoaderCircle, Plus } from "lucide-react";
import { CopyButton } from "@/components/common/copy";
import { Field } from "@/components/common/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api } from "@/lib/api";
import type { ID } from "@/lib/api/types";
import { useApiMutation, useEvidence, useIncidents, usePlatforms } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { draftComplaint } from "./complaint";

/**
 * Guided takedown: pick a platform → follow its steps → copy the drafted
 * complaint → submit it yourself → record the reference here.
 */
export function NewTakedownSheet({
  incidentId: fixedIncidentId,
  defaultUrl,
  trigger,
}: {
  incidentId?: ID;
  defaultUrl?: string;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { data: platforms } = usePlatforms();
  const { data: incidents } = useIncidents();
  const [incidentId, setIncidentId] = useState<ID | undefined>(fixedIncidentId);
  const { data: evidence } = useEvidence(incidentId ? { incidentId } : undefined);
  const [platformId, setPlatformId] = useState<string>("");
  const [url, setUrl] = useState(defaultUrl ?? "");
  const [account, setAccount] = useState("");
  const [complaint, setComplaint] = useState("");
  const [edited, setEdited] = useState(false);
  const [status, setStatus] = useState<"submitted" | "draft">("submitted");
  const [ref, setRef] = useState("");

  const platform = platforms?.find((p) => p.id === platformId);
  const incident = incidents?.find((i) => i.id === incidentId);
  const hashes = useMemo(
    () => (evidence ?? []).filter((e) => e.kind === "suspected" && e.fingerprint).map((e) => e.fingerprint!.sha256).slice(0, 3),
    [evidence],
  );

  // The draft follows the form until the user edits it by hand.
  const drafted = platform && incident ? draftComplaint({ platform, incident, url, account: account || undefined, hashes }) : "";
  const complaintText = edited ? complaint : drafted;

  const create = useApiMutation(
    () =>
      api.takedowns.create({
        incidentId: incidentId!,
        platformId,
        url,
        reportedAccount: account.trim() || undefined,
        complaintText,
        status,
        referenceNumber: ref.trim() || undefined,
      }),
    { success: (t) => (t.status === "draft" ? "Draft saved" : "Takedown recorded — we'll remind you to follow up") },
  );

  function reset() {
    setPlatformId("");
    setUrl(defaultUrl ?? "");
    setAccount("");
    setComplaint("");
    setEdited(false);
    setStatus("submitted");
    setRef("");
    if (!fixedIncidentId) setIncidentId(undefined);
  }

  const valid = !!incidentId && !!platformId && /^https?:\/\/\S+/.test(url) && complaintText.trim().length > 20;

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <SheetTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus /> New takedown
          </Button>
        )}
      </SheetTrigger>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-2xl">
        <SheetHeader className="border-b">
          <SheetTitle>New takedown request</SheetTitle>
          <SheetDescription>
            We prepare everything; you send it from your own account. MIRRORGARD never contacts platforms or people for you.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-7 p-4">
          {!fixedIncidentId && (
            <Field label="Incident">
              <Select value={incidentId} onValueChange={setIncidentId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choose an incident" />
                </SelectTrigger>
                <SelectContent>
                  {incidents?.map((i) => (
                    <SelectItem key={i.id} value={i.id}>
                      {i.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}

          <div className="space-y-2">
            <p className="text-[13px] font-medium">Where is the content?</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {platforms?.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPlatformId(p.id)}
                  aria-pressed={platformId === p.id}
                  className={cn(
                    "flex min-h-12 flex-col justify-center rounded-lg border px-3 py-2 text-left text-[13px] leading-tight transition-colors",
                    platformId === p.id ? "border-foreground bg-muted/50 font-medium" : "hover:bg-muted/40",
                  )}
                >
                  {p.name}
                  {p.stopNcii && <span className="mt-0.5 text-[10px] font-normal text-muted-foreground">StopNCII partner</span>}
                </button>
              ))}
            </div>
          </div>

          {platform && (
            <>
              <div className="rounded-xl border bg-surface p-4">
                <p className="text-[13px] font-medium">How to report on {platform.name}</p>
                <ol className="mt-3 space-y-2.5">
                  {platform.steps.map((s, i) => (
                    <li key={i} className="flex gap-3 text-[13px] leading-relaxed">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full border bg-background font-mono text-[10px]">{i + 1}</span>
                      <span className="text-muted-foreground">{s}</span>
                    </li>
                  ))}
                </ol>
                {platform.formUrl && (
                  <a href={platform.formUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1 text-xs font-medium underline-offset-4 hover:underline">
                    Open {platform.name} help centre <ArrowUpRight className="size-3" />
                  </a>
                )}
                <p className="mt-3 border-t pt-3 text-xs leading-relaxed text-muted-foreground">{platform.expectedResponse}</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
                <Field label="Link to the content" htmlFor="td-url">
                  <Input id="td-url" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
                </Field>
                <Field label="Posted by" htmlFor="td-acc" optional>
                  <Input id="td-acc" placeholder="@username" value={account} onChange={(e) => setAccount(e.target.value)} />
                </Field>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-medium">Complaint</p>
                  <div className="flex gap-2">
                    {edited && (
                      <Button variant="ghost" size="sm" onClick={() => setEdited(false)}>
                        Reset draft
                      </Button>
                    )}
                    <CopyButton value={complaintText} label="Copy" message="Complaint copied — paste it into the report form" />
                  </div>
                </div>
                <Textarea
                  rows={12}
                  value={complaintText}
                  onChange={(e) => {
                    setComplaint(e.target.value);
                    setEdited(true);
                  }}
                  className="font-mono text-xs leading-relaxed"
                  aria-label="Complaint text"
                />
                <p className="text-xs text-muted-foreground">Edit anything. Avoid including details you don&apos;t want the platform to know.</p>
              </div>

              <div className="space-y-3 rounded-xl border p-4">
                <p className="text-[13px] font-medium">Have you sent it?</p>
                <ToggleGroup type="single" value={status} onValueChange={(v) => v && setStatus(v as typeof status)} variant="outline" size="sm">
                  <ToggleGroupItem value="submitted" className="px-3">
                    <Check /> Yes, I&apos;ve reported it
                  </ToggleGroupItem>
                  <ToggleGroupItem value="draft" className="px-3">
                    Not yet — save as draft
                  </ToggleGroupItem>
                </ToggleGroup>
                {status === "submitted" && (
                  <Field label="Reference / case number" htmlFor="td-ref" optional hint="Usually in the confirmation email or the platform's support inbox. You can add it later.">
                    <Input id="td-ref" value={ref} onChange={(e) => setRef(e.target.value)} />
                  </Field>
                )}
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">If it isn&apos;t resolved: </span>
                {platform.escalation}
              </p>
            </>
          )}
        </div>

        <SheetFooter className="sticky bottom-0 flex-row justify-end border-t bg-background">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button disabled={!valid || create.isPending} onClick={() => create.mutate(undefined, { onSuccess: () => setOpen(false) })}>
            {create.isPending && <LoaderCircle className="animate-spin" />}
            {status === "draft" ? "Save draft" : "Record takedown"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
