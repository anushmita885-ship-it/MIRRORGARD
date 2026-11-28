import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Link2, Server, ShieldCheck, SlidersHorizontal } from "lucide-react-native";
import { Button } from "@/components/ui/button";
import { KeyValue } from "@/components/ui/list";
import { Callout, Card, Pill, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { backend } from "@/lib/api/backend";
import { haptic } from "@/lib/haptics";
import { CONSENT_KEY, PHOTO_CONSENT, useConsentAvailability, useConsentPhotos, type ConsentAvailability, type PhotoConsentView } from "@/lib/identity-consent";
import { toast } from "@/lib/toast";

/** Why AI consent can't be used right now, with a way to fix it. Renders nothing when ready. */
export function ConsentServerNotice({ availability }: { availability: ConsentAvailability }) {
  if (availability === "ready") return null;
  return (
    <>
      {availability === "no-server" && (
        <Callout tone="info" icon={Server} title="Needs your MIRRORGARD server">
          AI platforms check your consent on your server, so your policy lives there too. Connect a server to use it.
        </Callout>
      )}
      {availability === "missing" && (
        <Callout tone="warning" icon={Server} title="Your server doesn't have AI consent yet">
          Update the MIRRORGARD backend to a version with Identity Consent (and run its database migration), then check the connection again.
        </Callout>
      )}
      {availability === "signed-out" && (
        <Callout tone="info" icon={Server} title="Sign in to your server">
          Your consent policy belongs to your server account, so you need to be signed in to see or change it.
        </Callout>
      )}
      <Button variant="secondary" icon={Server} onPress={() => router.push("/server")}>
        MIRRORGARD server settings
      </Button>
    </>
  );
}

export function PhotoConsentPill({ view }: { view: PhotoConsentView }) {
  const info = PHOTO_CONSENT[view];
  return (
    <Pill tone={info.tone} size="sm" dot>
      {info.label}
    </Pill>
  );
}

/** On a finished shield: its protection status and its AI-consent status, with Link / Manage. */
export function ShieldConsentCard({ shieldId }: { shieldId: string }) {
  const availability = useConsentAvailability();
  const ready = availability === "ready";
  const qc = useQueryClient();
  const { data: photos, isLoading } = useConsentPhotos(ready);
  const [linking, setLinking] = useState(false);

  const link = photos?.items.find((p) => p.shield_id === shieldId);
  const view: PhotoConsentView = !ready ? "unavailable" : link ? link.consent_status : "not_linked";

  const linkPhoto = async (id: string) => {
    setLinking(true);
    try {
      await backend.identityConsent.link({ shield_id: id });
      await qc.invalidateQueries({ queryKey: CONSENT_KEY });
      haptic.success();
      toast.success("Linked to your AI consent");
    } catch (e) {
      toast.error("Couldn't link this photo", { description: (e as Error).message });
    } finally {
      setLinking(false);
    }
  };

  return (
    <Card padding={16}>
      <Text variant="bodyStrong" style={{ marginBottom: 4 }}>
        AI consent
      </Text>
      <KeyValue
        label="Photo protection"
        value={
          <Pill tone="success" size="sm" icon={ShieldCheck}>
            Deepfake Shield
          </Pill>
        }
      />
      <KeyValue label="Consent status" value={ready && isLoading ? <Skeleton width={130} height={20} /> : <PhotoConsentPill view={view} />} />
      <Text variant="caption" tone="muted" style={{ marginTop: 4 }}>
        {PHOTO_CONSENT[view].hint}
      </Text>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
        {view === "not_linked" ? (
          <Button size="sm" icon={Link2} loading={linking} onPress={() => linkPhoto(shieldId)}>
            Link to my AI consent
          </Button>
        ) : (
          <Button size="sm" variant="secondary" icon={SlidersHorizontal} onPress={() => router.push("/ai-consent")}>
            {ready ? "Manage my AI consent" : "My AI consent"}
          </Button>
        )}
      </View>
      <Text variant="caption" tone="subtle" style={{ marginTop: 12 }}>
        Platforms that integrate with MIRRORGARD check this before using the photo. It can&apos;t stop tools that don&apos;t check.
      </Text>
    </Card>
  );
}
