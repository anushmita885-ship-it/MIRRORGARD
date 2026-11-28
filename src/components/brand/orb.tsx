import { useId } from "react";
import { View } from "react-native";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, RadialGradient, Stop } from "react-native-svg";

/**
 * A glassy, iridescent orb — the app's calm focal point (welcome, support,
 * assistant). Pure SVG: a lilac sphere with pink and sky reflections, a soft
 * highlight and an outer glow.
 */
export function Orb({ size = 200, glow = true }: { size?: number; glow?: boolean }) {
  const s = size;
  const r = s * 0.34;
  const c = s / 2;
  const u = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = (name: string) => `${name}${u}`;
  return (
    <View style={{ width: s, height: s }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={s} height={s} viewBox={`0 0 ${s} ${s}`}>
        <Defs>
          <RadialGradient id={id("orbGlow")} cx={c} cy={c} r={s / 2} gradientUnits="userSpaceOnUse">
            <Stop offset="0.55" stopColor="#B892F5" stopOpacity={0.35} />
            <Stop offset="1" stopColor="#B892F5" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={id("orbBase")} cx={c - r * 0.35} cy={c - r * 0.4} r={r * 1.45} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.3" stopColor="#EADFFF" />
            <Stop offset="0.7" stopColor="#B997F6" />
            <Stop offset="1" stopColor="#7E55DA" />
          </RadialGradient>
          <RadialGradient id={id("orbPink")} cx={c + r * 0.55} cy={c + r * 0.45} r={r * 0.85} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFB8DA" stopOpacity={0.85} />
            <Stop offset="1" stopColor="#FFB8DA" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={id("orbSky")} cx={c - r * 0.65} cy={c + r * 0.35} r={r * 0.8} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#9FD0FF" stopOpacity={0.8} />
            <Stop offset="1" stopColor="#9FD0FF" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={id("orbShine")} cx={c - r * 0.38} cy={c - r * 0.48} r={r * 0.5} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
          <ClipPath id={id("orbClip")}>
            <Circle cx={c} cy={c} r={r} />
          </ClipPath>
        </Defs>
        {glow && <Circle cx={c} cy={c} r={s / 2} fill={`url(#${id("orbGlow")})`} />}
        <Circle cx={c} cy={c} r={r} fill={`url(#${id("orbBase")})`} />
        <G clipPath={`url(#${id("orbClip")})`}>
          <Circle cx={c} cy={c} r={r} fill={`url(#${id("orbPink")})`} />
          <Circle cx={c} cy={c} r={r} fill={`url(#${id("orbSky")})`} />
          <Ellipse cx={c + r * 0.1} cy={c + r * 0.05} rx={r * 1.1} ry={r * 0.28} fill="#FFFFFF" opacity={0.16} transform={`rotate(-28 ${c} ${c})`} />
          <Ellipse cx={c - r * 0.05} cy={c + r * 0.45} rx={r * 0.95} ry={r * 0.18} fill="#FFFFFF" opacity={0.12} transform={`rotate(-18 ${c} ${c})`} />
          <Circle cx={c} cy={c} r={r} fill={`url(#${id("orbShine")})`} />
        </G>
        <Circle cx={c} cy={c} r={r - 0.75} fill="none" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={1.5} />
      </Svg>
    </View>
  );
}
