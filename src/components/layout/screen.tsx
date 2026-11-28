import type { ReactNode } from "react";
import { Platform, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft, X } from "lucide-react-native";
import { QuickExitButton, SupportButton } from "@/components/safety/safety";
import { Backdrop } from "@/components/ui/backdrop";
import { IconButton } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useRefresh } from "@/lib/use-refresh";
import { GUTTER, alpha, useTheme } from "@/theme";

/** Height of the custom tab bar, excluding the bottom safe area. */
export const TAB_BAR_HEIGHT = 64;

export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + Math.max(insets.bottom, 10) + 24;
}

/* ───────────── Tab root screens ───────────── */

export interface TabScreenProps {
  title?: string;
  subtitle?: string;
  /** Replaces the standard large-title header */
  header?: ReactNode;
  /** Extra actions left of the support / exit buttons */
  actions?: ReactNode;
  children: ReactNode;
  refreshable?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}

export function TabScreen({ title, subtitle, header, actions, children, refreshable = true, contentStyle }: TabScreenProps) {
  const { colors: c } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = useTabBarSpace();
  const { refreshing, onRefresh } = useRefresh();
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Backdrop />
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          refreshable ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.accent} colors={[c.accent]} progressViewOffset={insets.top} /> : undefined
        }
        contentContainerStyle={[{ paddingTop: header ? 0 : insets.top + 8, paddingBottom: bottom, gap: 16 }, contentStyle]}
      >
        {header ?? (
          <View style={{ paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: 4, gap: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8, minHeight: 36 }}>
              {actions}
              <SupportButton />
              <QuickExitButton />
            </View>
            {!!title && (
              <Text variant="display" accessibilityRole="header" style={{ marginTop: 6 }}>
                {title}
              </Text>
            )}
            {!!subtitle && (
              <Text variant="callout" tone="muted">
                {subtitle}
              </Text>
            )}
          </View>
        )}
        <View style={{ paddingHorizontal: GUTTER, gap: 16 }}>{children}</View>
      </ScrollView>
    </View>
  );
}

/* ───────────── Pushed / modal screens ───────────── */

export interface StackHeaderProps {
  title?: string;
  /** Modal screens show a close (X) button instead of back */
  modal?: boolean;
  actions?: ReactNode;
  onBack?: () => void;
  /** Hide the quick-exit button (only for screens that already show one) */
  hideExit?: boolean;
}

export function StackHeader({ title, modal, actions, onBack, hideExit }: StackHeaderProps) {
  const insets = useSafeAreaInsets();
  const back = () => {
    if (onBack) return onBack();
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };
  return (
    <View
      style={{
        // iOS modals are page sheets that already start below the status bar.
        paddingTop: modal && Platform.OS === "ios" ? 10 : insets.top,
        paddingHorizontal: 14,
        paddingBottom: 6,
      }}
    >
      <View style={{ height: 52, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <IconButton icon={modal ? X : ChevronLeft} accessibilityLabel={modal ? "Close" : "Back"} onPress={back} size={44} />
        <View style={{ flex: 1, paddingHorizontal: 4 }}>
          {!!title && (
            <Text variant="subheading" numberOfLines={1} accessibilityRole="header" align="center">
              {title}
            </Text>
          )}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minWidth: 40, justifyContent: "flex-end" }}>
          {actions}
          {!hideExit && <QuickExitButton />}
        </View>
      </View>
    </View>
  );
}

export interface StackScreenProps extends StackHeaderProps {
  children: ReactNode;
  /** Sticky bottom actions */
  footer?: ReactNode;
  /** false → children manage their own scrolling (chat, lists) */
  scroll?: boolean;
  refreshable?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}

export function StackScreen({ children, footer, scroll = true, refreshable, contentStyle, ...header }: StackScreenProps) {
  const { colors: c } = useTheme();
  const insets = useSafeAreaInsets();
  const { refreshing, onRefresh } = useRefresh();
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Backdrop />
      <StackHeader {...header} />
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={refreshable ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.accent} colors={[c.accent]} /> : undefined}
          contentContainerStyle={[{ paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: footer ? 24 : insets.bottom + 32, gap: 16 }, contentStyle]}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
      {!!footer && <FooterBar>{footer}</FooterBar>}
    </View>
  );
}

export function FooterBar({ children }: { children: ReactNode }) {
  const { colors: c } = useTheme();
  const insets = useSafeAreaInsets();
  // Frosted, so the pastel backdrop still shows through behind the actions.
  return (
    <View
      style={{
        paddingHorizontal: GUTTER,
        paddingTop: 12,
        paddingBottom: Math.max(insets.bottom, 14),
        backgroundColor: alpha(c.sheet, 0.9),
        borderTopWidth: StyleSheet.hairlineWidth,
        borderColor: c.border,
        flexDirection: "row",
        gap: 10,
      }}
    >
      {children}
    </View>
  );
}

/** Large page title + intro used at the top of content on stack screens. */
export function PageIntro({ title, body, eyebrow }: { title: string; body?: string; eyebrow?: string }) {
  return (
    <View style={{ gap: 6, marginBottom: 2 }}>
      {!!eyebrow && (
        <Text variant="overline" tone="accent">
          {eyebrow}
        </Text>
      )}
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      {!!body && (
        <Text variant="body" tone="muted">
          {body}
        </Text>
      )}
    </View>
  );
}
