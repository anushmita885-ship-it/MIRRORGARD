import { useMemo, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { File } from "expo-file-system";
import * as Print from "expo-print";
import { FileDown, Printer, ShieldCheck } from "lucide-react-native";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { CheckRow } from "@/components/ui/inputs";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Callout, Card, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import { SVG_DATA_PREFIX } from "@/lib/api/mock/placeholders";
import type { ReportOptions } from "@/lib/api/types";
import { shareFile } from "@/lib/files";
import { EVIDENCE_KIND_LABEL } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { useReport } from "@/lib/queries";
import { buildReportHtml } from "@/lib/report-html";
import { useSession } from "@/lib/session";
import { toast } from "@/lib/toast";

const SECTIONS: [keyof ReportOptions, string, string][] = [
  ["includeAccount", "Your account of events", "What happened, in your words"],
  ["includeEvidence", "Evidence register", "Every item with its SHA-256 hash"],
  ["includeIntegrity", "Integrity findings", "Indicators of editing, explained"],
  ["includeLineage", "Image lineage", "How the copies relate"],
  ["includeConsent", "Consent record", "Your ledger entries"],
  ["includeTakedowns", "Takedown log", "Platforms, references and replies"],
  ["includeTimeline", "Timeline", "Every step, timestamped"],
];

async function thumbDataUri(key: string): Promise<string | undefined> {
  try {
    const uri = await api.files.url(key);
    if (uri.startsWith(SVG_DATA_PREFIX)) return uri;
    return `data:image/jpeg;base64,${await new File(uri).base64()}`;
  } catch {
    return undefined;
  }
}

export default function Report() {
  const { id } = useLocalSearchParams<{ id: string }>();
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
  const [busy, setBusy] = useState<"pdf" | "print" | null>(null);

  const evidence = useMemo(() => (report?.evidence ?? []).filter((e) => !excluded.includes(e.id)), [report, excluded]);

  const html = async () => {
    if (!report) throw new Error("The report isn't ready yet");
    const thumbs: Record<string, string> = {};
    if (opts.includeThumbnails) {
      for (const e of evidence) {
        if (!e.blobKey) continue;
        const uri = await thumbDataUri(e.blobKey);
        if (uri) thumbs[e.id] = uri;
      }
    }
    return buildReportHtml({ report, opts, evidence, user: session?.user, thumbs });
  };

  const exportPdf = async () => {
    if (!report) return;
    setBusy("pdf");
    try {
      const { uri } = await Print.printToFileAsync({ html: await html() });
      await api.incidents.markReportExported(id, evidence.map((e) => e.id));
      haptic.success();
      await shareFile({ uri, name: `${report.reportId}.pdf`, mimeType: "application/pdf" }, "Save or share the evidence report");
    } catch (e) {
      toast.error("Couldn't create the PDF", { description: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const print = async () => {
    setBusy("print");
    try {
      await Print.printAsync({ html: await html() });
      await api.incidents.markReportExported(id, evidence.map((e) => e.id));
    } catch (e) {
      const msg = (e as Error).message;
      if (!/cancel/i.test(msg)) toast.error("Couldn't print", { description: msg });
    } finally {
      setBusy(null);
    }
  };

  return (
    <StackScreen
      title="Evidence report"
      footer={
        <>
          <Button variant="outline" size="lg" icon={Printer} loading={busy === "print"} disabled={!report} onPress={print} accessibilityLabel="Print" />
          <Button size="lg" block style={{ flex: 1 }} icon={FileDown} loading={busy === "pdf"} disabled={!report} onPress={exportPdf}>
            Save as PDF
          </Button>
        </>
      }
    >
      <PageIntro title="Build your report" body="Choose what goes in. Nothing is sent anywhere; you decide where the PDF goes." />
      {isLoading || !report ? (
        <Skeleton height={400} rounded={20} />
      ) : (
        <>
          <Card tone="accent">
            <View style={{ gap: 4 }}>
              <Text variant="label" tone="accent">
                REPORT {report.reportId}
              </Text>
              <Text variant="subheading">{report.incident.title}</Text>
              <Text variant="caption" tone="muted">
                {evidence.length} evidence item{evidence.length === 1 ? "" : "s"} · {report.takedowns.length} takedown{report.takedowns.length === 1 ? "" : "s"} · {report.timeline.length} timeline events
              </Text>
            </View>
          </Card>

          <ListGroup title="Sections">
            {SECTIONS.map(([key, title, sub]) => (
              <ListRow key={key} title={title} subtitle={sub} toggle={{ value: !!opts[key], onChange: (v) => setOpts({ ...opts, [key]: v }) }} />
            ))}
            <ListRow
              title="Include image thumbnails"
              subtitle="Off by default. Only turn on if the recipient needs to see them."
              toggle={{ value: opts.includeThumbnails, onChange: (v) => setOpts({ ...opts, includeThumbnails: v }) }}
            />
          </ListGroup>

          {!!opts.includeEvidence && report.evidence.length > 0 && (
            <Card>
              <View style={{ gap: 12 }}>
                <Text variant="subheading">Evidence to include</Text>
                {report.evidence.map((e) => (
                  <CheckRow key={e.id} checked={!excluded.includes(e.id)} onChange={(v) => setExcluded(v ? excluded.filter((x) => x !== e.id) : [...excluded, e.id])}>
                    <View>
                      <Text variant="callout" weight="semibold">
                        {e.label}
                      </Text>
                      <Text variant="caption" tone="subtle">
                        {EVIDENCE_KIND_LABEL[e.kind]}
                      </Text>
                    </View>
                  </CheckRow>
                ))}
              </View>
            </Card>
          )}

          <Callout tone="info" icon={ShieldCheck} title="Where to send it">
            Attach it to a complaint at cybercrime.gov.in, take it to your local police station or cyber cell, or share it with a lawyer. Keep the original files too; the hashes prove they haven&apos;t changed.
          </Callout>
        </>
      )}
    </StackScreen>
  );
}
