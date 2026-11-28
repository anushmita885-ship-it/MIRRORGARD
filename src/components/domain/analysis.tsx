import { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { CircleCheck, Cpu, ScanSearch, TriangleAlert } from "lucide-react-native";
import { SensitiveImage } from "@/components/media/sensitive-image";
import { Segmented } from "@/components/ui/inputs";
import { KeyValue } from "@/components/ui/list";
import { Callout, Card, Divider, ProgressBar } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import type { ComparisonResult, IntegrityReport } from "@/lib/api/types";
import { RELATIONSHIP_HINT, SOURCE_LABEL, formatDateTime, percent } from "@/lib/format";
import { GUTTER, radius, toneColors, useColors, type Tone } from "@/theme";
import { RelationshipPill, RELATIONSHIP_TONE, StrengthPill } from "./status";

const LEVEL: Record<IntegrityReport["summary"]["level"], { tone: Tone; icon: typeof CircleCheck; label: string }> = {
  few: { tone: "info", icon: CircleCheck, label: "Few indicators" },
  some: { tone: "warning", icon: ScanSearch, label: "Worth a closer look" },
  several: { tone: "danger", icon: TriangleAlert, label: "Likely manipulated" },
};

export function IntegritySummary({ report }: { report: IntegrityReport }) {
  const c = useColors();
  const meta = LEVEL[report.summary.level];
  const t = toneColors(c, meta.tone);
  return (
    <View style={{ backgroundColor: t.bg, borderRadius: radius.xl, padding: 18, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <meta.icon size={22} color={t.fg} strokeWidth={2.2} />
        <Text variant="subheading" style={{ color: t.fg }}>
          {meta.label}
        </Text>
      </View>
      <Text variant="body">{report.summary.headline}</Text>
      <Text variant="caption" tone="muted">
        {report.indicators.length} indicator{report.indicators.length === 1 ? "" : "s"} · {report.modelAnalysis ? "includes AI model signals" : "on-device checks"} · {formatDateTime(report.analysedAt)}
      </Text>
    </View>
  );
}

export function IntegrityReportView({ report, sensitive = true }: { report: IntegrityReport; sensitive?: boolean }) {
  const ordered = [...report.indicators].sort((a, b) => rank(b.strength) - rank(a.strength));
  return (
    <View style={{ gap: 16 }}>
      <IntegritySummary report={report} />

      <Callout tone="neutral" icon={Cpu}>
        These are explainable signals, not a verdict. No tool can prove an image is real or fake; use them to describe what you see when you report.
      </Callout>

      <Card padding={0}>
        <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 }}>
          <Text variant="subheading">What we found</Text>
        </View>
        {ordered.map((i, idx) => (
          <View key={i.id}>
            {idx > 0 && <Divider inset={16} />}
            <View style={{ padding: 16, gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <StrengthPill strength={i.strength} />
                <Text variant="label" tone="subtle">
                  {SOURCE_LABEL[i.source]}
                </Text>
              </View>
              <Text variant="bodyStrong">{i.title}</Text>
              {!!i.detail && (
                <Text variant="callout" tone="muted">
                  {i.detail}
                </Text>
              )}
            </View>
          </View>
        ))}
        {!ordered.length && (
          <Text variant="callout" tone="muted" style={{ padding: 16 }}>
            No indicators were found.
          </Text>
        )}
      </Card>

      {!!report.elaBlobKey && (
        <Card>
          <View style={{ gap: 10 }}>
            <Text variant="subheading">Error-level map</Text>
            <Text variant="caption" tone="muted">
              Bright areas recompress differently from the rest of the image, which can happen where something was pasted in or retouched.
            </Text>
            <SensitiveImage blobKey={report.elaBlobKey} alt="Error-level map" sensitive={sensitive} fit="contain" style={{ width: "100%", aspectRatio: 1 }} />
          </View>
        </Card>
      )}

      <Card>
        <Text variant="subheading" style={{ marginBottom: 4 }}>
          File details
        </Text>
        {report.metadata.map((m) => (
          <KeyValue key={m.label} label={m.label} value={m.value} />
        ))}
      </Card>
    </View>
  );
}

function rank(s: string) {
  return { strong: 3, moderate: 2, weak: 1, info: 0 }[s] ?? 0;
}

/* ───────────── Comparison ───────────── */

export function SimilarityMeter({ comparison }: { comparison: ComparisonResult }) {
  const tone = RELATIONSHIP_TONE[comparison.relationship];
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
        <View>
          <Text variant="label" tone="subtle">
            Visual similarity
          </Text>
          <Text variant="display">{percent(comparison.similarity)}</Text>
        </View>
        <RelationshipPill relationship={comparison.relationship} />
      </View>
      <ProgressBar value={comparison.similarity} tone={tone === "neutral" ? "accent" : tone} height={8} />
      <Text variant="callout" tone="muted">
        {RELATIONSHIP_HINT[comparison.relationship]}
      </Text>
    </View>
  );
}

export function CompareView({
  comparison,
  original,
  suspect,
  sensitive = true,
}: {
  comparison: ComparisonResult;
  original: { blobKey?: string; uri?: string; label: string };
  suspect: { blobKey?: string; uri?: string; label: string; evidenceId?: string };
  sensitive?: boolean;
}) {
  const { width } = useWindowDimensions();
  const [view, setView] = useState<"side" | "diff">("side");
  const half = Math.floor((width - GUTTER * 2 - 32 - 10) / 2);
  return (
    <Card>
      <View style={{ gap: 16 }}>
        <SimilarityMeter comparison={comparison} />
        {!!comparison.diffBlobKey && (
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: "side", label: "Side by side" },
              { value: "diff", label: "What changed" },
            ]}
          />
        )}
        {view === "side" || !comparison.diffBlobKey ? (
          <View style={{ flexDirection: "row", gap: 10 }}>
            {[
              { ...original, caption: "Original" },
              { ...suspect, caption: "Suspected" },
            ].map((img) => (
              <View key={img.caption} style={{ width: half, gap: 6 }}>
                <SensitiveImage blobKey={img.blobKey} uri={img.uri} alt={img.label} sensitive={sensitive} style={{ width: half, height: half * 1.25 }} />
                <Text variant="label" tone="muted" align="center">
                  {img.caption}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={{ gap: 6 }}>
            <SensitiveImage blobKey={comparison.diffBlobKey} alt="Difference heatmap" sensitive={sensitive} fit="contain" style={{ width: "100%", aspectRatio: 1 }} />
            <Text variant="caption" tone="muted" align="center">
              Brighter areas changed more between the two images.
            </Text>
          </View>
        )}
        <View>
          <KeyValue label="Exact same file" value={comparison.exactMatch ? "Yes" : "No"} />
          <KeyValue label="Changed area" value={comparison.alignable ? percent(comparison.changedArea) : "Can't align (likely cropped)"} />
          <KeyValue label="pHash distance" value={`${comparison.pHashDistance} / 64`} mono />
          <KeyValue label="dHash distance" value={`${comparison.dHashDistance} / 64`} mono />
        </View>
      </View>
    </Card>
  );
}
