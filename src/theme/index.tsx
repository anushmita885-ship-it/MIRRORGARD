import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { kv } from "@/lib/storage";
import { palette, type Palette } from "./tokens";

export * from "./tokens";

export type ThemePreference = "light" | "dark" | "system";

const KEY = "mg.theme.v1";
const subscribe = (cb: () => void) => kv.subscribe(KEY, cb);
const read = () => (kv.get(KEY) as ThemePreference | null) ?? "system";

export function setThemePreference(p: ThemePreference) {
  kv.set(KEY, p);
}

interface ThemeValue {
  colors: Palette;
  scheme: "light" | "dark";
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const preference = useSyncExternalStore(subscribe, read, read);
  const scheme = preference === "system" ? (system === "dark" ? "dark" : "light") : preference;
  const value = useMemo<ThemeValue>(
    () => ({ colors: palette[scheme], scheme, preference, setPreference: setThemePreference }),
    [scheme, preference],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}

export const useColors = () => useTheme().colors;
