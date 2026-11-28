import { View } from "react-native";
import { CircleCheck, CircleX, FileStack, Fingerprint, FolderOpen, Network, ScanSearch, Send, ShieldCheck, type LucideIcon } from "lucide-react-native";
import { LogoMark } from "@/components/brand/logo";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Card, IconTile, SectionHeader } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { useColors } from "@/theme";

const JOURNEY: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: FolderOpen, title: "Start a private case", body: "Describe what happened in your own words. Only you can see it." },
  { icon: FileStack, title: "Keep the evidence", body: "Images, screenshots, messages and links, each fingerprinted with SHA-256 and timestamped." },
  { icon: ScanSearch, title: "Check the image", body: "Explainable signs of editing or AI generation, and a side-by-side comparison with your original." },
  { icon: Network, title: "See how copies relate", body: "The lineage map connects your original to edited versions and re-uploads." },
  { icon: ShieldCheck, title: "Stop it spreading", body: "Guidance for StopNCII and Take It Down, which block matching uploads on partner platforms." },
  { icon: Send, title: "Report and track", body: "Platform-specific steps, a drafted complaint, reference numbers and follow-up reminders." },
  { icon: Fingerprint, title: "Export a report", body: "A PDF with hashes, timeline and takedown log for police, cybercrime.gov.in or a lawyer." },
];

const CAN = [
  "Keep your evidence organised, private and verifiable",
  "Flag possible matches and edits for you to review",
  "Prepare reports and track the replies",
];
const CANT = [
  "Guarantee whether an image is real or fake",
  "Block images across the whole internet",
  "Contact anyone, share evidence or identify the person responsible",
];

export default function About() {
  const c = useColors();
  return (
    <StackScreen title="How it works">
      <View style={{ alignItems: "center", gap: 10, paddingVertical: 8 }}>
        <LogoMark size={56} />
        <Text variant="overline" tone="accent">
          Your image. Your identity. Your control.
        </Text>
      </View>
      <PageIntro
        title="One place to respond to image abuse"
        body="MIRRORGARD connects the tools you'd otherwise have to find separately, in a workflow you control."
      />
      <Card>
        <View style={{ gap: 16 }}>
          {JOURNEY.map((j, i) => (
            <View key={j.title} style={{ flexDirection: "row", gap: 14 }}>
              <IconTile icon={j.icon} size={40} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">
                  {i + 1}. {j.title}
                </Text>
                <Text variant="callout" tone="muted">
                  {j.body}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </Card>

      <SectionHeader title="Honest about limits" />
      <Card>
        <View style={{ gap: 12 }}>
          {CAN.map((t) => (
            <View key={t} style={{ flexDirection: "row", gap: 10 }}>
              <CircleCheck size={18} color={c.success} />
              <Text variant="callout" style={{ flex: 1 }}>
                {t}
              </Text>
            </View>
          ))}
          {CANT.map((t) => (
            <View key={t} style={{ flexDirection: "row", gap: 10 }}>
              <CircleX size={18} color={c.textSubtle} />
              <Text variant="callout" tone="muted" style={{ flex: 1 }}>
                {t}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <Card tone="muted">
        <Text variant="callout" tone="muted">
          Built by team ChatMasala for DevNexus (AI in Cybersecurity &amp; Privacy). We didn&apos;t invent deepfake detection or image hashing. What&apos;s new is putting them together around the person affected.
        </Text>
      </Card>
    </StackScreen>
  );
}
