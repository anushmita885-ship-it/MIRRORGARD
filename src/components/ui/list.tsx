import { Children, Fragment, isValidElement, type ReactNode } from "react";
import { Pressable, Switch, View, type StyleProp, type ViewStyle } from "react-native";
import { ChevronRight, type LucideIcon } from "lucide-react-native";
import { haptic } from "@/lib/haptics";
import { radius, shadow, useTheme, type Tone } from "@/theme";
import { Divider, IconTile } from "./surface";
import { Text } from "./text";

/** A rounded group of rows with hairline dividers, like iOS Settings. */
export function ListGroup({ children, title, footer, style }: { children: ReactNode; title?: string; footer?: string; style?: StyleProp<ViewStyle> }) {
  const { colors: c, scheme } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[{ gap: 8 }, style]}>
      {!!title && (
        <Text variant="overline" tone="subtle" style={{ marginLeft: 4 }}>
          {title}
        </Text>
      )}
      <View
        style={{
          backgroundColor: c.card,
          borderRadius: radius.xl,
          overflow: "hidden",
          borderWidth: scheme === "dark" ? 1 : 0,
          borderColor: c.border,
          ...shadow(c, scheme),
        }}
      >
        {rows.map((row, i) => (
          <Fragment key={row.key ?? i}>
            {i > 0 && <Divider inset={16} />}
            {row}
          </Fragment>
        ))}
      </View>
      {!!footer && (
        <Text variant="caption" tone="subtle" style={{ marginHorizontal: 4 }}>
          {footer}
        </Text>
      )}
    </View>
  );
}

export interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  iconTone?: Tone;
  /** Custom element on the left instead of an icon tile */
  leading?: ReactNode;
  /** Text or element on the right */
  value?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  destructive?: boolean;
  /** Renders a switch on the right */
  toggle?: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean };
  accessibilityHint?: string;
}

export function ListRow({ title, subtitle, icon, iconTone = "accent", leading, value, onPress, chevron, destructive, toggle, accessibilityHint }: ListRowProps) {
  const { colors: c } = useTheme();
  const content = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: subtitle ? 13 : 15, minHeight: 56 }}>
      {leading ?? (icon && <IconTile icon={icon} tone={destructive ? "danger" : iconTone} size={36} />)}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" tone={destructive ? "danger" : "default"} numberOfLines={2}>
          {title}
        </Text>
        {!!subtitle && (
          <Text variant="caption" tone="muted" numberOfLines={3}>
            {subtitle}
          </Text>
        )}
      </View>
      {typeof value === "string" ? (
        <Text variant="callout" tone="muted" numberOfLines={1} style={{ maxWidth: 140 }}>
          {value}
        </Text>
      ) : (
        value
      )}
      {!!toggle && (
        <Switch
          value={toggle.value}
          disabled={toggle.disabled}
          onValueChange={(v) => {
            haptic.tap();
            toggle.onChange(v);
          }}
          trackColor={{ true: c.accent, false: c.mutedStrong }}
          thumbColor="#FFFFFF"
          ios_backgroundColor={c.mutedStrong}
          accessibilityLabel={title}
        />
      )}
      {(chevron ?? (!!onPress && !toggle)) && <ChevronRight size={18} color={c.textSubtle} />}
    </View>
  );
  if (toggle) {
    return (
      <Pressable
        onPress={() => !toggle.disabled && toggle.onChange(!toggle.value)}
        accessibilityRole="switch"
        accessibilityState={{ checked: toggle.value, disabled: toggle.disabled }}
        accessibilityHint={accessibilityHint}
      >
        {content}
      </Pressable>
    );
  }
  if (!onPress) return content;
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => ({ backgroundColor: pressed ? c.muted : "transparent" })}
    >
      {content}
    </Pressable>
  );
}

/** Label / value pairs (metadata tables). */
export function KeyValue({ label, value, mono }: { label: string; value?: ReactNode; mono?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 16, paddingVertical: 9 }}>
      <Text variant="callout" tone="muted">
        {label}
      </Text>
      {typeof value === "string" || typeof value === "number" || value === undefined ? (
        <Text variant="callout" mono={mono} weight={mono ? undefined : "medium"} style={{ flexShrink: 1, textAlign: "right" }} selectable>
          {value ?? "—"}
        </Text>
      ) : (
        value
      )}
    </View>
  );
}
