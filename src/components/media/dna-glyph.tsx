import { View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import { hexToBits } from "@/lib/imaging/hash";
import { alpha, useColors } from "@/theme";

/**
 * "Image DNA" — the 64 bits of a perceptual hash drawn as an 8×8 grid.
 * Visually similar images produce visually similar glyphs.
 */
export function DnaGlyph({ hash, size = 64, compareTo, label = "Image DNA pattern" }: { hash?: string; size?: number; compareTo?: string; label?: string }) {
  const c = useColors();
  if (!hash || hash.length !== 16) return <View style={{ width: size, height: size, borderRadius: 6, backgroundColor: c.muted }} />;
  const bits = hexToBits(hash);
  const other = compareTo && compareTo.length === 16 ? hexToBits(compareTo) : undefined;
  const off = alpha(c.accent, 0.12);
  return (
    <Svg width={size} height={size} viewBox="0 0 8 8" accessibilityLabel={label} accessibilityRole="image">
      {bits.map((on, i) => {
        const diff = other ? other[i] !== on : false;
        return (
          <Rect
            key={i}
            x={(i % 8) + 0.08}
            y={Math.floor(i / 8) + 0.08}
            width={0.84}
            height={0.84}
            rx={0.22}
            fill={diff ? c.danger : on ? c.accent : off}
          />
        );
      })}
    </Svg>
  );
}
