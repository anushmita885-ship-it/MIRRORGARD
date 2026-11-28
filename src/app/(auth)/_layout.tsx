import { Stack } from "expo-router";
import { useColors } from "@/theme";

/** Signed-out flow. Opening the app signed out lands on the welcome screen. */
export const unstable_settings = { anchor: "welcome" };

export default function AuthLayout() {
  const c = useColors();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background }, animation: "slide_from_right" }}>
      <Stack.Screen name="welcome" options={{ animation: "fade" }} />
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="sign-up" />
      <Stack.Screen name="forgot-password" />
    </Stack>
  );
}
