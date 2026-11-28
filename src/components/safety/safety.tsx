import { useEffect, useState } from "react";
import { AppState, Platform, Pressable, StyleSheet, View } from "react-native";
import { Accelerometer } from "expo-sensors";
import { router } from "expo-router";
import { LifeBuoy, LogOut } from "lucide-react-native";
import { IconButton } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { haptic } from "@/lib/haptics";
import { consumeQuickExit, getSafetySettings, quickExit, setCurtain, subscribeCurtain, useSafetySettings } from "@/lib/safety";
import { getSession } from "@/lib/session";
import { radius, shadow, useTheme } from "@/theme";

/** Always-visible way out: covers the screen and opens a neutral website. */
export function QuickExitButton({ variant = "surface" }: { variant?: "surface" | "hero" }) {
  const { colors: c, scheme } = useTheme();
  const hero = variant === "hero";
  return (
    <Pressable
      onPress={() => {
        haptic.press();
        quickExit();
      }}
      accessibilityRole="button"
      accessibilityLabel="Quick exit"
      accessibilityHint="Hides this app straight away and opens a neutral website"
      hitSlop={6}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        height: 44,
        paddingHorizontal: 16,
        borderRadius: radius.full,
        backgroundColor: hero ? (pressed ? "rgba(255,255,255,0.24)" : "rgba(255,255,255,0.14)") : pressed ? c.muted : c.card,
        borderWidth: !hero && scheme === "dark" ? 1 : 0,
        borderColor: c.border,
        ...(hero ? {} : shadow(c, scheme, 1)),
      })}
    >
      <LogOut size={16} color={hero ? "#FFFFFF" : c.text} strokeWidth={2} />
      <Text variant="label" style={{ color: hero ? "#FFFFFF" : c.text, fontSize: 14 }}>
        Exit
      </Text>
    </Pressable>
  );
}

export function SupportButton({ variant = "surface" }: { variant?: "surface" | "hero" }) {
  return (
    <IconButton
      icon={LifeBuoy}
      variant={variant === "hero" ? "hero" : "surface"}
      size={44}
      accessibilityLabel="Support and helplines"
      onPress={() => router.push("/support")}
    />
  );
}

/** Two hard shakes within ~0.8 s. Skipped where there's no accelerometer (web, some tablets). */
function useShakeToExit(enabled: boolean) {
  useEffect(() => {
    if (!enabled || Platform.OS === "web") return;
    let sub: { remove: () => void } | undefined;
    let cancelled = false;
    let peaks: number[] = [];
    Accelerometer.isAvailableAsync()
      .then((available) => {
        if (!available || cancelled) return;
        Accelerometer.setUpdateInterval(80);
        sub = Accelerometer.addListener(({ x, y, z }) => {
          const g = Math.sqrt(x * x + y * y + z * z);
          if (g < 2.6) return;
          const t = Date.now();
          peaks = [...peaks.filter((p) => t - p < 800), t];
          if (peaks.length >= 2 && t - peaks[0] > 120) {
            peaks = [];
            if (AppState.currentState === "active") quickExit();
          }
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [enabled]);
}

/**
 * Mounted once at the root: shake-to-exit, plus the privacy curtain shown
 * during a quick exit and whenever the app is in the app switcher.
 */
export function SafetyLayer() {
  const { colors: c } = useTheme();
  const { shakeToExit } = useSafetySettings();
  const [shown, setShown] = useState(false);

  useShakeToExit(shakeToExit);
  useEffect(() => subscribeCurtain(setShown), []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        // Coming back after a quick exit: start from a neutral screen.
        if (consumeQuickExit()) {
          try {
            router.dismissAll();
          } catch {
            /* nothing to dismiss */
          }
          router.replace(getSession() ? "/" : "/welcome");
        }
        setCurtain(false);
      } else if (getSafetySettings().hideInSwitcher) {
        setCurtain(true);
      }
    });
    return () => sub.remove();
  }, []);

  if (!shown) return null;
  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: c.background, zIndex: 9999 }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
