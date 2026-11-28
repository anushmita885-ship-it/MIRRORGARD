import { useEffect, type ReactNode } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import type { LucideIcon } from "lucide-react-native";
import { haptic } from "@/lib/haptics";
import { radius, shadow, toneColors, useTheme, type Tone } from "@/theme";
import { Text } from "./text";

/* ───────────── Card ───────────── */

export interface CardProps {
  children?: ReactNode;
  onPress?: () => void;
  padding?: number;
  style?: StyleProp<ViewStyle>;
  /** Flat cards have no shadow (use inside other cards / dense lists) */
  flat?: boolean;
  tone?: "default" | "muted" | "accent";
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

export function Card({ children, onPress, padding = 18, style, flat, tone = "default", accessibilityLabel, accessibilityHint }: CardProps) {
  const { colors: c, scheme } = useTheme();
  // "muted" is a frosted panel that lets the pastel backdrop show through.
  const bg = tone === "muted" ? c.glass : tone === "accent" ? c.accentSoft : c.card;
  const base: ViewStyle = {
    backgroundColor: bg,
    borderRadius: radius.xl,
    padding,
    borderWidth: scheme === "dark" && tone === "default" ? 1 : 0,
    borderColor: c.border,
    ...(flat || tone !== "default" ? {} : shadow(c, scheme)),
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [base, { transform: [{ scale: pressed ? 0.985 : 1 }], opacity: pressed ? 0.94 : 1 }, style]}
    >
      {children}
    </Pressable>
  );
}

/* ───────────── Pill ───────────── */

export function Pill({
  children,
  tone = "neutral",
  icon: Icon,
  size = "md",
  dot,
  style,
}: {
  children: ReactNode;
  tone?: Tone;
  icon?: LucideIcon;
  size?: "sm" | "md";
  dot?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors: c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 5,
          alignSelf: "flex-start",
          backgroundColor: t.bg,
          borderRadius: radius.full,
          paddingHorizontal: size === "sm" ? 8 : 10,
          paddingVertical: size === "sm" ? 2 : 4,
        },
        style,
      ]}
    >
      {!!dot && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.solid }} />}
      {!!Icon && <Icon size={size === "sm" ? 12 : 13} color={t.fg} strokeWidth={2.3} />}
      <Text variant="label" style={{ color: t.fg, fontSize: size === "sm" ? 11 : 12 }} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

/* ───────────── Icon tile ───────────── */

export function IconTile({ icon: Icon, tone = "accent", size = 40, style }: { icon: LucideIcon; tone?: Tone; size?: number; style?: StyleProp<ViewStyle> }) {
  const { colors: c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: size / 2, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" },
        style,
      ]}
    >
      <Icon size={Math.round(size * 0.46)} color={t.fg} strokeWidth={1.9} />
    </View>
  );
}

/* ───────────── Section header ───────────── */

export function SectionHeader({
  title,
  action,
  onAction,
  style,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 }, style]}>
      <Text variant="subheading" accessibilityRole="header">
        {title}
      </Text>
      {!!action && onAction && (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
          <Text variant="callout" tone="accent" weight="semibold">
            {action}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

/* ───────────── Empty state ───────────── */

export function EmptyState({
  icon,
  title,
  body,
  action,
  tone = "accent",
  style,
}: {
  icon: LucideIcon;
  title: string;
  body?: string;
  action?: ReactNode;
  tone?: Tone;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ alignItems: "center", paddingVertical: 32, paddingHorizontal: 12, gap: 10 }, style]}>
      <IconTile icon={icon} tone={tone} size={60} />
      <Text variant="subheading" align="center" style={{ marginTop: 6 }}>
        {title}
      </Text>
      {!!body && (
        <Text variant="callout" tone="muted" align="center" style={{ maxWidth: 320 }}>
          {body}
        </Text>
      )}
      {!!action && <View style={{ marginTop: 8 }}>{action}</View>}
    </View>
  );
}

/* ───────────── Skeleton ───────────── */

export function Skeleton({ height = 16, width, style, rounded = radius.md }: { height?: number; width?: number | `${number}%`; style?: StyleProp<ViewStyle>; rounded?: number }) {
  const { colors: c } = useTheme();
  const o = useSharedValue(0.55);
  useEffect(() => {
    o.value = withRepeat(withTiming(1, { duration: 750 }), -1, true);
  }, [o]);
  const anim = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ height, width: width ?? "100%", borderRadius: rounded, backgroundColor: c.mutedStrong }, anim, style]} />;
}

/* ───────────── Divider ───────────── */

export function Divider({ inset = 0, style }: { inset?: number; style?: StyleProp<ViewStyle> }) {
  const { colors: c } = useTheme();
  return <View style={[{ height: 1, backgroundColor: c.border, marginLeft: inset }, style]} />;
}

/* ───────────── Progress ───────────── */

export function ProgressBar({ value, tone = "accent", height = 6 }: { value: number; tone?: Tone; height?: number }) {
  const { colors: c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <View
      style={{ height, borderRadius: height, backgroundColor: c.muted, overflow: "hidden" }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
    >
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: "100%", borderRadius: height, backgroundColor: t.solid }} />
    </View>
  );
}

/* ───────────── Callout ───────────── */

/** Strings, numbers, or a mix of them, which must be wrapped in <Text> on native. */
function isTextOnly(node: ReactNode): boolean {
  if (typeof node === "string" || typeof node === "number") return true;
  return Array.isArray(node) && node.length > 0 && node.every((n) => typeof n === "string" || typeof n === "number");
}

export function Callout({
  icon: Icon,
  title,
  children,
  tone = "info",
  style,
}: {
  icon?: LucideIcon;
  title?: string;
  children?: ReactNode;
  tone?: Tone;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors: c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <View style={[{ flexDirection: "row", gap: 12, backgroundColor: t.bg, borderRadius: radius.lg, padding: 14 }, style]}>
      {!!Icon && <Icon size={19} color={t.fg} strokeWidth={2.1} style={{ marginTop: 1 }} />}
      <View style={{ flex: 1, gap: 3 }}>
        {!!title && (
          <Text variant="bodyStrong" style={{ color: t.fg === c.textMuted ? c.text : t.fg }}>
            {title}
          </Text>
        )}
        {isTextOnly(children) ? (
          <Text variant="callout" tone="muted">
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}
