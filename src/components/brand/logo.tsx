import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Text } from "@/components/ui/text";
import { useColors } from "@/theme";

/** A shield split down the middle — one half solid, one half outlined: the image and its mirror. */
export function LogoMark({ size = 32, color, inverse }: { size?: number; color?: string; inverse?: boolean }) {
  const c = useColors();
  const fill = color ?? (inverse ? "#FFFFFF" : c.accent);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityLabel="MIRRORGARD">
      <Path d="M12 2.6 19.6 5.5v6c0 4.8-3.2 8.3-7.6 9.9C7.6 19.8 4.4 16.3 4.4 11.5v-6L12 2.6Z" stroke={fill} strokeWidth={1.7} strokeLinejoin="round" />
      <Path d="M12 2.6 4.4 5.5v6c0 4.8 3.2 8.3 7.6 9.9V2.6Z" fill={fill} />
    </Svg>
  );
}

export function Wordmark({ inverse }: { inverse?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <LogoMark size={26} inverse={inverse} />
      <Text variant="subheading" weight="extrabold" tone={inverse ? "hero" : "default"} style={{ letterSpacing: 1.2 }}>
        MIRRORGARD
      </Text>
    </View>
  );
}
