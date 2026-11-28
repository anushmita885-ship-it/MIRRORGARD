"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AtSign, Link2, LoaderCircle, Plus, Repeat2, Search } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/common/field";
import { EmptyState, PageHeader, Section } from "@/components/common/page";
import { RelationshipPill, SimilarityBar, StatusPill } from "@/components/common/status";
import { FileDropzone, SelectedFile } from "@/components/media/file-dropzone";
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
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api } from "@/lib/api";
import type { RecurrenceCheck } from "@/lib/api/types";
import { PLATFORM_OPTIONS } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/format";
import { useApiMutation, useIdentifiers, useIncidents, useRecurrenceChecks } from "@/lib/queries";

function CheckResult({ check, titles }: { check: RecurrenceCheck; titles: Record<string, string> }) {
  const { data: incidents } = useIncidents();
  const suggested = check.matches.find((m) => m.incidentId)?.incidentId;
  const [incidentId, setIncidentId] = useState<string | undefined>(check.linkedIncidentId ?? suggested);
  const link = useApiMutation(() => api.recurrence.resolve(check.id, { type: "link", incidentId: incidentId! }), { success: "Linked — added to the incident's evidence" });
  const dismiss = useApiMutation(() => api.recurrence.resolve(check.id, { type: "dismiss" }), { success: "Marked as not a match" });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="size-16 overflow-hidden rounded-lg border">
          <SensitiveMedia blobKey={check.blobKey} alt={check.fileName} sensitive className="size-full" compact />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{check.fileName}</p>
          <p className="text-xs text-muted-foreground">
            Checked {formatDateTime(check.at)}
            {check.sourceUrl && ` · ${check.sourceUrl}`}
          </p>
        </div>
        {check.status === "linked" && <StatusPill tone="danger">Linked to {titles[check.linkedIncidentId!] ?? "incident"}</StatusPill>}
        {check.status === "dismissed" && <StatusPill tone="neutral">Not a match</StatusPill>}
        {check.status === "no_match" && <StatusPill tone="success">No match found</StatusPill>}
      </div>

      {check.matches.length > 0 && (
        <ul className="divide-y rounded-xl border">
          {check.matches.map((m) => (
            <li key={`${m.refType}-${m.refId}`} className="flex flex-wrap items-center gap-4 px-4 py-3">
              <div className="size-11 shrink-0 overflow-hidden rounded-md border">
                <SensitiveMedia blobKey={m.blobKey} alt={m.label} sensitive={m.refType === "evidence"} className="size-full" compact />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{m.label}</p>
                <p className="text-xs text-muted-foreground">{m.refType === "media" ? "Protected media" : titles[m.incidentId!] ?? "Evidence"}</p>
              </div>
              <div className="w-40 space-y-1">
                <SimilarityBar value={m.similarity} />
                <RelationshipPill relationship={m.relationship} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {check.status === "needs_review" && (
        <div className="flex flex-col gap-3 rounded-xl border bg-surface p-4 sm:flex-row sm:items-center">
          <p className="flex-1 text-[13px]">Is this the same image coming back?</p>
          <Select value={incidentId} onValueChange={setIncidentId}>
            <SelectTrigger className="sm:w-56">
              <SelectValue placeholder="Choose incident" />
            </SelectTrigger>
            <SelectContent>
              {incidents?.map((i) => (
                <SelectItem key={i.id} value={i.id}>
                  {i.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => dismiss.mutate(undefined)}>
              Not a match
            </Button>
            <Button disabled={!incidentId || link.isPending} onClick={() => link.mutate(undefined)}>
              Link to incident
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function AddIdentifierDialog() {
  const [open, setOpen] = useState(false);
  const { data: incidents } = useIncidents();
  const [type, setType] = useState<"account" | "url">("account");
  const [value, setValue] = useState("");
  const [platform, setPlatform] = useState<string>();
  const [incidentId, setIncidentId] = useState<string>();
  const add = useApiMutation(() => api.recurrence.addIdentifier({ type, value: value.trim(), platform, incidentId: incidentId! }), { success: "Added" });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Plus /> Add
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Track an account or link</DialogTitle>
          <DialogDescription>Recorded for your case only.</DialogDescription>
        </DialogHeader>
        <ToggleGroup type="single" value={type} onValueChange={(v) => v && setType(v as typeof type)} variant="outline" size="sm">
          <ToggleGroupItem value="account" className="px-3">
            <AtSign /> Account
          </ToggleGroupItem>
          <ToggleGroupItem value="url" className="px-3">
            <Link2 /> Link
          </ToggleGroupItem>
        </ToggleGroup>
        <Field label={type === "account" ? "Username or handle" : "URL"}>
          <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder={type === "account" ? "@username" : "https://…"} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Platform" optional>
            <Select value={platform} onValueChange={setPlatform}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Platform" />
              </SelectTrigger>
              <SelectContent>
                {PLATFORM_OPTIONS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Incident">
            <Select value={incidentId} onValueChange={setIncidentId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Incident" />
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
        </div>
        <DialogFooter>
          <Button
            disabled={!value.trim() || !incidentId || add.isPending}
            onClick={() =>
              add.mutate(undefined, {
                onSuccess: () => {
                  setOpen(false);
                  setValue("");
                },
              })
            }
          >
            Add
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function RecurrencePage() {
  const qc = useQueryClient();
  const { data: checks, isLoading } = useRecurrenceChecks();
  const { data: identifiers } = useIdentifiers();
  const { data: incidents } = useIncidents();
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [latest, setLatest] = useState<string>();
  const titles = Object.fromEntries((incidents ?? []).map((i) => [i.id, i.title]));

  const check = useMutation({
    mutationFn: () => api.recurrence.check(file!, sourceUrl.trim() || undefined),
    onSuccess: async (c) => {
      setLatest(c.id);
      setFile(null);
      setSourceUrl("");
      await qc.invalidateQueries({ queryKey: ["recurrence"] });
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast[c.matches.length ? "warning" : "success"](c.matches.length ? `${c.matches.length} possible match${c.matches.length === 1 ? "" : "es"} — please review` : "No match with your documented images");
    },
    onError: (e: Error) => toast.error("Check failed", { description: e.message }),
  });

  const current = checks?.find((c) => c.id === latest);

  return (
    <>
      <PageHeader
        title="Reupload check"
        description="Found an image again? Check it against everything you've documented and link it to the right incident in one step."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <Section title="Check a new image">
          <div className="space-y-4">
            {file ? <SelectedFile file={file} onRemove={() => setFile(null)} /> : <FileDropzone onFiles={([f]) => setFile(f)} title="Drop the image or video you found" />}
            <Field label="Where you found it" htmlFor="src" optional>
              <Input id="src" placeholder="https://…" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
            </Field>
            <Button className="w-full" disabled={!file || check.isPending} onClick={() => check.mutate()}>
              {check.isPending ? <LoaderCircle className="animate-spin" /> : <Search />}
              {check.isPending ? "Comparing fingerprints…" : "Check against my evidence"}
            </Button>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Compared against all evidence and protected media using perceptual hashes, so resized, cropped or recompressed copies can still match. Matches are flagged for your review.
            </p>
          </div>
        </Section>

        <Section title={current ? "Result" : "How it works"}>
          {current ? (
            <CheckResult check={current} titles={titles} />
          ) : (
            <ol className="space-y-4 text-[13px] leading-relaxed">
              {[
                ["Fingerprint", "The new image is hashed on your device."],
                ["Compare", "Its hash is compared with every image you've documented."],
                ["Review", "You decide whether it's the same image coming back."],
                ["Link", "If it is, it's added to that incident's evidence with its source link — ready for a new takedown."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px]">{i + 1}</span>
                  <span>
                    <span className="font-medium">{t}</span> <span className="text-muted-foreground">— {d}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Section>
      </div>

      <Tabs defaultValue="checks" className="mt-10">
        <TabsList variant="line" className="mb-4 border-b">
          <TabsTrigger value="checks" className="flex-none px-3">
            Previous checks
          </TabsTrigger>
          <TabsTrigger value="identifiers" className="flex-none px-3">
            Reported accounts & links
          </TabsTrigger>
        </TabsList>
        <TabsContent value="checks">
          {isLoading ? (
            <Skeleton className="h-40 rounded-xl" />
          ) : checks?.length ? (
            <div className="space-y-4">
              {checks
                .filter((c) => c.id !== latest)
                .map((c) => (
                  <div key={c.id} className="rounded-xl border bg-card p-5">
                    <CheckResult check={c} titles={titles} />
                  </div>
                ))}
            </div>
          ) : (
            <EmptyState icon={<Repeat2 />} title="No checks yet" />
          )}
        </TabsContent>
        <TabsContent value="identifiers">
          <div className="mb-3 flex items-start justify-between gap-4">
            <p className="max-w-xl text-[13px] leading-relaxed text-muted-foreground">
              Accounts and links you&apos;ve reported, and how often they reappear. This is documentation for your case — MIRRORGARD doesn&apos;t try to identify who is behind them.
            </p>
            <AddIdentifierDialog />
          </div>
          {identifiers?.length ? (
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b bg-surface text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Account / link</th>
                    <th className="px-4 py-2.5 font-medium">Platform</th>
                    <th className="px-4 py-2.5 font-medium">Incidents</th>
                    <th className="px-4 py-2.5 font-medium">Seen</th>
                    <th className="px-4 py-2.5 font-medium">Last seen</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {identifiers.map((x) => (
                    <tr key={x.id}>
                      <td className="max-w-72 truncate px-4 py-3 font-mono text-xs">
                        {x.type === "account" ? <AtSign className="mr-1.5 inline size-3.5 text-muted-foreground" /> : <Link2 className="mr-1.5 inline size-3.5 text-muted-foreground" />}
                        {x.value}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{x.platform ?? "—"}</td>
                      <td className="px-4 py-3">
                        {x.incidentIds.map((id) => (
                          <Link key={id} href={`/incidents/${id}`} className="block truncate hover:underline">
                            {titles[id] ?? "—"}
                          </Link>
                        ))}
                      </td>
                      <td className="px-4 py-3 tabular">{x.occurrences}×</td>
                      <td className="px-4 py-3 text-muted-foreground tabular">{formatDate(x.lastSeen)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={<AtSign />} title="Nothing tracked yet" description="Accounts you name in takedown requests are added automatically." />
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}
