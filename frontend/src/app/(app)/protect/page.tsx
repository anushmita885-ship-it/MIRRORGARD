"use client";

import { useState } from "react";
import { ArrowUpRight, Check, HeartHandshake, Info, Lock, Trash2, TriangleAlert } from "lucide-react";
import { Field } from "@/components/common/field";
import { PageHeader, Section } from "@/components/common/page";
import { DnaGlyph } from "@/components/media/dna-glyph";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useApiMutation, useEvidence, useMedia, usePartners, useProtectionCases } from "@/lib/queries";
import { cn } from "@/lib/utils";

const HOW = [
  ["A fingerprint is made on your device", "StopNCII creates a hash of each image in your browser. The image itself is never uploaded."],
  ["Only the hash is shared", "Participating platforms receive the hash, never the picture."],
  ["Matches can be blocked", "If someone uploads a matching image to a partner platform, it can be detected and reviewed for removal."],
];

export default function ProtectPage() {
  const { data: media } = useMedia();
  const { data: suspected } = useEvidence({ kind: "suspected" });
  const { data: partners } = usePartners();
  const { data: cases } = useProtectionCases();
  const [picked, setPicked] = useState<string[]>([]);
  const [caseNumber, setCaseNumber] = useState("");
  const [note, setNote] = useState("");
  const [step, setStep] = useState(1);

  const record = useApiMutation(
    () =>
      api.protection.recordCase({
        service: "stopncii",
        mediaIds: picked.filter((id) => media?.some((m) => m.id === id)),
        caseNumber: caseNumber.trim() || undefined,
        note: note.trim() || undefined,
      }),
    { success: "Protection case recorded" },
  );
  const removeCase = useApiMutation((id: string) => api.protection.removeCase(id), { success: "Removed" });

  const toggle = (id: string) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const candidates = [
    ...(media ?? []).map((m) => ({ id: m.id, title: m.title, sub: "Your original", hash: m.fingerprint.pHash })),
    ...(suspected ?? []).filter((e) => e.fingerprint?.pHash).map((e) => ({ id: e.id, title: e.label, sub: "Known edited / re-shared version", hash: e.fingerprint!.pHash })),
  ];

  return (
    <>
      <PageHeader
        title="Prevention"
        description="Help stop intimate images being uploaded to participating platforms — using StopNCII, a free service run by the Revenge Porn Helpline (SWGfL)."
      />

      <div className="mb-6 flex gap-3 rounded-xl border border-status-pending/40 bg-status-pending/5 p-4 text-[13px] leading-relaxed">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-status-pending" />
        <p>
          <span className="font-medium">MIRRORGARD can&apos;t block images across the whole internet.</span>{" "}
          <span className="text-muted-foreground">
            Prevention works only on platforms that participate in hash-matching, and only for images that match the hashes you create. Keep reporting content elsewhere through the Takedown assistant.
          </span>
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Section title="How StopNCII works">
            <ol className="grid gap-4 sm:grid-cols-3">
              {HOW.map(([t, d], i) => (
                <li key={t}>
                  <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
                  <p className="mt-2 text-[13px] font-medium">{t}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{d}</p>
                </li>
              ))}
            </ol>
            <p className="mt-5 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
              <span className="font-medium text-foreground">You can use it if:</span> you are 18 or over, you are in the image, and the image is intimate (nude, semi-nude or sexual). This includes AI-generated or edited images of you.
            </p>
          </Section>

          <Section title="Guided protection" description="Three steps. You stay on StopNCII.org for the hashing itself.">
            <ol className="space-y-6">
              <li className={cn("space-y-3", step !== 1 && "opacity-60")}>
                <p className="flex items-center gap-2 text-sm font-medium">
                  <span className="flex size-5 items-center justify-center rounded-full bg-foreground font-mono text-[10px] text-background">1</span>
                  Choose which images to protect
                </p>
                <p className="pl-7 text-xs leading-relaxed text-muted-foreground">
                  Hashes match near-identical copies, so include known edited versions as well as the original.
                </p>
                <div className="grid gap-2 pl-7 sm:grid-cols-2">
                  {candidates.map((c) => {
                    const on = picked.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggle(c.id)}
                        aria-pressed={on}
                        className={cn("flex items-center gap-3 rounded-lg border p-2.5 text-left transition-colors", on ? "border-foreground bg-muted/50" : "hover:bg-muted/40")}
                      >
                        <DnaGlyph hash={c.hash} className="size-9 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px]">{c.title}</span>
                          <span className="block text-[11px] text-muted-foreground">{c.sub}</span>
                        </span>
                        {on && <Check className="size-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {step === 1 && (
                  <div className="pl-7">
                    <Button size="sm" disabled={!picked.length} onClick={() => setStep(2)}>
                      Continue
                    </Button>
                  </div>
                )}
              </li>

              <li className={cn("space-y-3", step !== 2 && "opacity-60")}>
                <p className="flex items-center gap-2 text-sm font-medium">
                  <span className="flex size-5 items-center justify-center rounded-full bg-foreground font-mono text-[10px] text-background">2</span>
                  Create your case on StopNCII.org
                </p>
                <p className="pl-7 text-xs leading-relaxed text-muted-foreground">
                  Select the same {picked.length || ""} image{picked.length === 1 ? "" : "s"} from your device there. You&apos;ll get a case number and a PIN — write the PIN down somewhere offline.
                </p>
                {step === 2 && (
                  <div className="flex flex-wrap gap-2 pl-7">
                    <Button asChild size="sm">
                      <a href="https://stopncii.org" target="_blank" rel="noopener noreferrer">
                        Open StopNCII.org <ArrowUpRight />
                      </a>
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setStep(3)}>
                      I&apos;ve created my case
                    </Button>
                  </div>
                )}
              </li>

              <li className={cn("space-y-3", step !== 3 && "opacity-60")}>
                <p className="flex items-center gap-2 text-sm font-medium">
                  <span className="flex size-5 items-center justify-center rounded-full bg-foreground font-mono text-[10px] text-background">3</span>
                  Record it here
                </p>
                {step === 3 && (
                  <div className="space-y-3 pl-7">
                    <Field label="Case number" htmlFor="case" optional hint="Don't enter your PIN — keep it offline.">
                      <Input id="case" value={caseNumber} onChange={(e) => setCaseNumber(e.target.value)} />
                    </Field>
                    <Field label="Note" htmlFor="pnote" optional>
                      <Textarea id="pnote" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                    </Field>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={record.isPending}
                        onClick={() =>
                          record.mutate(undefined, {
                            onSuccess: () => {
                              setStep(1);
                              setPicked([]);
                              setCaseNumber("");
                              setNote("");
                            },
                          })
                        }
                      >
                        Save case
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setStep(2)}>
                        Back
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            </ol>
          </Section>

          {!!cases?.length && (
            <Section title="Your protection cases">
              <ul className="divide-y">
                {cases.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 text-[13px]">
                      <p className="font-medium">
                        {c.service === "stopncii" ? "StopNCII" : "Take It Down"}
                        {c.caseNumber && <span className="ml-2 font-mono text-xs text-muted-foreground">#{c.caseNumber}</span>}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(c.createdAt)} · {c.mediaIds.map((id) => media?.find((m) => m.id === id)?.title).filter(Boolean).join(", ") || "—"}
                      </p>
                      {c.note && <p className="mt-1 text-xs text-muted-foreground">{c.note}</p>}
                    </div>
                    <Button variant="ghost" size="icon-sm" aria-label="Remove case record" onClick={() => removeCase.mutate(c.id)}>
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        <div className="space-y-6">
          <Section title="Participating platforms">
            <div className="flex flex-wrap gap-1.5">
              {partners?.map((p) => (
                <span key={p.name} className="rounded-full border px-2.5 py-1 text-xs">
                  {p.name}
                </span>
              ))}
            </div>
            <p className="mt-3 flex gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
              <Info className="mt-px size-3 shrink-0" />
              Illustrative. The list changes — check stopncii.org for current partners.
            </p>
          </Section>

          <div className="rounded-xl border border-status-info/30 bg-status-info/5 p-5">
            <HeartHandshake className="size-5 text-status-info" />
            <p className="mt-3 text-sm font-medium">Images from when you were under 18?</p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
              Use <span className="text-foreground">Take It Down</span> by NCMEC instead. It works the same way — the image stays on your device.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-4">
              <a href="https://takeitdown.ncmec.org" target="_blank" rel="noopener noreferrer">
                takeitdown.ncmec.org <ArrowUpRight />
              </a>
            </Button>
          </div>

          <Section title="Everyday image privacy">
            <ul className="space-y-3 text-[13px] leading-relaxed">
              {[
                ["Remove location data", "Many phones embed GPS in photos. Turn off location for the camera, or strip it before sharing."],
                ["Check who can download", "Review profile visibility, story audiences and tagging settings on each app."],
                ["Register before you share", "Fingerprinting a photo here before posting makes later misuse easier to prove and trace."],
                ["Be wary of ‘editing’ apps", "Some apps upload your photos to servers. Prefer ones that process on your device."],
              ].map(([t, d]) => (
                <li key={t}>
                  <Label className="text-[13px]">{t}</Label>
                  <p className="text-xs text-muted-foreground">{d}</p>
                </li>
              ))}
            </ul>
          </Section>

          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <Lock className="mt-0.5 size-3.5 shrink-0" />
            MIRRORGARD never submits anything to StopNCII or any platform on your behalf.
          </p>
        </div>
      </div>
    </>
  );
}
