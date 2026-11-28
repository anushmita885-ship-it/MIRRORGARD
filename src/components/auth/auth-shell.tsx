import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Server, Smartphone } from "lucide-react-native";
import { StackHeader } from "@/components/layout/screen";
import { Backdrop } from "@/components/ui/backdrop";
import { Text } from "@/components/ui/text";
import { isLive, useBackendStatus } from "@/lib/api/backend";
import { GUTTER, useColors } from "@/theme";

/** Where the account lives — the server once it has auth endpoints, otherwise this phone. */
export function AccountLocation() {
  const c = useColors();
  const status = useBackendStatus();
  const server = status.state === "online" && isLive("POST", "/auth/login");
  const Icon = server ? Server : Smartphone;
  return (
    <Pressable
      onPress={() => router.push("/server")}
      accessibilityRole="button"
      accessibilityHint="Opens server connection settings"
      hitSlop={8}
      style={{ flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "center" }}
    >
      <Icon size={14} color={c.textSubtle} />
      <Text variant="caption" tone="subtle">
        {server ? "Signing in with your MIRRORGARD server" : "Your account and data stay on this phone"}
      </Text>
    </Pressable>
  );
}

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Backdrop />
      <StackHeader />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: insets.bottom + 24, gap: 24, flexGrow: 1 }}>
          <View style={{ gap: 8 }}>
            <Text variant="title" accessibilityRole="header">
              {title}
            </Text>
            {!!subtitle && (
              <Text variant="body" tone="muted">
                {subtitle}
              </Text>
            )}
          </View>
          <View style={{ gap: 16 }}>{children}</View>
          <View style={{ flex: 1 }} />
          {footer}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
