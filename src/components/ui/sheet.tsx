import { useEffect, useRef, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { radius, useTheme } from "@/theme";
import { IconButton } from "./button";
import { Text } from "./text";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  /** Sticky footer (actions) */
  footer?: ReactNode;
  /** Max height as a fraction of the screen */
  maxHeight?: number;
  /** Disable scroll (for very short sheets) */
  scroll?: boolean;
  /**
   * Called once the sheet has finished closing and its modal is gone. On iOS,
   * open system screens (photo picker, share sheet) from here, not from the
   * button that closed the sheet: presenting them while the sheet's modal is
   * still on screen can leave an invisible modal that blocks every tap.
   */
  onClosed?: () => void;
}

/** Bottom sheet built on Modal + Reanimated. Tap the backdrop or X to close. */
export function Sheet({ open, onClose, title, description, children, footer, maxHeight = 0.9, scroll = true, onClosed }: SheetProps) {
  const { colors: c } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(open);
  const progress = useSharedValue(0);
  // Mount as soon as it opens; unmount after the closing animation.
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open) {
      progress.value = withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) });
    } else if (mounted) {
      progress.value = withTiming(0, { duration: 200, easing: Easing.in(Easing.cubic) }, (done) => {
        if (done) runOnJS(setMounted)(false);
      });
    }
  }, [open, mounted, progress]);

  // Runs after the commit that removed the <Modal>.
  const wasMounted = useRef(mounted);
  useEffect(() => {
    if (wasMounted.current && !mounted) onClosed?.();
    wasMounted.current = mounted;
  }, [mounted, onClosed]);

  const backdrop = useAnimatedStyle(() => ({ opacity: progress.value }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * 600 }] }));

  if (!mounted) return null;

  const Body = scroll ? ScrollView : View;

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, justifyContent: "flex-end" }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }, backdrop]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            {
              maxHeight: height * maxHeight,
              backgroundColor: c.sheet,
              borderTopLeftRadius: radius["2xl"],
              borderTopRightRadius: radius["2xl"],
              paddingBottom: footer ? 0 : Math.max(insets.bottom, 16),
              overflow: "hidden",
            },
            panel,
          ]}
        >
          <View style={{ alignItems: "center", paddingTop: 8 }}>
            <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: c.mutedStrong }} />
          </View>
          {(title || description) && (
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 6 }}>
              <View style={{ flex: 1, gap: 4 }}>
                {!!title && (
                  <Text variant="heading" accessibilityRole="header">
                    {title}
                  </Text>
                )}
                {!!description && (
                  <Text variant="callout" tone="muted">
                    {description}
                  </Text>
                )}
              </View>
              <IconButton icon={X} accessibilityLabel="Close" onPress={onClose} size={36} variant="ghost" style={{ marginTop: -4, marginRight: -8 }} />
            </View>
          )}
          <Body
            {...(scroll
              ? { contentContainerStyle: { padding: 20, paddingTop: 12, gap: 14 }, keyboardShouldPersistTaps: "handled" as const, bounces: false }
              : { style: { padding: 20, paddingTop: 12, gap: 14 } })}
          >
            {children}
          </Body>
          {!!footer && (
            <View
              style={{
                paddingHorizontal: 20,
                paddingTop: 12,
                paddingBottom: Math.max(insets.bottom, 16),
                borderTopWidth: StyleSheet.hairlineWidth,
                borderColor: c.border,
                gap: 10,
              }}
            >
              {footer}
            </View>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
