"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Printer, TriangleAlert } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { PLATFORM_GUIDES } from "@/lib/api/reference";
import type { EvidenceItem, ReportOptions } from "@/lib/api/types";
import {
  ABUSE_TYPE_LABEL,
  AUDIENCE_LABEL,
  CONSENT_TYPE_LABEL,
  EVIDENCE_KIND_LABEL,
  INCIDENT_STATUS_LABEL,
  RELATIONSHIP_LABEL,
  STRENGTH_LABEL,
  TAKEDOWN_STATUS_LABEL,
  formatDate,
  formatDateTime,
  percent,
} from "@/lib/format";
import { useBlobUrl, useReport } from "@/lib/queries";
import { useSession } from "@/lib/session";

const SECTIONS: [keyof ReportOptions, string][] = [
  ["includeAccount", "Your account of events"],
  ["includeEvidence", "Evidence register"],
  ["includeIntegrity", "Integrity findings"],
  ["includeLineage", "Image lineage"],
  ["includeConsent", "Consent record"],
  ["includeTakedowns", "Takedown log"],
  ["includeTimeline", "Timeline"],
];

function Thumb({ item }: { item: EvidenceItem }) {
  const { data } = useBlobUrl(item.blobKey);
  if (!data) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={data} alt={item.label} className="h-16 w-14 rounded border object-cover" />;
}

function H2({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <h2 className="mt-10 mb-3 flex items-baseline gap-2 border-b border-black/15 pb-1.5 text-[13px] font-semibold tracking-wide uppercase break-after-avoid">
      <span className="font-mono text-[11px] text-black/50">{String(n).padStart(2, "0")}</span>
      {children}
    </h2>
  );
}

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const session = useSession();
  const { data: report, isLoading } = useReport(id);
  const [opts, setOpts] = useState<ReportOptions>({
    includeAccount: true,
    includeEvidence: true,
    includeIntegrity: true,
    includeLineage: true,
    includeConsent: true,
    includeTakedowns: true,
    includeTimeline: true,
    includeThumbnails: false,
  });
  const [excluded, setExcluded] = useState<string[]>([]);

  const evidence = useMemo(() => (report?.evidence ?? []).filter((e) => !excluded.includes(e.id)), [report, excluded]);

  if (isLoading || !report) return <Skeleton className="mx-auto h-[60rem] max-w-3xl rounded-xl" />;

  const { incident } = report;
  const label = (nodeId: string) => report.lineage.nodes.find((n) => n.id === nodeId)?.label ?? nodeId;
  const mediaTitle = (mid: string) => report.media.find((m) => m.id === mid)?.title ?? "—";
  let n = 1;

  async function print() {
    await api.incidents.markReportExported(id, evidence.map((e) => e.id));
    window.print();
  }

  return (
    <div className="grid gap-8 xl:grid-cols-[16rem_1fr]">
      {/* Controls */}
      <aside className="no-print space-y-6 xl:sticky xl:top-20 xl:self-start">
        <Link href={`/incidents/${id}`} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" /> Back to incident
        </Link>
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Evidence report</h1>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">Choose what to include. Nothing is shared — you decide where the PDF goes.</p>
        </div>
        <div className="space-y-2.5">
          {SECTIONS.map(([key, l]) => (
            <div key={key} className="flex items-center gap-2">
              <Checkbox id={key} checked={opts[key] as boolean} onCheckedChange={(v) => setOpts({ ...opts, [key]: v === true })} />
              <Label htmlFor={key} className="text-[13px] font-normal">
                {l}
              </Label>
            </div>
          ))}
        </div>
        {opts.includeEvidence && report.evidence.length > 0 && (
          <div className="space-y-2.5 border-t pt-4">
            <p className="text-xs font-medium text-muted-foreground">Evidence items</p>
            {report.evidence.map((e) => (
              <div key={e.id} className="flex items-start gap-2">
                <Checkbox
                  id={`ex-${e.id}`}
                  checked={!excluded.includes(e.id)}
                  onCheckedChange={(v) => setExcluded(v ? excluded.filter((x) => x !== e.id) : [...excluded, e.id])}
                  className="mt-0.5"
                />
                <Label htmlFor={`ex-${e.id}`} className="text-[13px] leading-snug font-normal">
                  {e.label}
                </Label>
              </div>
            ))}
            <div className="flex items-start gap-2 border-t pt-3">
              <Checkbox id="thumbs" checked={opts.includeThumbnails} onCheckedChange={(v) => setOpts({ ...opts, includeThumbnails: v === true })} className="mt-0.5" />
              <Label htmlFor="thumbs" className="block text-[13px] leading-snug font-normal">
                Include image thumbnails
                <span className="mt-0.5 block text-xs text-muted-foreground">Off by default. Thumbnails print unblurred.</span>
              </Label>
            </div>
          </div>
        )}
        <Button className="w-full" onClick={print}>
          <Printer /> Print or save as PDF
        </Button>
        <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          The report contains sensitive details. Save it somewhere private.
        </p>
      </aside>

      {/* Document */}
      <article className="mx-auto w-full max-w-3xl rounded-xl border bg-white p-8 text-[13px] leading-relaxed text-black shadow-[0_8px_40px_-20px_rgba(0,0,0,0.25)] sm:p-12 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b border-black pb-5">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.22em]">
              <LogoMark className="size-4" /> MIRRORGARD
            </div>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight">Incident evidence report</h1>
            <p className="mt-1 text-black/60">{incident.title}</p>
          </div>
          <dl className="shrink-0 space-y-0.5 text-right text-[11px] text-black/60">
            <div>
              Report <span className="font-mono text-black">{report.reportId}</span>
            </div>
            <div>Generated {formatDateTime(report.generatedAt)}</div>
            {session?.user && <div>Prepared by {session.user.name}</div>}
          </dl>
        </header>
        <p className="mt-3 text-[11px] text-black/55">
          Confidential. Prepared by the person affected for submission to platforms, police or legal advisers. Contains descriptions of sensitive content.
        </p>

        <H2 n={n++}>Summary</H2>
        <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-1.5">
          <dt className="text-black/55">Nature of abuse</dt>
          <dd>{incident.abuseTypes.map((t) => ABUSE_TYPE_LABEL[t]).join("; ")}</dd>
          <dt className="text-black/55">Discovered</dt>
          <dd>{formatDate(incident.discoveredAt)}</dd>
          <dt className="text-black/55">Platforms</dt>
          <dd>{incident.platforms.join(", ") || "—"}</dd>
          <dt className="text-black/55">Status</dt>
          <dd>{INCIDENT_STATUS_LABEL[incident.status]}</dd>
          <dt className="text-black/55">Evidence items</dt>
          <dd>{evidence.length}</dd>
          <dt className="text-black/55">Takedown requests</dt>
          <dd>
            {report.takedowns.length} ({report.takedowns.filter((t) => t.status === "removed").length} removed)
          </dd>
        </dl>

        {opts.includeAccount && incident.account && (
          <>
            <H2 n={n++}>Account of events</H2>
            <p className="whitespace-pre-line">{incident.account}</p>
            <p className="mt-2 text-[11px] text-black/55">Written by the person affected.</p>
          </>
        )}

        {opts.includeEvidence && (
          <>
            <H2 n={n++}>Evidence register</H2>
            <table className="w-full border-collapse text-left text-[11.5px]">
              <thead>
                <tr className="border-b border-black/20 text-black/55">
                  <th className="py-1.5 pr-2 font-medium">#</th>
                  {opts.includeThumbnails && <th className="py-1.5 pr-2 font-medium" />}
                  <th className="py-1.5 pr-2 font-medium">Item</th>
                  <th className="py-1.5 pr-2 font-medium">Seen / added</th>
                  <th className="py-1.5 font-medium">SHA-256</th>
                </tr>
              </thead>
              <tbody>
                {evidence.map((e, i) => (
                  <tr key={e.id} className="border-b border-black/10 align-top break-inside-avoid">
                    <td className="py-2 pr-2 font-mono text-black/55">E{i + 1}</td>
                    {opts.includeThumbnails && <td className="py-2 pr-2">{e.blobKey && <Thumb item={e} />}</td>}
                    <td className="py-2 pr-2">
                      <p className="font-medium">{e.label}</p>
                      <p className="text-black/55">
                        {EVIDENCE_KIND_LABEL[e.kind]}
                        {e.sourcePlatform ? ` · ${e.sourcePlatform}` : ""}
                        {e.fileName ? ` · ${e.fileName}` : ""}
                      </p>
                      {e.url && <p className="break-all text-black/55">{e.url}</p>}
                    </td>
                    <td className="py-2 pr-2 whitespace-nowrap">
                      {e.capturedAt && <p>{formatDate(e.capturedAt)}</p>}
                      <p className="text-black/55">Added {formatDate(e.addedAt)}</p>
                    </td>
                    <td className="py-2 font-mono text-[10px] break-all">{e.fingerprint?.sha256 ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {opts.includeIntegrity && evidence.some((e) => e.integrity) && (
          <>
            <H2 n={n++}>Integrity findings</H2>
            <p className="mb-3 text-black/60">
              Indicators from metadata, compression, error-level analysis, comparison with the original
              {evidence.some((e) => e.integrity?.modelAnalysis) ? " and a pretrained detection model" : ""}. They are not a conclusive determination that an image was or was not manipulated.
            </p>
            {evidence
              .filter((e) => e.integrity)
              .map((e) => (
                <div key={e.id} className="mb-4 break-inside-avoid">
                  <p className="font-medium">
                    E{evidence.indexOf(e) + 1} · {e.label}
                  </p>
                  <p className="text-black/70">{e.integrity!.summary.headline}</p>
                  <ul className="mt-1.5 space-y-1">
                    {e.integrity!.indicators
                      .filter((i) => i.strength !== "info" || i.source === "comparison")
                      .map((i) => (
                        <li key={i.id} className="grid grid-cols-[5.5rem_1fr] gap-2">
                          <span className="text-black/55">{STRENGTH_LABEL[i.strength]}</span>
                          <span>
                            {i.title}. <span className="text-black/60">{i.detail}</span>
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
          </>
        )}

        {opts.includeLineage && report.lineage.edges.length > 0 && (
          <>
            <H2 n={n++}>Image lineage</H2>
            <p className="mb-2 text-black/60">Possible relationships inferred from perceptual hashing (pHash/dHash) and timing.</p>
            <ul className="space-y-1">
              {report.lineage.edges.map((e) => (
                <li key={e.id}>
                  {label(e.source)} → {label(e.target)}{" "}
                  <span className="text-black/55">
                    — {RELATIONSHIP_LABEL[e.relationship]}, {percent(e.similarity)} visual similarity
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}

        {opts.includeConsent && report.consent.length > 0 && (
          <>
            <H2 n={n++}>Consent record</H2>
            <p className="mb-3 text-black/60">
              Timestamped declarations made by the person affected, chained by SHA-256 so later alteration is detectable. A record of declarations — not independent proof of consent or ownership.
            </p>
            {report.consent
              .slice()
              .sort((a, b) => a.at.localeCompare(b.at))
              .map((c) => (
                <div key={c.id} className="mb-3 break-inside-avoid">
                  <p>
                    <span className="font-medium">{CONSENT_TYPE_LABEL[c.type]}</span> · {mediaTitle(c.mediaId)} ·{" "}
                    <span className="text-black/55">{formatDateTime(c.at)}</span>
                  </p>
                  <p className="text-black/70">
                    Shared on {c.declaration.sharedWhere} ({AUDIENCE_LABEL[c.declaration.audience].toLowerCase()}). Intended: {c.declaration.intendedContext} Permitted: {c.declaration.permittedUse}
                  </p>
                  {c.note && <p className="text-black/70">“{c.note}”</p>}
                  <p className="font-mono text-[10px] break-all text-black/45">{c.hash}</p>
                </div>
              ))}
          </>
        )}

        {opts.includeTakedowns && report.takedowns.length > 0 && (
          <>
            <H2 n={n++}>Takedown log</H2>
            <table className="w-full border-collapse text-left text-[11.5px]">
              <thead>
                <tr className="border-b border-black/20 text-black/55">
                  <th className="py-1.5 pr-2 font-medium">Platform</th>
                  <th className="py-1.5 pr-2 font-medium">Content</th>
                  <th className="py-1.5 pr-2 font-medium">Submitted</th>
                  <th className="py-1.5 pr-2 font-medium">Reference</th>
                  <th className="py-1.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {report.takedowns.map((t) => (
                  <tr key={t.id} className="border-b border-black/10 align-top break-inside-avoid">
                    <td className="py-2 pr-2">{PLATFORM_GUIDES.find((p) => p.id === t.platformId)?.name}</td>
                    <td className="py-2 pr-2 break-all">
                      {t.url}
                      {t.reportedAccount && <span className="block text-black/55">{t.reportedAccount}</span>}
                    </td>
                    <td className="py-2 pr-2 whitespace-nowrap">{formatDate(t.submittedAt)}</td>
                    <td className="py-2 pr-2 font-mono">{t.referenceNumber || "—"}</td>
                    <td className="py-2">{TAKEDOWN_STATUS_LABEL[t.status]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {opts.includeTimeline && report.timeline.length > 0 && (
          <>
            <H2 n={n++}>Timeline</H2>
            <ol className="space-y-1">
              {report.timeline.map((t) => (
                <li key={t.id} className="grid grid-cols-[9.5rem_1fr] gap-3 break-inside-avoid">
                  <span className="text-black/55 tabular">{formatDateTime(t.at)}</span>
                  <span>
                    {t.title}
                    {t.detail && <span className="text-black/55"> — {t.detail}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </>
        )}

        <H2 n={n++}>Verification</H2>
        <p className="text-black/70">
          Each file was hashed with SHA-256 when it was added. To confirm a copy is unchanged, compute its SHA-256 (Windows:{" "}
          <span className="font-mono">certutil -hashfile FILE SHA256</span>; macOS/Linux: <span className="font-mono">shasum -a 256 FILE</span>) and compare it with the
          register above. Every view, analysis and export of an item is recorded in its audit trail.
        </p>
        <footer className="mt-10 border-t border-black/15 pt-3 text-[10px] text-black/45">
          Generated with MIRRORGARD · {report.reportId} · This report organises evidence; it is not legal advice.
        </footer>
      </article>
    </div>
  );
}
