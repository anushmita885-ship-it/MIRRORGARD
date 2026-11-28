import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { haptic } from "@/lib/haptics";
import { fonts, radius, shadow, useTheme } from "@/theme";
import { GradientFill } from "./backdrop";
import { Text } from "./text";

/**
 * primary  – lilac gradient pill (the main action on a screen)
 * secondary – soft lilac pill
 * neutral  – soft grey pill (like "Discover")
 * outline  – white pill
 * ghost / danger / hero (white pill for dark ink cards)
 */
type Variant = "primary" | "secondary" | "neutral" | "outline" | "ghost" | "danger" | "hero";
type Size = "lg" | "md" | "sm";

export interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  children?: ReactNode;
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  loading?: boolean;
  /** Stretch to the container width */
  block?: boolean;
  style?: StyleProp<ViewStyle>;
}

const HEIGHT: Record<Size, number> = { lg: 54, md: 48, sm: 38 };
const PAD: Record<Size, number> = { lg: 24, md: 20, sm: 16 };
const FONT: Record<Size, number> = { lg: 16, md: 15, sm: 14 };

export function Button({
  children,
  variant = "primary",
  size = "md",
  icon: Icon,
  iconRight: IconRight,
  loading,
  block,
  disabled,
  style,
  onPress,
  ...rest
}: ButtonProps) {
  const { colors: c, scheme } = useTheme();
  const v = {
    primary: { bg: "transparent", pressed: "transparent", fg: c.onAccent },
    secondary: { bg: c.accentSoft, pressed: c.accentSoftStrong, fg: c.accentText },
    neutral: { bg: c.muted, pressed: c.mutedStrong, fg: c.text },
    outline: { bg: c.card, pressed: c.muted, fg: c.text },
    ghost: { bg: "transparent", pressed: c.muted, fg: c.text },
    danger: { bg: c.dangerSoft, pressed: c.dangerSoft, fg: c.danger },
    hero: { bg: "#FFFFFF", pressed: "rgba(255,255,255,0.85)", fg: c.hero },
  }[variant];
  const off = disabled || loading;
  const h = HEIGHT[size];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={(e) => {
        haptic.press();
        onPress?.(e);
      }}
      hitSlop={size === "sm" ? 6 : 0}
      style={({ pressed }) => [
        {
          height: h,
          paddingHorizontal: children ? PAD[size] : 0,
          width: children ? undefined : h,
          borderRadius: radius.full,
          backgroundColor: pressed ? v.pressed : v.bg,
          borderWidth: variant === "outline" ? 1 : 0,
          borderColor: c.border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          alignSelf: block ? "stretch" : "flex-start",
          opacity: off && !loading ? 0.45 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
          ...(variant === "primary" && !off ? { ...shadow(c, scheme, 1), shadowColor: c.accent, shadowOpacity: scheme === "dark" ? 0 : 0.28 } : {}),
          ...(variant === "outline" ? shadow(c, scheme, 1) : {}),
        },
        style,
      ]}
      {...rest}
    >
      {({ pressed }) => (
        <>
          {variant === "primary" && <GradientFill borderRadius={radius.full} pressed={pressed} />}
          {loading ? <ActivityIndicator color={v.fg} size="small" /> : !!Icon && <Icon size={size === "sm" ? 16 : 19} color={v.fg} strokeWidth={2} />}
          {children !== undefined && (
            <Text style={{ color: v.fg, fontFamily: fonts.medium, fontSize: FONT[size], lineHeight: FONT[size] + 4 }} numberOfLines={1}>
              {children}
            </Text>
          )}
          {!!IconRight && !loading && <IconRight size={size === "sm" ? 16 : 18} color={v.fg} strokeWidth={2} />}
        </>
      )}
    </Pressable>
  );
}

export interface IconButtonProps extends Omit<PressableProps, "children" | "style"> {
  icon: LucideIcon;
  accessibilityLabel: string;
  /** surface: white circle (headers) · soft: lilac · ghost · accent: gradient · hero: on dark ink */
  variant?: "surface" | "soft" | "ghost" | "accent" | "hero";
  size?: number;
  badge?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({ icon: Icon, variant = "surface", size = 44, badge, style, onPress, disabled, ...rest }: IconButtonProps) {
  const { colors: c, scheme } = useTheme();
  const v = {
    surface: { bg: c.card, pressed: c.muted, fg: c.text },
    soft: { bg: c.accentSoft, pressed: c.accentSoftStrong, fg: c.accentText },
    ghost: { bg: "transparent", pressed: c.muted, fg: c.text },
    accent: { bg: "transparent", pressed: "transparent", fg: c.onAccent },
    hero: { bg: "rgba(255,255,255,0.14)", pressed: "rgba(255,255,255,0.24)", fg: "#FFFFFF" },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={6}
      disabled={disabled}
      onPress={(e) => {
        haptic.tap();
        onPress?.(e);
      }}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: pressed ? v.pressed : v.bg,
          borderWidth: variant === "surface" && scheme === "dark" ? 1 : 0,
          borderColor: c.border,
          opacity: disabled ? 0.45 : 1,
          ...(variant === "surface" ? shadow(c, scheme, 1) : {}),
        },
        style,
      ]}
      {...rest}
    >
      {({ pressed }) => (
        <>
          {variant === "accent" && (
            <View style={{ position: "absolute", inset: 0, borderRadius: size / 2, overflow: "hidden" }}>
              <GradientFill pressed={pressed} />
            </View>
          )}
          <Icon size={Math.round(size * 0.45)} color={v.fg} strokeWidth={1.9} />
          {!!badge && (
            <View
              style={{
                position: "absolute",
                top: size * 0.2,
                right: size * 0.2,
                width: 9,
                height: 9,
                borderRadius: 5,
                backgroundColor: c.danger,
                borderWidth: 2,
                borderColor: v.bg === "transparent" ? c.background : v.bg,
              }}
            />
          )}
        </>
      )}
    </Pressable>
  );
}
