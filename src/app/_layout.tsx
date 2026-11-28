import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationTheme } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
// Per-weight imports, so only these fonts end up in the bundle.
import { Outfit_300Light } from "@expo-google-fonts/outfit/300Light";
import { Outfit_400Regular } from "@expo-google-fonts/outfit/400Regular";
import { Outfit_500Medium } from "@expo-google-fonts/outfit/500Medium";
import { Outfit_600SemiBold } from "@expo-google-fonts/outfit/600SemiBold";
import { Outfit_700Bold } from "@expo-google-fonts/outfit/700Bold";
import { GeistMono_400Regular } from "@expo-google-fonts/geist-mono/400Regular";
import { GeistMono_500Medium } from "@expo-google-fonts/geist-mono/500Medium";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { ProcessingConsentHost } from "@/components/safety/processing-consent";
import { SafetyLayer } from "@/components/safety/safety";
import { Toaster } from "@/components/ui/toaster";
import { checkBackend, useBackendStatus, useBackendUrl, useServerSession } from "@/lib/api/backend";
import { onServerChange, syncWithServer } from "@/lib/api/hybrid";
import { useSession } from "@/lib/session";
import { ThemeProvider, useTheme } from "@/theme";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const modal = { presentation: Platform.OS === "ios" ? ("modal" as const) : ("fullScreenModal" as const), animation: "slide_from_bottom" as const };

function RootNavigator() {
  const { colors: c, scheme } = useTheme();
  const signedIn = !!useSession();
  const backendUrl = useBackendUrl();

  // Probe the FastAPI backend at launch and whenever its address changes.
  useEffect(() => {
    void checkBackend();
  }, [backendUrl]);

  // Sync cases once the server is reachable and signed in, and refresh screens when server data arrives.
  const qc = useQueryClient();
  const online = useBackendStatus().state === "online";
  const serverAccount = useServerSession()?.user.id;
  useEffect(() => onServerChange(() => void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "file" })), [qc]);
  useEffect(() => {
    if (online && signedIn && serverAccount) void syncWithServer({ force: true });
  }, [online, signedIn, serverAccount]);

  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: c.accent, background: c.background, card: c.background, text: c.text, border: c.border, notification: c.danger },
  };

  return (
    <NavigationTheme value={navTheme}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background }, animation: "slide_from_right" }}>
        {/* Explicit redirects: a guard that fails sends people to a real screen, never a bare route group. */}
        <Stack.Protected guard={signedIn} redirectTo="/welcome">
          <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
          <Stack.Screen name="case/new" options={modal} />
          <Stack.Screen name="evidence/add" options={modal} />
          <Stack.Screen name="takedown/new" options={modal} />
          <Stack.Screen name="photo/register" options={modal} />
          <Stack.Screen name="case/[id]/index" />
          <Stack.Screen name="case/[id]/evidence" />
          <Stack.Screen name="case/[id]/lineage" />
          <Stack.Screen name="case/[id]/takedowns" />
          <Stack.Screen name="case/[id]/timeline" />
          <Stack.Screen name="case/[id]/consent" />
          <Stack.Screen name="case/[id]/report" />
          <Stack.Screen name="evidence/[id]" />
          <Stack.Screen name="takedown/[id]" />
          <Stack.Screen name="photo/[id]" />
          <Stack.Screen name="shield/index" />
          <Stack.Screen name="shield/[id]" />
          <Stack.Screen name="ai-consent/index" />
          <Stack.Screen name="ai-consent/gateway" />
          <Stack.Screen name="check" />
          <Stack.Screen name="image-check/index" />
          <Stack.Screen name="image-check/[id]" />
          <Stack.Screen name="reupload" />
          <Stack.Screen name="discovery" />
          <Stack.Screen name="prevention" />
          <Stack.Screen name="ledger" />
          <Stack.Screen name="assistant" />
          <Stack.Screen name="safety" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn} redirectTo="/">
          <Stack.Screen name="(auth)" options={{ animation: "fade" }} />
        </Stack.Protected>
        <Stack.Screen name="support" options={modal} />
        <Stack.Screen name="server" />
        <Stack.Screen name="about" />
      </Stack>
    </NavigationTheme>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Outfit_300Light,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
    GeistMono_400Regular,
    GeistMono_500Medium,
  });
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, retry: 1, refetchOnWindowFocus: false } } }),
  );

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => undefined);
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <View style={{ flex: 1 }}>
            <RootNavigator />
            <Toaster />
            <ProcessingConsentHost />
            <SafetyLayer />
          </View>
        </QueryClientProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
