import { forwardRef, useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, TextInput, View, type StyleProp, type TextInputInstance, type TextInputProps, type ViewStyle } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { CalendarDays, Check, Eye, EyeOff, type LucideIcon } from "lucide-react-native";
import { formatDate } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { fonts, radius, shadow, useTheme } from "@/theme";
import { GradientFill } from "./backdrop";
import { Text } from "./text";

/* ───────────── Field wrapper ───────────── */

export function Field({ label, hint, error, children, style }: { label?: string; hint?: string; error?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: 7 }, style]}>
      {!!label && <Text variant="label" tone="muted">{label}</Text>}
      {children}
      {error ? (
        <Text variant="caption" tone="danger">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="subtle">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/* ───────────── Text input ───────────── */

export interface TextFieldProps extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string;
  icon?: LucideIcon;
  /** Shows a show/hide toggle */
  password?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

export const TextField = forwardRef<TextInputInstance, TextFieldProps>(function TextField(
  { label, hint, error, icon: Icon, password, multiline, containerStyle, style, onFocus, onBlur, ...rest },
  ref,
) {
  const { colors: c, scheme } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <Field label={label} hint={hint} error={error} style={containerStyle}>
      <View
        style={{
          flexDirection: "row",
          alignItems: multiline ? "flex-start" : "center",
          gap: 10,
          minHeight: multiline ? 112 : 54,
          paddingHorizontal: 18,
          paddingVertical: multiline ? 14 : 0,
          borderRadius: multiline ? radius.xl : radius.full,
          backgroundColor: c.card,
          borderWidth: 1.5,
          borderColor: error ? c.danger : focused ? c.accent : scheme === "dark" ? c.border : "transparent",
          ...shadow(c, scheme, 1),
        }}
      >
        {!!Icon && <Icon size={18} color={c.textSubtle} style={multiline ? { marginTop: 3 } : undefined} />}
        <TextInput
          ref={ref}
          placeholderTextColor={c.textSubtle}
          selectionColor={c.accent}
          cursorColor={c.accent}
          multiline={multiline}
          secureTextEntry={password ? hidden : rest.secureTextEntry}
          textAlignVertical={multiline ? "top" : "center"}
          accessibilityLabel={label ?? rest.placeholder}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            {
              flex: 1,
              color: c.text,
              fontFamily: fonts.regular,
              fontSize: 16,
              lineHeight: multiline ? 23 : undefined,
              paddingVertical: multiline ? 0 : 14,
              minHeight: multiline ? 88 : undefined,
            },
            style,
          ]}
          {...rest}
        />
        {!!password && (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10} accessibilityRole="button" accessibilityLabel={hidden ? "Show password" : "Hide password"}>
            {hidden ? <Eye size={19} color={c.textSubtle} /> : <EyeOff size={19} color={c.textSubtle} />}
          </Pressable>
        )}
      </View>
    </Field>
  );
});

/* ───────────── Chips ───────────── */

export function Chip({ label, selected, onPress, icon: Icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: LucideIcon }) {
  const { colors: c, scheme } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 18,
        height: 40,
        borderRadius: radius.full,
        backgroundColor: selected ? "transparent" : pressed ? c.muted : c.card,
        borderWidth: scheme === "dark" && !selected ? 1 : 0,
        borderColor: c.border,
      })}
    >
      {!!selected && <GradientFill borderRadius={radius.full} />}
      {selected ? <Check size={15} color={c.onAccent} strokeWidth={2.4} /> : !!Icon && <Icon size={15} color={c.textMuted} />}
      <Text variant="callout" weight="medium" style={{ color: selected ? c.onAccent : c.text }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Wrapping multi-select (or single-select) chip group. */
export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  multiple = true,
  scroll,
}: {
  options: { value: T; label: string }[];
  value: T[];
  onChange: (v: T[]) => void;
  multiple?: boolean;
  /** Single horizontal scrolling row instead of wrapping */
  scroll?: boolean;
}) {
  const chips = options.map((o) => (
    <Chip
      key={o.value}
      label={o.label}
      selected={value.includes(o.value)}
      onPress={() => {
        if (!multiple) onChange([o.value]);
        else onChange(value.includes(o.value) ? value.filter((v) => v !== o.value) : [...value, o.value]);
      }}
    />
  ));
  if (scroll) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }} style={{ marginHorizontal: -20 }}>
        {chips}
      </ScrollView>
    );
  }
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{chips}</View>;
}

/* ───────────── Segmented control ───────────── */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors: c, scheme } = useTheme();
  return (
    <View style={[{ flexDirection: "row", backgroundColor: c.glass, borderRadius: radius.full, padding: 4, gap: 4, borderWidth: 1, borderColor: scheme === "dark" ? c.border : "rgba(255,255,255,0.7)" }, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              haptic.tap();
              onChange(o.value);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{
              flex: 1,
              height: 40,
              borderRadius: radius.full,
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              gap: 6,
              backgroundColor: active ? c.card : "transparent",
              ...(active && scheme === "light"
                ? { shadowColor: c.shadow, shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 }
                : {}),
            }}
          >
            <Text variant="callout" weight={active ? "semibold" : "medium"} tone={active ? "default" : "muted"} numberOfLines={1}>
              {o.label}
            </Text>
            {!!o.count && (
              <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: active ? c.accent : c.mutedStrong, alignItems: "center", justifyContent: "center" }}>
                <Text variant="label" style={{ color: active ? c.onAccent : c.textMuted, fontSize: 11 }}>
                  {o.count}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/* ───────────── Option card (radio / checkbox) ───────────── */

export function OptionCard({
  title,
  hint,
  selected,
  onPress,
  icon: Icon,
  multiple,
}: {
  title: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
  icon?: LucideIcon;
  multiple?: boolean;
}) {
  const { colors: c, scheme } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      accessibilityRole={multiple ? "checkbox" : "radio"}
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 16,
        borderRadius: radius.xl,
        backgroundColor: selected ? c.accentSoft : pressed ? c.muted : c.card,
        borderWidth: 1.5,
        borderColor: selected ? c.accent : scheme === "dark" ? c.border : "transparent",
      })}
    >
      {!!Icon && <Icon size={20} color={selected ? c.accentText : c.textMuted} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{title}</Text>
        {!!hint && (
          <Text variant="caption" tone="muted">
            {hint}
          </Text>
        )}
      </View>
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: multiple ? 7 : 11,
          borderWidth: selected ? 0 : 1.5,
          borderColor: c.borderStrong,
          backgroundColor: selected ? c.accent : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {!!selected && <Check size={14} color={c.onAccent} strokeWidth={3} />}
      </View>
    </Pressable>
  );
}

/** A compact checkbox row (consent ticks, "don't ask again"). */
export function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  const { colors: c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onChange(!checked);
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 4 }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          marginTop: 1,
          borderRadius: 7,
          borderWidth: checked ? 0 : 1.5,
          borderColor: c.borderStrong,
          backgroundColor: checked ? c.accent : c.card,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {!!checked && <Check size={14} color={c.onAccent} strokeWidth={3} />}
      </View>
      <View style={{ flex: 1 }}>{typeof children === "string" ? <Text variant="callout">{children}</Text> : children}</View>
    </Pressable>
  );
}

/* ───────────── Date field ───────────── */

export function DateField({
  label,
  value,
  onChange,
  maximumDate = new Date(),
  minimumDate,
  hint,
}: {
  label: string;
  value: Date;
  onChange: (d: Date) => void;
  maximumDate?: Date;
  minimumDate?: Date;
  hint?: string;
}) {
  const { colors: c, scheme } = useTheme();
  if (Platform.OS === "ios") {
    return (
      <Field label={label} hint={hint}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            minHeight: 54,
            paddingHorizontal: 18,
            borderRadius: radius.full,
            backgroundColor: c.card,
            borderWidth: scheme === "dark" ? 1 : 0,
            borderColor: c.border,
            ...shadow(c, scheme, 1),
          }}
        >
          <CalendarDays size={18} color={c.textSubtle} />
          <DateTimePicker
            value={value}
            mode="date"
            display="compact"
            maximumDate={maximumDate}
            minimumDate={minimumDate}
            accentColor={c.accent}
            themeVariant={scheme}
            onValueChange={(_, d) => onChange(d)}
          />
        </View>
      </Field>
    );
  }
  return (
    <Field label={label} hint={hint}>
      <Pressable
        onPress={() =>
          DateTimePickerAndroid.open({
            value,
            mode: "date",
            maximumDate,
            minimumDate,
            onValueChange: (_, d) => onChange(d),
          })
        }
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatDate(value)}`}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          minHeight: 54,
          paddingHorizontal: 18,
          borderRadius: radius.full,
          backgroundColor: pressed ? c.muted : c.card,
          borderWidth: scheme === "dark" ? 1 : 0,
          borderColor: c.border,
          ...shadow(c, scheme, 1),
        })}
      >
        <CalendarDays size={18} color={c.textSubtle} />
        <Text variant="body">{formatDate(value)}</Text>
      </Pressable>
    </Field>
  );
}
