/** Builds the printable evidence report as HTML for expo-print (PDF). Mirrors the website's report page. */
import { PLATFORM_GUIDES } from "@/lib/api/reference";
import type { EvidenceItem, IncidentReport, ReportOptions, User } from "@/lib/api/types";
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

const esc = (s?: string | number | null) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const LOGO = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none"><path d="M12 2.75 19.5 5.6v5.9c0 4.7-3.15 8.2-7.5 9.75C7.65 19.7 4.5 16.2 4.5 11.5V5.6L12 2.75Z" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 2.75 4.5 5.6v5.9c0 4.7 3.15 8.2 7.5 9.75V2.75Z" fill="#000"/></svg>`;

export function buildReportHtml({
  report,
  opts,
  evidence,
  user,
  thumbs = {},
}: {
  report: IncidentReport;
  opts: ReportOptions;
  evidence: EvidenceItem[];
  user?: User;
  /** evidence id → data URI */
  thumbs?: Record<string, string>;
}) {
  const { incident } = report;
  const label = (nodeId: string) => report.lineage.nodes.find((n) => n.id === nodeId)?.label ?? nodeId;
  const mediaTitle = (mid: string) => report.media.find((m) => m.id === mid)?.title ?? "—";
  let n = 1;
  const h2 = (title: string) => `<h2><span class="num">${String(n++).padStart(2, "0")}</span>${esc(title)}</h2>`;
  const parts: string[] = [];

  parts.push(`<header>
    <div>
      <div class="brand">${LOGO} MIRRORGARD</div>
      <h1>Incident evidence report</h1>
      <p class="muted">${esc(incident.title)}</p>
    </div>
    <dl class="meta">
      <div>Report <span class="mono strong">${esc(report.reportId)}</span></div>
      <div>Generated ${esc(formatDateTime(report.generatedAt))}</div>
      ${user ? `<div>Prepared by ${esc(user.name)}</div>` : ""}
    </dl>
  </header>
  <p class="small muted">Confidential. Prepared by the person affected for submission to platforms, police or legal advisers. Contains descriptions of sensitive content.</p>`);

  parts.push(`${h2("Summary")}<dl class="kv">
    <dt>Nature of abuse</dt><dd>${esc(incident.abuseTypes.map((t) => ABUSE_TYPE_LABEL[t]).join("; "))}</dd>
    <dt>Discovered</dt><dd>${esc(formatDate(incident.discoveredAt))}</dd>
    <dt>Platforms</dt><dd>${esc(incident.platforms.join(", ") || "—")}</dd>
    <dt>Status</dt><dd>${esc(INCIDENT_STATUS_LABEL[incident.status])}</dd>
    <dt>Evidence items</dt><dd>${evidence.length}</dd>
    <dt>Takedown requests</dt><dd>${report.takedowns.length} (${report.takedowns.filter((t) => t.status === "removed").length} removed)</dd>
  </dl>`);

  if (opts.includeAccount && incident.account) {
    parts.push(`${h2("Account of events")}<p class="pre">${esc(incident.account)}</p><p class="small muted">Written by the person affected.</p>`);
  }

  if (opts.includeEvidence) {
    parts.push(`${h2("Evidence register")}<table><thead><tr><th>#</th>${opts.includeThumbnails ? "<th></th>" : ""}<th>Item</th><th>Seen / added</th><th>SHA-256</th></tr></thead><tbody>
      ${evidence
        .map(
          (e, i) => `<tr>
          <td class="mono muted">E${i + 1}</td>
          ${opts.includeThumbnails ? `<td>${thumbs[e.id] ? `<img class="thumb" src="${thumbs[e.id]}"/>` : ""}</td>` : ""}
          <td><div class="strong">${esc(e.label)}</div><div class="muted">${esc(EVIDENCE_KIND_LABEL[e.kind])}${e.sourcePlatform ? ` · ${esc(e.sourcePlatform)}` : ""}${e.fileName ? ` · ${esc(e.fileName)}` : ""}</div>${e.url ? `<div class="muted break">${esc(e.url)}</div>` : ""}</td>
          <td class="nowrap">${e.capturedAt ? `<div>${esc(formatDate(e.capturedAt))}</div>` : ""}<div class="muted">Added ${esc(formatDate(e.addedAt))}</div></td>
          <td class="mono tiny break">${esc(e.fingerprint?.sha256 ?? "—")}</td>
        </tr>`,
        )
        .join("")}
    </tbody></table>`);
  }

  if (opts.includeIntegrity && evidence.some((e) => e.integrity)) {
    parts.push(
      `${h2("Integrity findings")}<p class="muted">Indicators from metadata, compression, error-level analysis, comparison with the original${evidence.some((e) => e.integrity?.modelAnalysis) ? " and a pretrained detection model" : ""}. They are not a conclusive determination that an image was or was not manipulated.</p>` +
        evidence
          .filter((e) => e.integrity)
          .map(
            (e) => `<div class="block"><div class="strong">E${evidence.indexOf(e) + 1} · ${esc(e.label)}</div><div class="soft">${esc(e.integrity!.summary.headline)}</div>
            <ul class="ind">${e
              .integrity!.indicators.filter((i) => i.strength !== "info" || i.source === "comparison")
              .map((i) => `<li><span class="muted">${esc(STRENGTH_LABEL[i.strength])}</span><span>${esc(i.title)}. <span class="muted">${esc(i.detail)}</span></span></li>`)
              .join("")}</ul></div>`,
          )
          .join(""),
    );
  }

  if (opts.includeLineage && report.lineage.edges.length > 0) {
    parts.push(
      `${h2("Image lineage")}<p class="muted">Possible relationships inferred from perceptual hashing (pHash/dHash) and timing.</p><ul class="plain">${report.lineage.edges
        .map((e) => `<li>${esc(label(e.source))} → ${esc(label(e.target))} <span class="muted">— ${esc(RELATIONSHIP_LABEL[e.relationship])}, ${percent(e.similarity)} visual similarity</span></li>`)
        .join("")}</ul>`,
    );
  }

  if (opts.includeConsent && report.consent.length > 0) {
    parts.push(
      `${h2("Consent record")}<p class="muted">Timestamped declarations made by the person affected, chained by SHA-256 so later alteration is detectable. A record of declarations — not independent proof of consent or ownership.</p>` +
        report.consent
          .slice()
          .sort((a, b) => a.at.localeCompare(b.at))
          .map(
            (c) => `<div class="block"><div><span class="strong">${esc(CONSENT_TYPE_LABEL[c.type])}</span> · ${esc(mediaTitle(c.mediaId))} · <span class="muted">${esc(formatDateTime(c.at))}</span></div>
            <div class="soft">Shared on ${esc(c.declaration.sharedWhere)} (${esc(AUDIENCE_LABEL[c.declaration.audience].toLowerCase())}). Intended: ${esc(c.declaration.intendedContext)} Permitted: ${esc(c.declaration.permittedUse)}</div>
            ${c.note ? `<div class="soft">“${esc(c.note)}”</div>` : ""}<div class="mono tiny faint break">${esc(c.hash)}</div></div>`,
          )
          .join(""),
    );
  }

  if (opts.includeTakedowns && report.takedowns.length > 0) {
    parts.push(`${h2("Takedown log")}<table><thead><tr><th>Platform</th><th>Content</th><th>Submitted</th><th>Reference</th><th>Status</th></tr></thead><tbody>
      ${report.takedowns
        .map(
          (t) => `<tr><td>${esc(PLATFORM_GUIDES.find((p) => p.id === t.platformId)?.name)}</td><td class="break">${esc(t.url)}${t.reportedAccount ? `<div class="muted">${esc(t.reportedAccount)}</div>` : ""}</td><td class="nowrap">${esc(formatDate(t.submittedAt))}</td><td class="mono">${esc(t.referenceNumber || "—")}</td><td>${esc(TAKEDOWN_STATUS_LABEL[t.status])}</td></tr>`,
        )
        .join("")}</tbody></table>`);
  }

  if (opts.includeTimeline && report.timeline.length > 0) {
    parts.push(
      `${h2("Timeline")}<ol class="timeline">${report.timeline
        .map((t) => `<li><span class="muted">${esc(formatDateTime(t.at))}</span><span>${esc(t.title)}${t.detail ? ` <span class="muted">— ${esc(t.detail)}</span>` : ""}</span></li>`)
        .join("")}</ol>`,
    );
  }

  parts.push(`${h2("Verification")}<p class="soft">Each file was hashed with SHA-256 when it was added. To confirm a copy is unchanged, compute its SHA-256 (Windows: <span class="mono">certutil -hashfile FILE SHA256</span>; macOS/Linux: <span class="mono">shasum -a 256 FILE</span>) and compare it with the register above. Every view, analysis and export of an item is recorded in its audit trail.</p>
  <footer>Generated with MIRRORGARD · ${esc(report.reportId)} · This report organises evidence; it is not legal advice.</footer>`);

  return `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<style>
  @page { margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Helvetica Neue", Roboto, Arial, sans-serif; color: #000; font-size: 11.5px; line-height: 1.55; margin: 0; }
  header { display: flex; justify-content: space-between; gap: 24px; border-bottom: 1px solid #000; padding-bottom: 14px; }
  .brand { display: flex; align-items: center; gap: 6px; font-size: 10px; font-weight: 600; letter-spacing: .22em; }
  h1 { font-size: 20px; margin: 14px 0 2px; letter-spacing: -.01em; }
  h2 { margin: 26px 0 8px; padding-bottom: 4px; border-bottom: 1px solid rgba(0,0,0,.15); font-size: 11.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; page-break-after: avoid; }
  h2 .num { font-family: Menlo, monospace; font-size: 10px; color: rgba(0,0,0,.5); margin-right: 8px; }
  .meta { text-align: right; font-size: 10px; color: rgba(0,0,0,.6); margin: 0; }
  .muted { color: rgba(0,0,0,.55); } .soft { color: rgba(0,0,0,.7); } .faint { color: rgba(0,0,0,.45); }
  .strong { font-weight: 600; color: #000; } .small { font-size: 10px; margin-top: 8px; } .tiny { font-size: 9px; }
  .mono { font-family: Menlo, Consolas, monospace; } .break { word-break: break-all; } .nowrap { white-space: nowrap; } .pre { white-space: pre-line; }
  dl.kv { display: grid; grid-template-columns: 130px 1fr; gap: 4px 14px; margin: 0; } dl.kv dt { color: rgba(0,0,0,.55); } dl.kv dd { margin: 0; }
  table { width: 100%; border-collapse: collapse; font-size: 10.5px; } th { text-align: left; font-weight: 500; color: rgba(0,0,0,.55); border-bottom: 1px solid rgba(0,0,0,.2); padding: 4px 6px 4px 0; }
  td { vertical-align: top; border-bottom: 1px solid rgba(0,0,0,.1); padding: 6px 6px 6px 0; } tr { page-break-inside: avoid; }
  .thumb { width: 44px; height: 54px; object-fit: cover; border-radius: 3px; border: 1px solid rgba(0,0,0,.15); }
  .block { margin-bottom: 12px; page-break-inside: avoid; }
  ul.ind { list-style: none; padding: 0; margin: 4px 0 0; } ul.ind li { display: grid; grid-template-columns: 70px 1fr; gap: 8px; margin-bottom: 3px; }
  ul.plain { padding-left: 16px; margin: 0; }
  ol.timeline { list-style: none; padding: 0; margin: 0; } ol.timeline li { display: grid; grid-template-columns: 130px 1fr; gap: 10px; margin-bottom: 3px; page-break-inside: avoid; }
  footer { margin-top: 28px; border-top: 1px solid rgba(0,0,0,.15); padding-top: 8px; font-size: 9px; color: rgba(0,0,0,.45); }
</style></head><body>${parts.join("\n")}</body></html>`;
}
