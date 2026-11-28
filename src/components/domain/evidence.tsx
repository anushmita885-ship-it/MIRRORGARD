import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { FileText, Link2, MessageSquareWarning, ScanSearch, Video, type LucideIcon } from "lucide-react-native";
import { SensitiveImage } from "@/components/media/sensitive-image";
import { Pill } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import type { EvidenceItem, EvidenceKind } from "@/lib/api/types";
import { EVIDENCE_KIND_LABEL, formatDate } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { radius, toneColors, useTheme, type Tone } from "@/theme";

export const KIND_TONE: Record<EvidenceKind, Tone> = {
  original: "success",
  suspected: "danger",
  screenshot: "info",
  message: "warning",
  video: "accent",
  url: "neutral",
  document: "neutral",
};

const KIND_ICON: Partial<Record<EvidenceKind, LucideIcon>> = {
  url: Link2,
  message: MessageSquareWarning,
  video: Video,
  document: FileText,
};

/** Square tile for evidence grids. */
export function EvidenceTile({ item, width }: { item: EvidenceItem; width: number }) {
  const { colors: c } = useTheme();
  const Icon = KIND_ICON[item.kind] ?? FileText;
  const tone = toneColors(c, KIND_TONE[item.kind]);
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        router.push({ pathname: "/evidence/[id]", params: { id: item.id } });
      }}
      accessibilityRole="button"
      accessibilityLabel={`${EVIDENCE_KIND_LABEL[item.kind]}: ${item.label}`}
      style={({ pressed }) => ({ width, gap: 8, opacity: pressed ? 0.85 : 1 })}
    >
      <View>
        {item.blobKey ? (
          <SensitiveImage blobKey={item.blobKey} alt={item.label} sensitive={item.sensitive} thumbnail style={{ width, height: width }} rounded={radius.lg} />
        ) : (
          <View style={{ width, height: width, borderRadius: radius.lg, backgroundColor: tone.bg, alignItems: "center", justifyContent: "center" }}>
            <Icon size={width * 0.24} color={tone.fg} />
          </View>
        )}
        <View style={{ position: "absolute", left: 8, top: 8 }}>
          <Pill tone={KIND_TONE[item.kind]} size="sm" style={{ backgroundColor: c.card }}>
            {EVIDENCE_KIND_LABEL[item.kind]}
          </Pill>
        </View>
        {!!item.integrity && (
          <View style={{ position: "absolute", right: 8, bottom: 8, width: 26, height: 26, borderRadius: 13, backgroundColor: c.card, alignItems: "center", justifyContent: "center" }}>
            <ScanSearch size={14} color={c.accentText} />
          </View>
        )}
      </View>
      <View style={{ gap: 1, paddingHorizontal: 2 }}>
        <Text variant="callout" weight="semibold" numberOfLines={1}>
          {item.label}
        </Text>
        <Text variant="caption" tone="subtle" numberOfLines={1}>
          {[item.sourcePlatform, formatDate(item.capturedAt ?? item.addedAt)].filter(Boolean).join(" · ")}
        </Text>
      </View>
    </Pressable>
  );
}

/** Two-column grid of evidence tiles. */
export function EvidenceGrid({ items, width }: { items: EvidenceItem[]; width: number }) {
  const gap = 12;
  const tile = Math.floor((width - gap) / 2);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap, rowGap: 18 }}>
      {items.map((e) => (
        <EvidenceTile key={e.id} item={e} width={tile} />
      ))}
    </View>
  );
}
