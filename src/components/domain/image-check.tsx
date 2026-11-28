import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { ChevronDown, ChevronUp, EyeOff, type LucideIcon } from "lucide-react-native";
import { MediaImage, useReveal } from "@/components/media/sensitive-image";
import { KeyValue } from "@/components/ui/list";
import { Card, IconTile, Pill, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import type { CheckFaceDto, CheckMetadataFactsDto, CheckSectionDto, CheckSignalDto, ImageCheckReportDto } from "@/lib/api/backend";
import { formatBytes } from "@/lib/files";
import { CONFIDENCE_LABEL, VERDICT, sectionPill, sectionTone } from "@/lib/image-check";
import { alpha, radius, toneColors, useTheme, type Tone } from "@/theme";

const pct = (v: number) => `${Math.round(Math.min(Math.max(v, 0), 1) * 100)}%`;

/* ── overall ── */

export function VerdictCard({ overall }: { overall: ImageCheckReportDto["overall"] }) {
  const { colors: c } = useTheme();
  const v = VERDICT[overall.verdict];
  const t = toneColors(c, v.tone);
  return (
    <Card padding={20} style={{ borderWidth: 1, borderColor: alpha(t.solid, 0.35) }}>
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <Pill tone={v.tone}>{overall.headline}</Pill>
          {!!overall.confidence && (
            <Pill tone="neutral" size="sm">
              {CONFIDENCE_LABEL[overall.confidence]}
            </Pill>
          )}
        </View>
        <Text variant="body">{overall.summary}</Text>
        {overall.reasons.length > 0 && (
          <View style={{ gap: 6 }}>
            <Text variant="label" tone="muted">
              Why
            </Text>
            {overall.reasons.map((r, i) => (
              <View key={`${i}-${r.slice(0, 12)}`} style={{ flexDirection: "row", gap: 8 }}>
                <Text variant="callout" tone="muted">
                  •
                </Text>
                <Text variant="callout" tone="muted" style={{ flex: 1 }}>
                  {r}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </Card>
  );
}

/* ── the image, with the edit heatmap and face boxes ── */

export function CheckedImage({
  uri,
  loading,
  width,
  height,
  heatmapUri,
  faces,
}: {
  uri?: string;
  loading?: boolean;
  width: number;
  height: number;
  heatmapUri?: string;
  faces: CheckFaceDto[];
}) {
  const { colors: c } = useTheme();
  const { hidden, canHide, request, hide, sheet } = useReveal(true);
  const [overlay, setOverlay] = useState(true);
  const aspect = width / Math.max(height, 1);
  // Very tall images: keep the frame at 1:2 and centre an exact-aspect box inside,
  // so the heatmap and face boxes stay aligned with the picture.
  const frame = Math.max(aspect, 0.5);
  const inner = aspect / frame;

  return (
    <View style={{ gap: 8 }}>
      <View style={{ aspectRatio: frame, borderRadius: radius.lg, overflow: "hidden", backgroundColor: c.muted }}>
        <View style={{ width: `${inner * 100}%`, height: "100%", alignSelf: "center" }}>
          {uri ? (
            <MediaImage uri={uri} fit="contain" blurred={hidden} />
          ) : loading ? (
            <Skeleton height={9999} rounded={0} style={StyleSheet.absoluteFill} />
          ) : null}
          {!hidden && overlay && !!heatmapUri && (
            <Image source={{ uri: heatmapUri }} style={StyleSheet.absoluteFill} contentFit="fill" cachePolicy="none" accessibilityLabel="Area the edit check flagged" />
          )}
          {!hidden &&
            overlay &&
            faces.map((f) => {
              const [x, y, w, h] = f.box;
              const tone: Tone = f.band === "high" ? "danger" : f.band === "uncertain" ? "warning" : f.band === "low" ? "success" : "neutral";
              const color = toneColors(c, tone).solid;
              return (
                <View
                  key={f.index}
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: `${(x / width) * 100}%`,
                    top: `${(y / height) * 100}%`,
                    width: `${(w / width) * 100}%`,
                    height: `${(h / height) * 100}%`,
                    borderWidth: 2,
                    borderColor: color,
                    borderRadius: 8,
                  }}
                >
                  <View style={{ position: "absolute", top: -2, left: -2, backgroundColor: color, borderRadius: 6, paddingHorizontal: 5 }}>
                    <Text variant="label" tone="onAccent">
                      {String(f.index)}
                    </Text>
                  </View>
                </View>
              );
            })}
        </View>
        {!!hidden && !!uri && (
          <Pressable
            onPress={request}
            accessibilityRole="button"
            accessibilityLabel="Show the checked image"
            style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", gap: 8 }]}
          >
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: alpha(c.card, 0.85), alignItems: "center", justifyContent: "center" }}>
              <EyeOff size={20} color={c.text} />
            </View>
            <View style={{ alignItems: "center", gap: 2, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: alpha(c.card, 0.85) }}>
              <Text variant="bodyStrong">Hidden for your safety</Text>
              <Text variant="caption" tone="muted">
                Tap to view
              </Text>
            </View>
          </Pressable>
        )}
        {!!canHide && (
          <Pressable
            onPress={hide}
            accessibilityRole="button"
            accessibilityLabel="Hide image"
            hitSlop={8}
            style={{ position: "absolute", top: 10, right: 10, paddingHorizontal: 12, height: 32, borderRadius: 16, justifyContent: "center", backgroundColor: alpha(c.card, 0.9) }}
          >
            <Text variant="label">Hide</Text>
          </Pressable>
        )}
      </View>
      {!hidden && (!!heatmapUri || faces.length > 0) && (
        <Pressable onPress={() => setOverlay((o) => !o)} accessibilityRole="switch" accessibilityState={{ checked: overlay }} hitSlop={6}>
          <Text variant="caption" tone="accent" align="center">
            {overlay ? "Hide highlights" : "Show highlights"}
            {heatmapUri ? " · pink = area the edit check flagged" : ""}
            {faces.length ? " · boxes = faces checked" : ""}
          </Text>
        </Pressable>
      )}
      {sheet}
    </View>
  );
}

/* ── one analysis ── */

/** The score on a strip split into the model's three bands. */
export function ScoreScale({ score, low, high }: { score: number; low: number; high: number }) {
  const { colors: c } = useTheme();
  const zones: { from: number; to: number; tone: Tone }[] = [
    { from: 0, to: low, tone: "success" },
    { from: low, to: high, tone: "warning" },
    { from: high, to: 1, tone: "danger" },
  ];
  return (
    <View style={{ gap: 6 }}>
      <View style={{ height: 10, borderRadius: 5, flexDirection: "row", overflow: "hidden" }}>
        {zones.map((z) => (
          <View key={z.tone} style={{ flex: z.to - z.from, backgroundColor: alpha(toneColors(c, z.tone).solid, 0.28) }} />
        ))}
        <View
          style={{
            position: "absolute",
            left: `${Math.min(Math.max(score, 0), 1) * 100}%`,
            marginLeft: -3,
            top: -1,
            width: 6,
            height: 12,
            borderRadius: 3,
            backgroundColor: c.text,
          }}
        />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text variant="caption" tone="subtle">
          No strong signal
        </Text>
        <Text variant="caption" tone="subtle">
          Unsure
        </Text>
        <Text variant="caption" tone="subtle">
          Signal
        </Text>
      </View>
    </View>
  );
}

function SignalRow({ s }: { s: CheckSignalDto }) {
  const { colors: c } = useTheme();
  const tone: Tone = s.strength === "strong" ? "danger" : s.strength === "moderate" ? "warning" : s.strength === "weak" ? "info" : "neutral";
  return (
    <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: toneColors(c, tone).solid }} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="callout" weight="medium">
          {s.title}
        </Text>
        {!!s.detail && (
          <Text variant="caption" tone="muted">
            {s.detail}
          </Text>
        )}
      </View>
    </View>
  );
}

export function SectionCard({
  icon,
  name,
  section,
  thresholds,
  children,
}: {
  icon: LucideIcon;
  name: string;
  section: CheckSectionDto;
  thresholds?: { low: number; high: number };
  children?: React.ReactNode;
}) {
  const { colors: c } = useTheme();
  const [open, setOpen] = useState(false);
  const tone = sectionTone(section.status, section.band);
  const hasScore = section.score !== null && !!thresholds;
  return (
    <Card padding={18}>
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IconTile icon={icon} tone={tone === "neutral" ? "accent" : tone} size={40} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="label" tone="muted">
              {name}
            </Text>
            <Text variant="bodyStrong">{section.title}</Text>
          </View>
          <Pill tone={tone} size="sm">
            {sectionPill(section.status, section.band)}
          </Pill>
        </View>
        <Text variant="callout">{section.summary}</Text>
        {hasScore && <ScoreScale score={section.score ?? 0} low={thresholds?.low ?? 0.3} high={thresholds?.high ?? 0.8} />}
        {children}
        {section.signals.length > 0 && (
          <View style={{ gap: 10 }}>
            {section.signals.map((s, i) => (
              <SignalRow key={`${s.code}-${i}`} s={s} />
            ))}
          </View>
        )}
        {(section.limitations.length > 0 || !!section.model) && (
          <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={6}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text variant="label" tone="accent">
                {open ? "Hide limits and model" : "Limits and model"}
              </Text>
              {open ? <ChevronUp size={14} color={c.accentText} /> : <ChevronDown size={14} color={c.accentText} />}
            </View>
          </Pressable>
        )}
        {open && (
          <View style={{ gap: 6 }}>
            {section.limitations.map((l) => (
              <Text key={l} variant="caption" tone="muted">
                {`• ${l}`}
              </Text>
            ))}
            {!!section.model && (
              <Text variant="caption" tone="subtle">
                {`Model: ${section.model.name} (${section.model.version}) · licence: ${section.model.licence}`}
                {section.duration_seconds !== null ? ` · ${section.duration_seconds.toFixed(1)} s` : ""}
              </Text>
            )}
          </View>
        )}
      </View>
    </Card>
  );
}

export function FacesList({ faces }: { faces: CheckFaceDto[] }) {
  if (faces.length < 2 && !faces.some((f) => !!f.note)) return null;
  return (
    <View style={{ gap: 6 }}>
      {faces.map((f) => (
        <View key={f.index} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
          <Text variant="callout" tone="muted" style={{ flex: 1 }}>
            {`Face ${f.index}, ${f.position}${f.note ? ` · ${f.note}` : ""}`}
          </Text>
          <Text variant="callout" weight="medium">
            {f.score === null ? "—" : pct(f.score)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const yesNo = (v: boolean) => (v ? "Yes" : "No");

export function MetadataFacts({ facts }: { facts: CheckMetadataFactsDto }) {
  return (
    <View>
      <KeyValue label="File" value={`${facts.format} · ${facts.width}×${facts.height} · ${formatBytes(facts.file_size_bytes)}`} />
      {!!facts.camera && <KeyValue label="Camera" value={facts.camera} />}
      {!!facts.captured_at && <KeyValue label="Taken" value={facts.captured_at} />}
      {!!facts.software && <KeyValue label="Software" value={facts.software} />}
      {!!facts.generator && <KeyValue label="Generator named in file" value={facts.generator} />}
      {!!facts.digital_source_type && <KeyValue label="Digital source type" value={facts.digital_source_type} />}
      {facts.jpeg_quality !== null && <KeyValue label="JPEG quality (estimate)" value={String(facts.jpeg_quality)} />}
      <KeyValue label="EXIF / XMP / Content Credentials" value={`${yesNo(facts.has_exif)} / ${yesNo(facts.has_xmp)} / ${yesNo(facts.has_c2pa)}`} />
      <KeyValue label="Location in file" value={yesNo(facts.gps_present)} />
    </View>
  );
}
