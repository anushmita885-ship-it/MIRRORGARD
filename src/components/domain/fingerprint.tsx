import { Pressable, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Copy } from "lucide-react-native";
import { DnaGlyph } from "@/components/media/dna-glyph";
import { Card } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import type { Fingerprint } from "@/lib/api/types";
import { haptic } from "@/lib/haptics";
import { toast } from "@/lib/toast";
import { radius, useColors } from "@/theme";

export function CopyValue({ label, value, display }: { label: string; value: string; display?: string }) {
  const c = useColors();
  return (
    <Pressable
      onPress={async () => {
        await Clipboard.setStringAsync(value);
        haptic.success();
        toast.success(`${label} copied`);
      }}
      accessibilityRole="button"
      accessibilityLabel={`Copy ${label}`}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: radius.md,
        backgroundColor: pressed ? c.mutedStrong : c.muted,
      })}
    >
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="label" tone="subtle">
          {label}
        </Text>
        <Text variant="mono" numberOfLines={1} ellipsizeMode="middle">
          {display ?? value}
        </Text>
      </View>
      <Copy size={16} color={c.textSubtle} />
    </Pressable>
  );
}

/** Image DNA card: the visual glyph plus the exact and perceptual hashes. */
export function FingerprintCard({ fp, compareTo, title = "Image DNA" }: { fp: Fingerprint; compareTo?: string; title?: string }) {
  return (
    <Card>
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
          <DnaGlyph hash={fp.pHash} compareTo={compareTo} size={76} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="subheading">{title}</Text>
            <Text variant="caption" tone="muted">
              {compareTo
                ? "Red squares differ from the original's pattern."
                : "A visual fingerprint. Resized or recompressed copies keep a very similar pattern."}
            </Text>
            {!!fp.width && fp.height ? (
              <Text variant="caption" tone="subtle">
                {fp.width} × {fp.height} px{fp.keyframes ? ` · ${fp.keyframes.length} keyframes` : ""}
              </Text>
            ) : null}
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <CopyValue label="SHA-256 (exact file)" value={fp.sha256} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <CopyValue label="pHash" value={fp.pHash} />
            </View>
            <View style={{ flex: 1 }}>
              <CopyValue label="dHash" value={fp.dHash} />
            </View>
          </View>
        </View>
      </View>
    </Card>
  );
}
