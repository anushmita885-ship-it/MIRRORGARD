import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CircleCheck, Info, TriangleAlert } from "lucide-react-native";
import { dismiss, subscribeToasts, type ToastItem } from "@/lib/toast";
import { radius, shadow, useTheme } from "@/theme";
import { Text } from "./text";

/** Renders toasts from lib/toast at the top of the screen. Mounted once at the root. */
export function Toaster() {
  const { colors: c, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => subscribeToasts(setItems), []);

  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: insets.top + 8, alignItems: "center", gap: 8, zIndex: 1000 }}>
      {items.map((t) => {
        const Icon = t.kind === "success" ? CircleCheck : t.kind === "error" ? TriangleAlert : Info;
        const tint = t.kind === "success" ? c.success : t.kind === "error" ? c.danger : c.accentText;
        return (
          <Animated.View key={t.id} entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(180)} style={{ width: "92%", maxWidth: 460 }}>
            <Pressable
              onPress={() => dismiss(t.id)}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={{
                flexDirection: "row",
                gap: 12,
                alignItems: "flex-start",
                backgroundColor: c.raised,
                borderRadius: radius.lg,
                paddingHorizontal: 16,
                paddingVertical: 13,
                borderWidth: 1,
                borderColor: c.border,
                ...shadow(c, scheme, 2),
              }}
            >
              <Icon size={20} color={tint} style={{ marginTop: 1 }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{t.title}</Text>
                {!!t.description && (
                  <Text variant="caption" tone="muted">
                    {t.description}
                  </Text>
                )}
              </View>
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
}
