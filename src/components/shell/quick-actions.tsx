import { Pressable, View } from "react-native";
import { router, type Href } from "expo-router";
import { FilePlus2, FolderPlus, LifeBuoy, MessageCircleHeart, Repeat2, ScanFace, ScanSearch, ShieldHalf, ShieldPlus, type LucideIcon } from "lucide-react-native";
import { Sheet } from "@/components/ui/sheet";
import { IconTile } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { haptic } from "@/lib/haptics";
import { useIncidents } from "@/lib/queries";
import { radius, useTheme, type Tone } from "@/theme";

interface Action {
  icon: LucideIcon;
  title: string;
  hint: string;
  tone: Tone;
  go: () => void;
}

function ActionTile({ a, onDone }: { a: Action; onDone: () => void }) {
  const { colors: c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onDone();
        // Let the sheet start closing before navigating.
        setTimeout(a.go, 120);
      }}
      accessibilityRole="button"
      accessibilityHint={a.hint}
      style={({ pressed }) => ({
        flexBasis: "47%",
        flexGrow: 1,
        gap: 10,
        padding: 16,
        borderRadius: radius.xl,
        backgroundColor: pressed ? c.muted : c.card,
        borderWidth: 1,
        borderColor: c.border,
      })}
    >
      <IconTile icon={a.icon} tone={a.tone} size={42} />
      <View style={{ gap: 2 }}>
        <Text variant="bodyStrong">{a.title}</Text>
        <Text variant="caption" tone="muted" numberOfLines={2}>
          {a.hint}
        </Text>
      </View>
    </Pressable>
  );
}

/** The centre (+) button's menu: the most common first steps, one tap away. */
export function QuickActionsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { colors: c } = useTheme();
  const { data: incidents } = useIncidents();
  const active = (incidents ?? []).filter((i) => i.status !== "resolved");

  const push = (href: Href) => () => router.push(href);
  const actions: Action[] = [
    { icon: ShieldHalf, title: "Shield a photo", hint: "Before you post: block face swaps", tone: "accent", go: push("/shield") },
    { icon: FolderPlus, title: "Report what happened", hint: "Start a private case", tone: "accent", go: push("/case/new") },
    { icon: ScanSearch, title: "Check an image", hint: "Look for signs of editing or AI", tone: "info", go: push("/check") },
    { icon: ScanFace, title: "Check on Image", hint: "AI, deepfake and edit detection on your server", tone: "danger", go: push("/image-check") },
    {
      icon: FilePlus2,
      title: "Add evidence",
      hint: active.length ? "Screenshots, links, messages" : "Starts a case first",
      tone: "warning",
      go: active.length === 1 ? push({ pathname: "/evidence/add", params: { caseId: active[0].id } }) : active.length ? push("/evidence/add") : push("/case/new"),
    },
    { icon: Repeat2, title: "Check a reupload", hint: "Is this a copy of a known image?", tone: "danger", go: push("/reupload") },
    { icon: ShieldPlus, title: "Protect a photo", hint: "Register its Image DNA", tone: "success", go: push("/photo/register") },
    { icon: MessageCircleHeart, title: "Ask for guidance", hint: "Private step-by-step help", tone: "accent", go: push("/assistant") },
  ];

  return (
    <Sheet open={open} onClose={onClose} title="What do you need?" description="Private by default. You choose what reaches your server.">
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {actions.map((a) => (
          <ActionTile key={a.title} a={a} onDone={onClose} />
        ))}
      </View>
      <Pressable
        onPress={() => {
          onClose();
          setTimeout(() => router.push("/support"), 120);
        }}
        accessibilityRole="button"
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: 14,
          borderRadius: radius.lg,
          backgroundColor: pressed ? c.accentSoftStrong : c.accentSoft,
        })}
      >
        <LifeBuoy size={20} color={c.accentText} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" tone="accent">
            Talk to someone now
          </Text>
          <Text variant="caption" tone="muted">
            Cyber crime helpline 1930 and support services
          </Text>
        </View>
      </Pressable>
    </Sheet>
  );
}
