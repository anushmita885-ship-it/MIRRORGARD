import { useRef, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions, type ScrollViewInstance } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EyeOff, FileStack, Lock, LogOut, ScanSearch, Send, type LucideIcon } from "lucide-react-native";
import { Orb } from "@/components/brand/orb";
import { Wordmark } from "@/components/brand/logo";
import { QuickExitButton } from "@/components/safety/safety";
import { Backdrop } from "@/components/ui/backdrop";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { radius, shadow, useTheme } from "@/theme";

const SLIDES: { title: string; body: string; icons?: LucideIcon[] }[] = [
  {
    title: "Your image.\nYour identity.\nYour control.",
    body: "A private place to respond to deepfakes, image misuse and sextortion, one step at a time.",
  },
  {
    title: "Everything you need, in one place",
    body: "Keep evidence safe, check images for signs of editing, track takedown requests and export a report for police or platforms.",
    icons: [FileStack, ScanSearch, Send],
  },
  {
    title: "Safe by design",
    body: "Your files stay on this phone. Sensitive images stay blurred. Tap Exit, or shake your phone twice, to leave instantly.",
    icons: [Lock, EyeOff, LogOut],
  },
];

/** Three floating white bubbles around a small orb. */
function IconArt({ icons, size }: { icons: LucideIcon[]; size: number }) {
  const { colors: c, scheme } = useTheme();
  const spots = [
    { left: size * 0.02, top: size * 0.16 },
    { left: size * 0.62, top: size * 0.04 },
    { left: size * 0.5, top: size * 0.66 },
  ];
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Orb size={size * 0.78} />
      {icons.map((Icon, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            ...spots[i],
            width: size * 0.3,
            height: size * 0.3,
            borderRadius: radius.full,
            backgroundColor: c.card,
            alignItems: "center",
            justifyContent: "center",
            ...shadow(c, scheme, 2),
          }}
        >
          <Icon size={size * 0.11} color={c.accentText} strokeWidth={1.8} />
        </View>
      ))}
    </View>
  );
}

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const { colors: c } = useTheme();
  const artSize = Math.min(width * 0.72, height * 0.36);
  const last = page === SLIDES.length - 1;

  const goTo = (p: number) => {
    scroller.current?.scrollTo({ x: width * p, animated: true });
    setPage(p);
  };

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Wordmark />
        <QuickExitButton />
      </View>

      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={{ flex: 1 }}
      >
        {SLIDES.map((s, i) => (
          <View key={i} style={{ width, paddingHorizontal: 28, justifyContent: "center", gap: 24 }}>
            <View style={{ alignItems: "center" }}>{s.icons ? <IconArt icons={s.icons} size={artSize} /> : <Orb size={artSize} />}</View>
            <View style={{ gap: 12 }}>
              <Text variant="display" align="center" style={{ fontSize: 30, lineHeight: 37 }}>
                {s.title}
              </Text>
              <Text variant="body" tone="muted" align="center" style={{ fontSize: 16, lineHeight: 24 }}>
                {s.body}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 16) + 4, gap: 18 }}>
        <View style={{ flexDirection: "row", gap: 6, justifyContent: "center" }} accessibilityLabel={`Page ${page + 1} of ${SLIDES.length}`}>
          {SLIDES.map((_, i) => (
            <Pressable key={i} onPress={() => goTo(i)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Go to page ${i + 1}`}>
              <View style={{ height: 6, width: i === page ? 24 : 6, borderRadius: 3, backgroundColor: i === page ? c.accent : c.borderStrong }} />
            </Pressable>
          ))}
        </View>
        <Button size="lg" block onPress={() => (last ? router.push("/sign-up") : goTo(page + 1))}>
          {last ? "Create my private space" : "Continue"}
        </Button>
        <Button variant="ghost" block onPress={() => router.push("/sign-in")} style={{ marginTop: -6 }}>
          I already have an account
        </Button>
      </View>
    </View>
  );
}
