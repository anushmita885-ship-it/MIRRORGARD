import { Tabs } from "expo-router/js-tabs";
import { TabBar } from "@/components/shell/tab-bar";
import { useTheme } from "@/theme";

/** Home · Cases · (+ quick actions) · Protect · You */
export default function TabsLayout() {
  const { colors: c } = useTheme();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.background } }}>
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="cases" options={{ title: "Cases" }} />
      <Tabs.Screen name="protect" options={{ title: "Protect" }} />
      <Tabs.Screen name="you" options={{ title: "You" }} />
    </Tabs>
  );
}
