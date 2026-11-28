import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CircleUserRound, FolderOpen, House, Plus, ShieldCheck, type LucideIcon } from "lucide-react-native";
import { TAB_BAR_HEIGHT } from "@/components/layout/screen";
import { GradientFill } from "@/components/ui/backdrop";
import { Text } from "@/components/ui/text";
import { haptic } from "@/lib/haptics";
import { useDashboard } from "@/lib/queries";
import { alpha, fonts, useTheme } from "@/theme";
import { QuickActionsSheet } from "./quick-actions";

const TABS: Record<string, { label: string; icon: LucideIcon }> = {
  index: { label: "Home", icon: House },
  cases: { label: "Cases", icon: FolderOpen },
  protect: { label: "Protect", icon: ShieldCheck },
  you: { label: "You", icon: CircleUserRound },
};

const FAB = 58;
const HALO = FAB + 20;
/** How far the centre button rises above the bar */
const RAISE = 30;

/** Floating bar: Home · Cases · (+) · Protect · You. Icons only, labels for screen readers. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors: c, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const { data: summary } = useDashboard();

  const badges: Record<string, number> = {
    cases: summary?.followUpsDue.length ?? 0,
    protect: summary?.needsReview ?? 0,
  };

  const items = state.routes.filter((r) => TABS[r.name]);
  const left = items.slice(0, 2);
  const right = items.slice(2);

  const renderTab = (route: (typeof state.routes)[number]) => {
    const meta = TABS[route.name];
    const focused = state.routes[state.index]?.key === route.key;
    const Icon = meta.icon;
    const badge = badges[route.name] ?? 0;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={badge ? `${meta.label}, ${badge} need attention` : meta.label}
        onPress={() => {
          const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) {
            haptic.tap();
            navigateToTab(route.key);
          }
        }}
        style={{ flex: 1, alignItems: "center", justifyContent: "center", height: TAB_BAR_HEIGHT }}
      >
        <View>
          <Icon size={26} color={focused ? c.accent : c.textSubtle} fill={focused ? alpha(c.accent, 0.18) : "transparent"} strokeWidth={focused ? 2 : 1.7} />
          {badge > 0 && (
            <View
              style={{
                position: "absolute",
                top: -5,
                right: -10,
                minWidth: 18,
                height: 18,
                borderRadius: 9,
                paddingHorizontal: 5,
                backgroundColor: c.danger,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 2,
                borderColor: c.tabBar,
              }}
            >
              <Text style={{ color: "#fff", fontFamily: fonts.semibold, fontSize: 10, lineHeight: 12 }}>{badge > 9 ? "9+" : badge}</Text>
            </View>
          )}
        </View>
        <View style={{ marginTop: 6, width: 5, height: 5, borderRadius: 3, backgroundColor: focused ? c.accent : "transparent" }} />
      </Pressable>
    );
  };

  return (
    <>
      {/* Touch-transparent wrapper that is tall enough to contain the raised centre button,
          because Android doesn't deliver touches outside a parent's bounds. */}
      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: RAISE }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 10,
            paddingBottom: Math.max(insets.bottom, 10),
            backgroundColor: c.tabBar,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            borderWidth: scheme === "dark" ? StyleSheet.hairlineWidth : 0,
            borderColor: c.border,
            ...(scheme === "light" ? { shadowColor: c.shadow, shadowOpacity: 0.08, shadowRadius: 24, shadowOffset: { width: 0, height: -6 }, elevation: 16 } : {}),
          }}
        >
          {left.map(renderTab)}
          <View style={{ flex: 1 }} />
          {right.map(renderTab)}
        </View>

        <View pointerEvents="box-none" style={{ position: "absolute", top: 0, left: 0, right: 0, alignItems: "center" }}>
          {/* Soft halo around the centre action */}
          <View
            pointerEvents="none"
            style={{ position: "absolute", top: 0, width: HALO, height: HALO, borderRadius: HALO / 2, backgroundColor: alpha(c.accent, scheme === "dark" ? 0.22 : 0.16) }}
          />
          <Pressable
            onPress={() => {
              haptic.press();
              setOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Quick actions"
            accessibilityHint="Report what happened, check an image, add evidence and more"
            style={({ pressed }) => ({
              marginTop: (HALO - FAB) / 2,
              width: FAB,
              height: FAB,
              borderRadius: FAB / 2,
              alignItems: "center",
              justifyContent: "center",
              transform: [{ scale: pressed ? 0.94 : 1 }],
              shadowColor: c.accent,
              shadowOpacity: scheme === "dark" ? 0.5 : 0.4,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 8 },
              elevation: 10,
            })}
          >
            {({ pressed }) => (
              <>
                <View style={{ position: "absolute", inset: 0, borderRadius: FAB / 2, overflow: "hidden" }}>
                  <GradientFill pressed={pressed} />
                </View>
                <Plus size={28} color={c.onAccent} strokeWidth={2.2} style={{ transform: [{ rotate: open ? "45deg" : "0deg" }] }} />
              </>
            )}
          </Pressable>
        </View>
      </View>
      <QuickActionsSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
