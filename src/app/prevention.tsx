import { useState } from "react";
import { Alert, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { Ban, ExternalLink, Fingerprint, Plus, Share2, ShieldCheck, Trash2 } from "lucide-react-native";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button, IconButton } from "@/components/ui/button";
import { ChipGroup, Field, OptionCard, Segmented, TextField } from "@/components/ui/inputs";
import { Sheet } from "@/components/ui/sheet";
import { Callout, Card, IconTile, Pill, SectionHeader } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import type { ProtectionService } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { useApiMutation, useMedia, usePartners, useProtectionCases } from "@/lib/queries";

const SERVICES: Record<ProtectionService, { name: string; who: string; url: string; body: string }> = {
  stopncii: {
    name: "StopNCII.org",
    who: "For adults (18+), for intimate images",
    url: "https://stopncii.org",
    body: "Run by the Revenge Porn Helpline. It creates hashes of your images on your own device and shares only the hashes with partner platforms, which can then block matching uploads.",
  },
  takeitdown: {
    name: "Take It Down",
    who: "For images taken when you were under 18",
    url: "https://takeitdown.ncmec.org",
    body: "Run by NCMEC. It works the same way, for nude or sexual images made before you turned 18, even if you're an adult now.",
  },
};

const HOW = [
  { icon: Fingerprint, title: "A hash is made on your phone", body: "A digital fingerprint of the image. The image itself never leaves your device." },
  { icon: Share2, title: "Only the hash is shared", body: "Partner platforms receive the fingerprint, not the photo." },
  { icon: Ban, title: "Matching uploads can be blocked", body: "Participating platforms check new uploads against the hashes." },
];

export default function Prevention() {
  const [service, setService] = useState<ProtectionService>("stopncii");
  const { data: media = [] } = useMedia();
  const { data: partners = [] } = usePartners();
  const { data: cases = [] } = useProtectionCases();
  const [open, setOpen] = useState(false);
  const [mediaIds, setMediaIds] = useState<string[]>([]);
  const [caseNumber, setCaseNumber] = useState("");

  const record = useApiMutation(api.protection.recordCase, { success: "Protection case saved" });
  const removeCase = useApiMutation(api.protection.removeCase);
  const s = SERVICES[service];

  return (
    <StackScreen title="Stop it spreading">
      <PageIntro
        title="Block it before it's shared"
        body="Hash-matching services help participating platforms stop intimate images being uploaded. MIRRORGARD walks you through it."
      />

      <Card>
        <View style={{ gap: 16 }}>
          {HOW.map((h, i) => (
            <View key={h.title} style={{ flexDirection: "row", gap: 14 }}>
              <IconTile icon={h.icon} size={40} tone={i === 2 ? "success" : "accent"} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{h.title}</Text>
                <Text variant="callout" tone="muted">
                  {h.body}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </Card>

      <Segmented
        value={service}
        onChange={setService}
        options={[
          { value: "stopncii", label: "StopNCII" },
          { value: "takeitdown", label: "Take It Down" },
        ]}
      />
      <Card tone="accent">
        <View style={{ gap: 10 }}>
          <Text variant="subheading">{s.name}</Text>
          <Pill tone="accent" size="sm" style={{ backgroundColor: "transparent", paddingHorizontal: 0 }}>
            {s.who}
          </Pill>
          <Text variant="callout" tone="muted">
            {s.body}
          </Text>
          <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
            <Button size="sm" icon={ExternalLink} onPress={() => WebBrowser.openBrowserAsync(s.url)}>
              Open {s.name}
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon={Plus}
              onPress={() => {
                setMediaIds([]);
                setCaseNumber("");
                setOpen(true);
              }}
            >
              I&apos;ve made a case
            </Button>
          </View>
        </View>
      </Card>

      <Callout tone="neutral" icon={ShieldCheck}>
        Prevention depends on which platforms take part and their policies. MIRRORGARD can&apos;t block images across the whole internet, and it can&apos;t submit to these services for you.
      </Callout>

      {cases.length > 0 && (
        <View style={{ gap: 12 }}>
          <SectionHeader title="Your protection cases" />
          {cases.map((pc) => (
            <Card key={pc.id}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <IconTile icon={ShieldCheck} tone="success" size={40} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">{SERVICES[pc.service].name}</Text>
                  <Text variant="caption" tone="muted">
                    {pc.caseNumber ? `Case ${pc.caseNumber}` : "No case number"} · {pc.mediaIds.length} photo{pc.mediaIds.length === 1 ? "" : "s"} · {formatDate(pc.createdAt)}
                  </Text>
                </View>
                <IconButton
                  icon={Trash2}
                  variant="ghost"
                  size={36}
                  accessibilityLabel="Remove protection case"
                  onPress={() =>
                    Alert.alert("Remove this record?", "It only removes it from MIRRORGARD. Your case with the service stays active.", [
                      { text: "Cancel", style: "cancel" },
                      { text: "Remove", style: "destructive", onPress: () => removeCase.mutate(pc.id) },
                    ])
                  }
                />
              </View>
            </Card>
          ))}
        </View>
      )}

      {partners.length > 0 && service === "stopncii" && (
        <View style={{ gap: 12 }}>
          <SectionHeader title="Some participating platforms" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {partners.map((p) => (
              <Pill key={p.name}>{p.name}</Pill>
            ))}
          </View>
          <Text variant="caption" tone="subtle">
            Illustrative. Check the current list at stopncii.org.
          </Text>
        </View>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={`Record your ${s.name} case`}
        description="Keep the case number so you can check its status or withdraw it later."
        footer={
          <Button
            block
            size="lg"
            loading={record.isPending}
            onPress={async () => {
              await record.mutateAsync({ service, mediaIds, caseNumber: caseNumber.trim() || undefined });
              setOpen(false);
            }}
          >
            Save
          </Button>
        }
      >
        <TextField label="Case number" value={caseNumber} onChangeText={setCaseNumber} autoCapitalize="characters" placeholder="From the confirmation page" />
        {media.length > 0 && (
          <Field label="Which photos did you include?">
            <ChipGroup value={mediaIds} onChange={setMediaIds} options={media.map((m) => ({ value: m.id, label: m.title }))} />
          </Field>
        )}
        <OptionCard title={SERVICES[service].name} hint={SERVICES[service].who} selected onPress={() => undefined} />
      </Sheet>
    </StackScreen>
  );
}
