import { useMemo } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import Svg, { Defs, Marker, Path } from "react-native-svg";
import { DnaGlyph } from "@/components/media/dna-glyph";
import { SensitiveImage } from "@/components/media/sensitive-image";
import { Pill } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import type { LineageEdge, LineageGraph, LineageNode } from "@/lib/api/types";
import { formatDate, percent } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { radius, toneColors, useTheme, type Tone } from "@/theme";
import { RELATIONSHIP_TONE } from "./status";

const ROLE: Record<LineageNode["role"], { label: string; tone: Tone }> = {
  original: { label: "Original", tone: "success" },
  variant: { label: "Variant", tone: "danger" },
  reupload: { label: "Re-upload", tone: "warning" },
};

const EDGE_WORD: Record<LineageEdge["relationship"], string> = {
  exact_copy: "exact copy",
  near_duplicate: "same image",
  modified_variant: "edited",
  possible_relation: "related?",
  unrelated: "",
};

const NODE_W = 136;
const IMG_H = 112;
const NODE_H = IMG_H + 74;
const GAP_X = 72;
const GAP_Y = 18;
const PAD = 4;

function layout(graph: LineageGraph) {
  const incoming = new Map<string, LineageEdge>();
  graph.edges.forEach((e) => incoming.set(e.target, e));
  const depth = new Map<string, number>();
  const depthOf = (id: string, guard = 0): number => {
    if (depth.has(id)) return depth.get(id)!;
    const parent = incoming.get(id);
    const d = parent && guard < 50 ? depthOf(parent.source, guard + 1) + 1 : 0;
    depth.set(id, d);
    return d;
  };
  graph.nodes.forEach((n) => depthOf(n.id));
  const cols = new Map<number, LineageNode[]>();
  graph.nodes.forEach((n) => cols.set(depth.get(n.id)!, [...(cols.get(depth.get(n.id)!) ?? []), n]));
  const tallest = Math.max(1, ...[...cols.values()].map((c) => c.length));
  const placed: { node: LineageNode; x: number; y: number }[] = [];
  cols.forEach((col, d) => {
    const sorted = [...col].sort((a, b) => (a.role === "original" ? -1 : b.role === "original" ? 1 : a.at.localeCompare(b.at)));
    const offset = ((tallest - sorted.length) * (NODE_H + GAP_Y)) / 2;
    sorted.forEach((n, i) => placed.push({ node: n, x: PAD + d * (NODE_W + GAP_X), y: PAD + offset + i * (NODE_H + GAP_Y) }));
  });
  const ncols = Math.max(1, cols.size);
  return {
    placed,
    width: PAD * 2 + ncols * NODE_W + (ncols - 1) * GAP_X,
    height: PAD * 2 + tallest * NODE_H + (tallest - 1) * GAP_Y,
  };
}

/** Image Lineage Map: originals on the left, variants and re-uploads branching to the right. */
export function LineageGraphView({ graph, hashes = {} }: { graph: LineageGraph; hashes?: Record<string, string | undefined> }) {
  const { colors: c, scheme } = useTheme();
  const { placed, width, height } = useMemo(() => layout(graph), [graph]);
  const at = new Map(placed.map((p) => [p.node.id, p]));

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }} style={{ marginHorizontal: -20 }}>
      <View style={{ width, height }}>
        <Svg width={width} height={height} style={{ position: "absolute" }}>
          <Defs>
            <Marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <Path d="M0,0 L10,5 L0,10 z" fill={c.borderStrong} />
            </Marker>
          </Defs>
          {graph.edges.map((e) => {
            const s = at.get(e.source);
            const t = at.get(e.target);
            if (!s || !t) return null;
            const x1 = s.x + NODE_W;
            const y1 = s.y + IMG_H / 2;
            const x2 = t.x - 2;
            const y2 = t.y + IMG_H / 2;
            const mx = (x1 + x2) / 2;
            return (
              <Path
                key={e.id}
                d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`}
                stroke={toneColors(c, RELATIONSHIP_TONE[e.relationship]).solid}
                strokeOpacity={0.55}
                strokeWidth={2}
                strokeDasharray={e.relationship === "possible_relation" ? "5 5" : undefined}
                fill="none"
                markerEnd="url(#arrow)"
              />
            );
          })}
        </Svg>

        {graph.edges.map((e) => {
          const s = at.get(e.source);
          const t = at.get(e.target);
          if (!s || !t) return null;
          const x = (s.x + NODE_W + t.x) / 2;
          const y = (s.y + t.y) / 2 + IMG_H / 2;
          const tone = toneColors(c, RELATIONSHIP_TONE[e.relationship]);
          return (
            <View
              key={`l-${e.id}`}
              style={{
                position: "absolute",
                left: x - 34,
                top: y - 18,
                width: 68,
                alignItems: "center",
                backgroundColor: c.card,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: c.border,
                paddingVertical: 3,
              }}
            >
              <Text variant="label" style={{ color: tone.fg, fontSize: 11 }}>
                {percent(e.similarity)}
              </Text>
              <Text variant="caption" tone="subtle" style={{ fontSize: 10, lineHeight: 12 }}>
                {EDGE_WORD[e.relationship]}
              </Text>
            </View>
          );
        })}

        {placed.map(({ node: n, x, y }) => {
          const role = ROLE[n.role];
          return (
            <Pressable
              key={n.id}
              onPress={() => {
                haptic.tap();
                if (n.refType === "evidence") router.push({ pathname: "/evidence/[id]", params: { id: n.refId } });
                else router.push({ pathname: "/photo/[id]", params: { id: n.refId } });
              }}
              accessibilityRole="button"
              accessibilityLabel={`${role.label}: ${n.label}`}
              style={({ pressed }) => ({
                position: "absolute",
                left: x,
                top: y,
                width: NODE_W,
                height: NODE_H,
                borderRadius: radius.lg,
                backgroundColor: c.card,
                borderWidth: n.role === "original" ? 2 : scheme === "dark" ? 1 : 0,
                borderColor: n.role === "original" ? c.success : c.border,
                overflow: "hidden",
                opacity: pressed ? 0.85 : 1,
              })}
            >
              {n.blobKey ? (
                <SensitiveImage blobKey={n.blobKey} alt={n.label} sensitive={n.sensitive} thumbnail rounded={0} style={{ width: "100%", height: IMG_H }} />
              ) : (
                <View style={{ height: IMG_H, alignItems: "center", justifyContent: "center", backgroundColor: c.muted }}>
                  <DnaGlyph hash={hashes[n.id]} size={56} label="Fingerprint only" />
                </View>
              )}
              <View style={{ padding: 8, gap: 3 }}>
                <Pill tone={role.tone} size="sm">
                  {role.label}
                </Pill>
                <Text variant="caption" weight="semibold" numberOfLines={1}>
                  {n.label}
                </Text>
                <Text variant="caption" tone="subtle" numberOfLines={1} style={{ fontSize: 11, lineHeight: 14 }}>
                  {[n.platform, formatDate(n.at)].filter(Boolean).join(" · ")}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}
