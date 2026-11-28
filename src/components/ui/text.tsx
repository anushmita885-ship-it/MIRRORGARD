import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from "react-native";
import { fonts, type as typeScale, useColors, type TypeVariant } from "@/theme";

export type TextTone =
  | "default"
  | "muted"
  | "subtle"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "hero"
  | "heroMuted"
  | "onAccent";

export interface TextProps extends RNTextProps {
  variant?: TypeVariant;
  tone?: TextTone;
  weight?: "regular" | "medium" | "semibold" | "bold" | "extrabold";
  align?: TextStyle["textAlign"];
  mono?: boolean;
}

export function Text({ variant = "body", tone = "default", weight, align, mono, style, ...rest }: TextProps) {
  const c = useColors();
  const color = {
    default: c.text,
    muted: c.textMuted,
    subtle: c.textSubtle,
    accent: c.accentText,
    success: c.success,
    warning: c.warning,
    danger: c.danger,
    info: c.info,
    hero: c.heroText,
    heroMuted: c.heroMuted,
    onAccent: c.onAccent,
  }[tone];
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[
        typeScale[variant],
        { color },
        weight && { fontFamily: fonts[weight] },
        mono && { fontFamily: fonts.mono },
        align && { textAlign: align },
        style,
      ]}
    />
  );
}
