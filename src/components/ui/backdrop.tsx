import { memo, useId } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { accentGradient, useTheme } from "@/theme";

/**
 * The soft pastel wash behind every screen: lavender, peach, sky and lilac
 * light pooling on a pale canvas. Static SVG, so it costs one draw.
 */
export const Backdrop = memo(function Backdrop() {
  const { colors: c, scheme } = useTheme();
  const { width: w, height: h } = useWindowDimensions();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const blobs = [
    { id: "lav", color: c.blobLavender, cx: w * 0.08, cy: h * 0.1, r: w * 0.85 },
    { id: "peach", color: c.blobPeach, cx: w * 1.0, cy: h * 0.32, r: w * 0.7 },
    { id: "sky", color: c.blobSky, cx: w * 0.0, cy: h * 0.72, r: w * 0.8 },
    { id: "lilac", color: c.blobLilac, cx: w * 0.95, cy: h * 1.0, r: w * 0.85 },
  ];
  const strength = scheme === "dark" ? 0.85 : 1;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.background }]}>
      <Svg width={w} height={h}>
        <Defs>
          {blobs.map((b) => (
            <RadialGradient key={b.id} id={`${b.id}${uid}`} cx={b.cx} cy={b.cy} r={b.r} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={b.color} stopOpacity={strength} />
              <Stop offset="0.55" stopColor={b.color} stopOpacity={strength * 0.45} />
              <Stop offset="1" stopColor={b.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {blobs.map((b) => (
          <Rect key={b.id} x={0} y={0} width={w} height={h} fill={`url(#${b.id}${uid})`} />
        ))}
      </Svg>
    </View>
  );
});

/** Fills its parent with the lilac accent gradient (place it first, absolutely). */
export function GradientFill({ borderRadius = 0, pressed }: { borderRadius?: number; pressed?: boolean }) {
  const { colors: c } = useTheme();
  const [from, to] = accentGradient(c);
  return (
    <LinearGradient
      colors={pressed ? [to, to] : [from, to]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      // Behind its siblings on every platform (on web, absolute elements otherwise paint over icons).
      style={[StyleSheet.absoluteFill, { borderRadius, zIndex: -1 }]}
    />
  );
}
