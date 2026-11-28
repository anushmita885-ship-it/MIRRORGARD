/**
 * MIRRORGARD app design tokens — "soft pastel glass".
 *
 * A pale lavender canvas washed with pastel light (lavender, peach, sky), white
 * rounded cards, round icon bubbles and a lilac gradient accent. Status colours
 * stay soft and always sit on a tint. The app intentionally has its own look;
 * it does not mirror the website's monochrome tokens.
 */
export const palette = {
  light: {
    background: "#F4F0FA",
    card: "#FFFFFF",
    raised: "#FFFFFF",
    sheet: "#F8F5FD",
    glass: "rgba(255,255,255,0.62)",
    muted: "#F1EDF7",
    mutedStrong: "#E7E1F1",
    text: "#1B1726",
    textMuted: "#6E697D",
    textSubtle: "#A09BAD",
    border: "#EEE9F5",
    borderStrong: "#DDD6E9",

    accent: "#9B6EEA",
    accentPressed: "#8A5BDE",
    accentText: "#7A4ED6",
    accentSoft: "#F1EAFD",
    accentSoftStrong: "#E5D9FB",
    onAccent: "#FFFFFF",
    gradientFrom: "#C4A2F8",
    gradientTo: "#9363E5",

    /* Dark "ink" cards used sparingly for contrast, like a voice-note bubble */
    hero: "#1E1B2A",
    heroText: "#FFFFFF",
    heroMuted: "rgba(255,255,255,0.68)",

    /* Pastel light behind everything */
    blobLavender: "#E3D3FD",
    blobPeach: "#FCE0DA",
    blobSky: "#D8E4FC",
    blobLilac: "#EEDCFB",

    success: "#1F9468",
    successSoft: "#E3F5EC",
    warning: "#BC7410",
    warningSoft: "#FDF1DE",
    danger: "#D0435C",
    dangerSoft: "#FCE8EC",
    info: "#3B78CC",
    infoSoft: "#E6EFFC",

    overlay: "rgba(40,28,72,0.30)",
    shadow: "#5B3FA8",
    tabBar: "#FFFFFF",
  },
  dark: {
    background: "#110E19",
    card: "#1C1827",
    raised: "#241F31",
    sheet: "#17131F",
    glass: "rgba(255,255,255,0.05)",
    muted: "#25202F",
    mutedStrong: "#2F2940",
    text: "#F4F1FA",
    textMuted: "#ADA6BD",
    textSubtle: "#7E778F",
    border: "#2B2638",
    borderStrong: "#3A3449",

    accent: "#A27BF0",
    accentPressed: "#9068E6",
    accentText: "#C4AAFF",
    accentSoft: "#2A2240",
    accentSoftStrong: "#352A55",
    onAccent: "#FFFFFF",
    gradientFrom: "#B795F6",
    gradientTo: "#8256DE",

    hero: "#2A2245",
    heroText: "#FFFFFF",
    heroMuted: "rgba(255,255,255,0.7)",

    blobLavender: "#2B1F52",
    blobPeach: "#3A1D34",
    blobSky: "#152645",
    blobLilac: "#2A1E47",

    success: "#4CC792",
    successSoft: "#14291F",
    warning: "#F0AE4B",
    warningSoft: "#2E2311",
    danger: "#F27689",
    dangerSoft: "#33161C",
    info: "#6FAAF0",
    infoSoft: "#13233A",

    overlay: "rgba(0,0,0,0.55)",
    shadow: "#000000",
    tabBar: "#1C1827",
  },
} as const;

export type Palette = { [K in keyof typeof palette.light]: string };
export type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

/** Foreground + soft background for each semantic tone. */
export function toneColors(c: Palette, tone: Tone) {
  switch (tone) {
    case "accent":
      return { fg: c.accentText, bg: c.accentSoft, solid: c.accent };
    case "success":
      return { fg: c.success, bg: c.successSoft, solid: c.success };
    case "warning":
      return { fg: c.warning, bg: c.warningSoft, solid: c.warning };
    case "danger":
      return { fg: c.danger, bg: c.dangerSoft, solid: c.danger };
    case "info":
      return { fg: c.info, bg: c.infoSoft, solid: c.info };
    default:
      return { fg: c.textMuted, bg: c.muted, solid: c.textMuted };
  }
}

/** The lilac accent gradient (buttons, selected chips, the centre action). */
export const accentGradient = (c: Palette) => [c.gradientFrom, c.gradientTo] as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, "2xl": 24, "3xl": 32, "4xl": 40 } as const;

/** Horizontal screen padding */
export const GUTTER = 20;

export const radius = { sm: 10, md: 14, lg: 18, xl: 24, "2xl": 30, full: 999 } as const;

export const fonts = {
  light: "Outfit_300Light",
  regular: "Outfit_400Regular",
  medium: "Outfit_500Medium",
  semibold: "Outfit_600SemiBold",
  bold: "Outfit_700Bold",
  extrabold: "Outfit_700Bold",
  mono: "GeistMono_400Regular",
  monoMedium: "GeistMono_500Medium",
} as const;

export const type = {
  display: { fontSize: 30, lineHeight: 37, fontFamily: fonts.medium, letterSpacing: -0.4 },
  title: { fontSize: 25, lineHeight: 31, fontFamily: fonts.medium, letterSpacing: -0.3 },
  heading: { fontSize: 20, lineHeight: 26, fontFamily: fonts.medium, letterSpacing: -0.2 },
  subheading: { fontSize: 17, lineHeight: 23, fontFamily: fonts.medium },
  body: { fontSize: 15, lineHeight: 22, fontFamily: fonts.regular },
  bodyStrong: { fontSize: 15, lineHeight: 21, fontFamily: fonts.medium },
  callout: { fontSize: 14, lineHeight: 20, fontFamily: fonts.regular },
  caption: { fontSize: 13, lineHeight: 18, fontFamily: fonts.regular },
  label: { fontSize: 12, lineHeight: 16, fontFamily: fonts.medium, letterSpacing: 0.1 },
  overline: { fontSize: 11, lineHeight: 14, fontFamily: fonts.semibold, letterSpacing: 0.9, textTransform: "uppercase" as const },
  mono: { fontSize: 12, lineHeight: 17, fontFamily: fonts.mono },
} as const;

export type TypeVariant = keyof typeof type;

/** #rrggbb → rgba() with the given alpha */
export function alpha(hex: string, a: number) {
  const h = hex.replace("#", "").slice(0, 6);
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

/** Soft, lavender-tinted shadow (light theme only; dark theme relies on borders). */
export function shadow(c: Palette, scheme: "light" | "dark", level: 1 | 2 = 1) {
  if (scheme === "dark") return {};
  return level === 1
    ? { shadowColor: c.shadow, shadowOpacity: 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 2 }
    : { shadowColor: c.shadow, shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 8 };
}
