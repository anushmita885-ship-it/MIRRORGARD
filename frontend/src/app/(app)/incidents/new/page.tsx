"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Link2, LoaderCircle, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/common/field";
import { PageHeader } from "@/components/common/page";
import { FileDropzone, SelectedFile } from "@/components/media/file-dropzone";
import { MinorSafeguardNotice } from "@/components/safety/minor-notice";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import type { AbuseType, EvidenceKind, MinorInvolved } from "@/lib/api/types";
import { ABUSE_TYPE_OPTIONS, EVIDENCE_KIND_OPTIONS, PLATFORM_OPTIONS } from "@/lib/constants";
import { ABUSE_TYPE_LABEL, EVIDENCE_KIND_LABEL } from "@/lib/format";
import { useMedia } from "@/lib/queries";
import { cn } from "@/lib/utils";

const STEPS = ["What happened", "Safety check", "Your account", "Evidence", "Review"];

interface PendingFile {
  file: File;
  kind: EvidenceKind;
  label: string;
  sensitive: boolean;
}

interface PendingLink {
  url: string;
  platform: string;
}

function defaultKind(file: File): EvidenceKind {
  return file.type.startsWith("video/") ? "video" : "suspected";
}

export default function NewIncidentPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const params = useSearchParams();
  const { data: media } = useMedia();

  const preset = params.get("type") as AbuseType | null;
  const [step, setStep] = useState(0);
  const [types, setTypes] = useState<AbuseType[]>(preset && preset in ABUSE_TYPE_LABEL ? [preset] : []);
  const [title, setTitle] = useState("");
  const [discoveredAt, setDiscoveredAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [minor, setMinor] = useState<MinorInvolved | "">("");
  const [account, setAccount] = useState("");
  const [linkedMedia, setLinkedMedia] = useState<string[]>([]);
  const [recordMisuse, setRecordMisuse] = useState(true);
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [links, setLinks] = useState<PendingLink[]>([]);
  const [linkDraft, setLinkDraft] = useState<PendingLink>({ url: "", platform: "" });
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const restricted = minor === "yes" || minor === "unsure";
  const suggestedTitle = useMemo(() => {
    if (!types.length) return "";
    const p = platforms[0] ? ` on ${platforms[0]}` : "";
    return `${ABUSE_TYPE_LABEL[types[0]]}${p}`;
  }, [types, platforms]);

  const canContinue = [types.length > 0, minor !== "", true, true, true][step];

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function create() {
    const total = (restricted ? 0 : files.length) + links.length;
    setProgress({ done: 0, total });
    try {
      const incident = await api.incidents.create({
        title: title.trim() || suggestedTitle || "Untitled incident",
        abuseTypes: types,
        discoveredAt: new Date(discoveredAt).toISOString(),
        account: account.trim(),
        platforms,
        linkedMediaIds: linkedMedia,
        involvesMinor: minor || "unsure",
      });
      let done = 0;
      if (!restricted) {
        for (const f of files) {
          await api.evidence.add({ incidentId: incident.id, kind: f.kind, label: f.label, file: f.file, sensitive: f.sensitive });
          setProgress({ done: ++done, total });
        }
      }
      for (const l of links) {
        await api.evidence.add({
          incidentId: incident.id,
          kind: "url",
          label: l.platform ? `Link on ${l.platform}` : "Link",
          url: l.url,
          sourcePlatform: l.platform || undefined,
          sensitive: true,
        });
        setProgress({ done: ++done, total });
      }
      if (recordMisuse) {
        for (const id of linkedMedia) {
          const m = media?.find((x) => x.id === id);
          if (!m) continue;
          await api.consent.append({
            mediaId: id,
            type: "misuse_reported",
            declaration: m.consent,
            incidentId: incident.id,
            note: account.trim().slice(0, 280) || `Misuse reported: ${types.map((t) => ABUSE_TYPE_LABEL[t]).join(", ")}`,
          });
        }
      }
      await qc.invalidateQueries();
      toast.success("Incident created", { description: "Everything is saved privately." });
      router.replace(`/incidents/${incident.id}`);
    } catch (e) {
      toast.error("Couldn't create the incident", { description: (e as Error).message });
      setProgress(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/incidents" className="mb-6 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Incidents
      </Link>
      <PageHeader title="New incident" description="Take your time. You can skip anything and add it later." />

      {/* Stepper */}
      <ol className="mb-8 flex items-center gap-2">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-1 flex-col gap-2">
            <div className={cn("h-0.5 rounded-full transition-colors", i <= step ? "bg-foreground" : "bg-border")} />
            <span className={cn("hidden text-[11px] sm:block", i === step ? "font-medium text-foreground" : "text-muted-foreground")}>{s}</span>
          </li>
        ))}
      </ol>

      <div className="min-h-[22rem]">
        {step === 0 && (
          <div className="space-y-7">
            <fieldset>
              <legend className="text-sm font-medium">What kind of abuse is this?</legend>
              <p className="mt-0.5 text-xs text-muted-foreground">Choose all that apply.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {ABUSE_TYPE_OPTIONS.map((o) => {
                  const on = types.includes(o.value);
                  return (
                    <button
                      type="button"
                      key={o.value}
                      onClick={() => setTypes(toggle(types, o.value))}
                      aria-pressed={on}
                      className={cn(
                        "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors",
                        on ? "border-foreground bg-muted/50" : "hover:bg-muted/40",
                      )}
                    >
                      <span className={cn("mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[4px] border", on && "border-foreground bg-foreground text-background")}>
                        {on && <Check className="size-3" />}
                      </span>
                      <span>
                        <span className="block text-sm font-medium">{ABUSE_TYPE_LABEL[o.value]}</span>
                        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{o.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm font-medium">Where did you see it?</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {PLATFORM_OPTIONS.map((p) => {
                  const on = platforms.includes(p);
                  return (
                    <button
                      type="button"
                      key={p}
                      onClick={() => setPlatforms(toggle(platforms, p))}
                      aria-pressed={on}
                      className={cn(
                        "h-8 rounded-full border px-3 text-[13px] transition-colors",
                        on ? "border-foreground bg-foreground text-background" : "hover:bg-muted/50",
                      )}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
              <Field label="Give it a short name" htmlFor="title" optional hint="Only you will see this.">
                <Input id="title" placeholder={suggestedTitle || "e.g. Edited photo on Telegram"} value={title} onChange={(e) => setTitle(e.target.value)} />
              </Field>
              <Field label="When did you find out?" htmlFor="date">
                <Input id="date" type="date" value={discoveredAt} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDiscoveredAt(e.target.value)} />
              </Field>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-6">
            <div>
              <p className="text-sm font-medium">Is anyone shown in the images under 18?</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                This includes images taken when you were under 18. We ask so we can point you to the right help.
              </p>
              <RadioGroup value={minor} onValueChange={(v) => setMinor(v as MinorInvolved)} className="mt-4 gap-2">
                {[
                  ["no", "No, everyone is 18 or older"],
                  ["yes", "Yes"],
                  ["unsure", "I'm not sure"],
                ].map(([v, l]) => (
                  <Label
                    key={v}
                    htmlFor={`minor-${v}`}
                    className={cn("flex cursor-pointer items-center gap-3 rounded-lg border p-3 font-normal transition-colors", minor === v && "border-foreground bg-muted/40")}
                  >
                    <RadioGroupItem value={v} id={`minor-${v}`} />
                    {l}
                  </Label>
                ))}
              </RadioGroup>
            </div>
            {restricted && <MinorSafeguardNotice />}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <Field
              label="In your own words"
              htmlFor="account"
              optional
              hint="What happened, how you found out, and what you never agreed to. This stays with your evidence and goes into reports only if you include it."
            >
              <Textarea
                id="account"
                rows={7}
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                placeholder="e.g. A friend sent me a link to a channel where my photo had been edited…"
                className="resize-y"
              />
            </Field>

            {!!media?.length && (
              <div>
                <p className="text-sm font-medium">Is this about media you&apos;ve registered?</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Linking it connects this incident to your original and its consent record.</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {media.map((m) => {
                    const on = linkedMedia.includes(m.id);
                    return (
                      <button
                        type="button"
                        key={m.id}
                        onClick={() => setLinkedMedia(toggle(linkedMedia, m.id))}
                        aria-pressed={on}
                        className={cn("flex items-center gap-3 rounded-lg border p-3 text-left transition-colors", on ? "border-foreground bg-muted/50" : "hover:bg-muted/40")}
                      >
                        <span className={cn("flex size-4 shrink-0 items-center justify-center rounded-[4px] border", on && "border-foreground bg-foreground text-background")}>
                          {on && <Check className="size-3" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm">{m.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">{m.consent.sharedWhere}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                {linkedMedia.length > 0 && (
                  <div className="mt-3 flex items-center gap-2">
                    <Checkbox id="misuse" checked={recordMisuse} onCheckedChange={(v) => setRecordMisuse(v === true)} />
                    <Label htmlFor="misuse" className="text-[13px] font-normal">
                      Record this misuse in the consent ledger
                    </Label>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            {restricted ? (
              <MinorSafeguardNotice />
            ) : (
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-medium">Files</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Add the suspected image, your original if you have it, and screenshots. Fingerprints are created automatically.
                  </p>
                </div>
                <FileDropzone
                  multiple
                  accept="image/*,video/*,application/pdf"
                  compact={files.length > 0}
                  onFiles={(list) =>
                    setFiles((prev) => [
                      ...prev,
                      ...list.map((file) => {
                        const kind = defaultKind(file);
                        return { file, kind, label: EVIDENCE_KIND_LABEL[kind] + " — " + file.name.replace(/\.[^.]+$/, ""), sensitive: kind !== "screenshot" };
                      }),
                    ])
                  }
                />
                {files.map((f, i) => (
                  <div key={i} className="space-y-3 rounded-xl border p-3">
                    <SelectedFile file={f.file} onRemove={() => setFiles(files.filter((_, j) => j !== i))} className="border-0 p-0" />
                    <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
                      <Select
                        value={f.kind}
                        onValueChange={(v) => setFiles(files.map((x, j) => (j === i ? { ...x, kind: v as EvidenceKind, sensitive: v === "suspected" || v === "video" } : x)))}
                      >
                        <SelectTrigger className="w-full" aria-label="Evidence type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {EVIDENCE_KIND_OPTIONS.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {EVIDENCE_KIND_LABEL[o.value]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input aria-label="Label" value={f.label} onChange={(e) => setFiles(files.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch id={`s-${i}`} checked={f.sensitive} onCheckedChange={(v) => setFiles(files.map((x, j) => (j === i ? { ...x, sensitive: v } : x)))} />
                      <Label htmlFor={`s-${i}`} className="text-xs font-normal text-muted-foreground">
                        Sensitive — keep blurred until I choose to view it
                      </Label>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium">Links</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Where the content, profile or conversation is.</p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input placeholder="https://…" value={linkDraft.url} onChange={(e) => setLinkDraft({ ...linkDraft, url: e.target.value })} className="flex-1" aria-label="URL" />
                <Select value={linkDraft.platform} onValueChange={(v) => setLinkDraft({ ...linkDraft, platform: v })}>
                  <SelectTrigger className="sm:w-40" aria-label="Platform">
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
                <Button
                  type="button"
                  variant="outline"
                  disabled={!/^https?:\/\/\S+\.\S+/.test(linkDraft.url)}
                  onClick={() => {
                    setLinks([...links, linkDraft]);
                    setLinkDraft({ url: "", platform: "" });
                  }}
                >
                  <Plus /> Add
                </Button>
              </div>
              {links.map((l, i) => (
                <div key={i} className="flex items-center gap-3 rounded-lg border px-3 py-2 text-sm">
                  <Link2 className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">{l.url}</span>
                  {l.platform && <span className="text-xs text-muted-foreground">{l.platform}</span>}
                  <Button variant="ghost" size="icon-sm" onClick={() => setLinks(links.filter((_, j) => j !== i))} aria-label="Remove link">
                    <X />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="divide-y rounded-xl border text-sm">
            {[
              ["Name", title.trim() || suggestedTitle || "Untitled incident"],
              ["Type", types.map((t) => ABUSE_TYPE_LABEL[t]).join(", ")],
              ["Platforms", platforms.join(", ") || "—"],
              ["Found out", new Date(discoveredAt).toLocaleDateString("en-IN", { dateStyle: "medium" })],
              ["Under 18 involved", { no: "No", yes: "Yes", unsure: "Not sure", "": "—" }[minor]],
              ["Your account", account.trim() ? `${account.trim().slice(0, 120)}${account.length > 120 ? "…" : ""}` : "Add later"],
              ["Linked media", linkedMedia.map((id) => media?.find((m) => m.id === id)?.title).join(", ") || "—"],
              ["Evidence", `${restricted ? 0 : files.length} file${files.length === 1 ? "" : "s"}, ${links.length} link${links.length === 1 ? "" : "s"}`],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[9rem_1fr] gap-4 px-4 py-3">
                <span className="text-muted-foreground">{k}</span>
                <span className="break-words">{v}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {progress ? (
        <div className="mt-8 space-y-2 rounded-xl border p-4">
          <div className="flex items-center gap-2 text-sm">
            <LoaderCircle className="size-4 animate-spin" />
            {progress.total ? `Fingerprinting and saving evidence (${progress.done}/${progress.total})…` : "Creating incident…"}
          </div>
          <Progress value={progress.total ? (progress.done / progress.total) * 100 : 50} />
        </div>
      ) : (
        <div className="mt-8 flex items-center justify-between border-t pt-5">
          <Button variant="ghost" onClick={() => (step ? setStep(step - 1) : router.back())}>
            <ArrowLeft /> {step ? "Back" : "Cancel"}
          </Button>
          {step < STEPS.length - 1 ? (
            <Button disabled={!canContinue} onClick={() => setStep(step + 1)}>
              Continue <ArrowRight />
            </Button>
          ) : (
            <Button onClick={create}>
              <Check /> Create incident
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
