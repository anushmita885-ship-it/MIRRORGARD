import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { ArrowRight, BadgeCheck, Fingerprint, Globe, Repeat2, ShieldCheck, ShieldHalf, ShieldPlus, UserLock } from "lucide-react-native";
import { DnaGlyph } from "@/components/media/dna-glyph";
import { SensitiveImage } from "@/components/media/sensitive-image";
import { TabScreen } from "@/components/layout/screen";
import { GradientFill } from "@/components/ui/backdrop";
import { Button } from "@/components/ui/button";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Card, Pill, SectionHeader, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import type { ProtectedMedia } from "@/lib/api/types";
import { formatRelative } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { useConsent, useDiscoveryResults, useMedia, useProtectionCases, useRecurrenceChecks, useScans } from "@/lib/queries";
import { useConsentAvailability, useConsentPolicy } from "@/lib/identity-consent";
import { useShieldAvailability } from "@/lib/shield";
import { radius, useTheme } from "@/theme";

const TILE = 150;

function PhotoTile({ m }: { m: ProtectedMedia }) {
  const { colors: c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        router.push({ pathname: "/photo/[id]", params: { id: m.id } });
      }}
      accessibilityRole="button"
      accessibilityLabel={`Protected photo: ${m.title}`}
      style={({ pressed }) => ({ width: TILE, gap: 8, opacity: pressed ? 0.85 : 1 })}
    >
      <View>
        {!!m.storedCopy && m.blobKey ? (
          <SensitiveImage blobKey={m.blobKey} alt={m.title} thumbnail style={{ width: TILE, height: TILE }} />
        ) : (
          <View style={{ width: TILE, height: TILE, borderRadius: radius.lg, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
            <DnaGlyph hash={m.fingerprint.pHash} size={74} />
          </View>
        )}
        {m.discovery.openMatches > 0 && (
          <View style={{ position: "absolute", top: 8, right: 8 }}>
            <Pill tone="danger" size="sm" style={{ backgroundColor: c.card }}>
              {`${m.discovery.openMatches} match${m.discovery.openMatches === 1 ? "" : "es"}`}
            </Pill>
          </View>
        )}
      </View>
      <View style={{ gap: 1, paddingHorizontal: 2 }}>
        <Text variant="callout" weight="semibold" numberOfLines={1}>
          {m.title}
        </Text>
        <Text variant="caption" tone="subtle">
          {m.storedCopy ? "Copy kept on phone" : "Fingerprint only"}
        </Text>
      </View>
    </Pressable>
  );
}

export default function Protect() {
  const { colors: c } = useTheme();
  const { data: media, isLoading } = useMedia();
  const { data: scans } = useScans();
  const { data: toReview } = useDiscoveryResults({ status: "needs_review" });
  const { data: checks } = useRecurrenceChecks();
  const { data: consent } = useConsent();
  const { data: cases } = useProtectionCases();

  const consentAvailability = useConsentAvailability();
  const { data: aiConsent } = useConsentPolicy(consentAvailability === "ready");

  const shield = useShieldAvailability();
  const shieldNote =
    shield === "ready" ? "Runs on your MIRRORGARD server · 1–3 minutes" : shield === "signed-out" ? "Sign in to your server to use it" : "Needs your MIRRORGARD server";

  const lastScan = scans?.[0];
  const reviewChecks = (checks ?? []).filter((x) => x.status === "needs_review").length;

  return (
    <TabScreen title="Protect" subtitle="Get ahead of misuse: shield photos before you post, and watch for copies.">
      <Pressable
        onPress={() => {
          haptic.tap();
          router.push("/shield");
        }}
        accessibilityRole="button"
        accessibilityLabel="Deepfake shield"
        accessibilityHint="Shield a photo against face-swap tools before you post it"
        style={({ pressed }) => ({ padding: 20, gap: 14, borderRadius: radius.xl, overflow: "hidden", transform: [{ scale: pressed ? 0.985 : 1 }] })}
      >
        <GradientFill borderRadius={radius.xl} />
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="overline" style={{ color: "rgba(255,255,255,0.85)" }}>
              Deepfake shield
            </Text>
            <Text variant="title" tone="onAccent">
              Shield a photo before you post it
            </Text>
          </View>
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" }}>
            <ShieldHalf size={28} color={c.onAccent} />
          </View>
        </View>
        <Text variant="callout" style={{ color: "rgba(255,255,255,0.9)" }}>
          A nearly invisible change to your face makes face-swap apps and AI face tools read someone else. We test it before you get it.
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text variant="caption" style={{ color: "rgba(255,255,255,0.8)", flex: 1 }}>
            {shieldNote}
          </Text>
          <ArrowRight size={22} color={c.onAccent} />
        </View>
      </Pressable>

      <ListGroup>
        <ListRow
          icon={UserLock}
          iconTone="accent"
          title="My AI consent"
          subtitle={
            consentAvailability !== "ready"
              ? "Choose what AI platforms may do with your face"
              : !aiConsent
                ? "Not set up yet: AI platforms are told no"
                : aiConsent.status === "revoked"
                  ? "Consent revoked for every use"
                  : `${aiConsent.allowed_categories.length} use${aiConsent.allowed_categories.length === 1 ? "" : "s"} allowed · ${aiConsent.linked_photos} photo${aiConsent.linked_photos === 1 ? "" : "s"} linked`
          }
          onPress={() => router.push("/ai-consent")}
        />
      </ListGroup>

      <Card padding={20} style={{ overflow: "hidden" }}>
        <View style={{ position: "absolute", right: -14, top: -14, opacity: 0.35 }} pointerEvents="none">
          <DnaGlyph hash={media?.[0]?.fingerprint.pHash ?? "a5c3e1f00f1e3c5a"} size={140} />
        </View>
        <View style={{ gap: 4, maxWidth: "72%" }}>
          <Text variant="overline" tone="accent">
            Image DNA
          </Text>
          <Text variant="title">{isLoading ? "…" : `${media?.length ?? 0} photo${media?.length === 1 ? "" : "s"} protected`}</Text>
          <Text variant="callout" tone="muted">
            We fingerprint your photos so edited, cropped or recompressed copies can be recognised later.
          </Text>
        </View>
        <Button icon={ShieldPlus} onPress={() => router.push("/photo/register")} style={{ marginTop: 16 }}>
          Protect a photo
        </Button>
      </Card>

      {isLoading ? (
        <Skeleton height={TILE + 40} />
      ) : media?.length ? (
        <View style={{ gap: 12 }}>
          <SectionHeader title="Your protected photos" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }} style={{ marginHorizontal: -20 }}>
            {media.map((m) => (
              <PhotoTile key={m.id} m={m} />
            ))}
          </ScrollView>
        </View>
      ) : (
        <Card tone="muted">
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <Fingerprint size={22} color={c.accentText} />
            <Text variant="callout" tone="muted" style={{ flex: 1 }}>
              For intimate images, choose &quot;fingerprint only&quot;: we keep the Image DNA, never the photo.
            </Text>
          </View>
        </Card>
      )}

      <ListGroup title="Watch for misuse">
        <ListRow
          icon={Globe}
          iconTone="info"
          title="Exposure scan"
          subtitle={
            toReview?.length
              ? `${toReview.length} possible match${toReview.length === 1 ? "" : "es"} to review`
              : lastScan
                ? `Last scan ${formatRelative(lastScan.finishedAt ?? lastScan.startedAt)}`
                : "Search the public web for your protected photos"
          }
          value={toReview?.length ? <Pill tone="warning" size="sm">Review</Pill> : undefined}
          onPress={() => router.push("/discovery")}
        />
        <ListRow
          icon={Repeat2}
          iconTone="danger"
          title="Reupload check"
          subtitle={reviewChecks ? `${reviewChecks} check${reviewChecks === 1 ? "" : "s"} to review` : "Compare a new image with everything you've documented"}
          onPress={() => router.push("/reupload")}
        />
        <ListRow
          icon={BadgeCheck}
          iconTone="success"
          title="Consent ledger"
          subtitle={consent?.length ? `${consent.length} entries · tamper-evident` : "Record where each photo was shared, and for what"}
          onPress={() => router.push("/ledger")}
        />
      </ListGroup>

      <ListGroup title="Stop it spreading" footer="These services create hashes on your device and share only those with participating platforms. MIRRORGARD guides you; it can't block images across the whole internet.">
        <ListRow
          icon={ShieldCheck}
          iconTone="accent"
          title="StopNCII & Take It Down"
          subtitle={cases?.length ? `${cases.length} protection case${cases.length === 1 ? "" : "s"} recorded` : "Help platforms block intimate images before they're shared"}
          onPress={() => router.push("/prevention")}
        />
      </ListGroup>
    </TabScreen>
  );
}
