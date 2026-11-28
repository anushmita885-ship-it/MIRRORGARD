import { useRef, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Bot, CircleAlert, KeyRound, Send, ShieldCheck, ShieldQuestion, ShieldX, SlidersHorizontal } from "lucide-react-native";
import { ConsentServerNotice } from "@/components/domain/ai-consent";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { ChipGroup, Field, OptionCard, TextField } from "@/components/ui/inputs";
import { KeyValue } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Callout, IconTile, Pill, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { backend, isLive, serverTime } from "@/lib/api/backend";
import type { ConsentPhotoDto, GatewayProcessDto, GatewayProcessRequest } from "@/lib/api/backend";
import { formatRelative } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { CONSENT_KEY, DECISION, shortReference, useConsentAvailability, useConsentPhotos, useGatewayTransformations } from "@/lib/identity-consent";
import { strengthLabel } from "@/lib/shield";
import { toast } from "@/lib/toast";
import type { Tone } from "@/theme";

const MANUAL = "manual";

const OUTCOME: Record<GatewayProcessDto["outcome"], { icon: typeof ShieldCheck; tone: Tone }> = {
  allowed: { icon: ShieldCheck, tone: "success" },
  blocked_by_consent: { icon: ShieldX, tone: "danger" },
  blocked_unverified: { icon: ShieldQuestion, tone: "warning" },
};

function requestFor(transformation: string, target: string | undefined, manualRef: string, photo: ConsentPhotoDto | undefined): GatewayProcessRequest {
  const body: GatewayProcessRequest = { transformation };
  if (target === MANUAL) {
    if (manualRef.trim()) body.consent_reference = manualRef.trim();
  } else if (photo) {
    // What a platform would have: the reference shared with the photo, and the file's own SHA-256.
    body.consent_reference = photo.consent_reference;
    body.image_sha256 = photo.image_sha256;
  }
  return body;
}

export default function DemoGateway() {
  const qc = useQueryClient();
  const availability = useConsentAvailability();
  const gatewayLive = isLive("POST", "/demo-gateway/requests");
  const ready = availability === "ready" && gatewayLive;

  const { data: info, isLoading: infoLoading, error: infoError } = useGatewayTransformations(ready);
  const { data: photos, isLoading: photosLoading } = useConsentPhotos(ready);
  const [target, setTarget] = useState<string>();
  const [manualRef, setManualRef] = useState("");
  const [transformation, setTransformation] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<GatewayProcessDto | null>(null);
  const afterSheet = useRef<(() => void) | null>(null);

  const linked = photos?.items ?? [];
  const chosenTarget = target ?? linked[0]?.link_id;
  const photo = linked.find((p) => p.link_id === chosenTarget);
  const chosen = info?.items.find((t) => t.key === transformation[0]);
  const canSend = !!chosen && !!chosenTarget && (chosenTarget !== MANUAL || !!manualRef.trim());

  const send = async (body: GatewayProcessRequest) => {
    setSending(true);
    try {
      const res = await backend.demoGateway.send(body);
      setResult(res);
      haptic[res.outcome === "allowed" ? "success" : "warning"]();
      void qc.invalidateQueries({ queryKey: [...CONSENT_KEY, "activity"] });
    } catch (e) {
      toast.error("The demo platform didn't answer", { description: (e as Error).message });
    } finally {
      setSending(false);
    }
  };

  const outcome = result ? OUTCOME[result.outcome] : null;

  return (
    <StackScreen
      title="Demo AI platform"
      footer={
        ready ? (
          <Button
            size="lg"
            block
            style={{ flex: 1 }}
            icon={Send}
            disabled={!canSend}
            loading={sending}
            onPress={() => chosen && send(requestFor(chosen.key, chosenTarget, manualRef, photo))}
          >
            Send request
          </Button>
        ) : undefined
      }
    >
      <Pill tone="info" icon={Bot}>
        MIRRORGARD-integrated demonstration
      </Pill>
      <PageIntro
        title="What an AI platform is told"
        body="This pretend AI platform runs on your MIRRORGARD server. Before it does anything, it asks MIRRORGARD's Consent Verification API, the way a real integrated platform would."
      />

      <ConsentServerNotice availability={availability} />
      {availability === "ready" && !gatewayLive && (
        <Callout tone="warning" icon={CircleAlert} title="The demo platform isn't on your server">
          Update the MIRRORGARD backend to a version with the demo gateway, or check that DEMO_GATEWAY_ENABLED isn&apos;t turned off.
        </Callout>
      )}

      {ready && (infoLoading || photosLoading) ? (
        <Skeleton height={240} rounded={24} />
      ) : ready && infoError ? (
        <Callout tone="danger" icon={CircleAlert} title="Couldn't reach the demo platform">
          {(infoError as Error).message}
        </Callout>
      ) : ready && info ? (
        <>
          <Callout tone="neutral" icon={Bot}>
            {info.notice}
          </Callout>

          <Field label="Which photo?" hint="The platform sends the photo's consent reference, plus the fingerprint of the file it received.">
            <View style={{ gap: 10 }}>
              {linked.map((p) => (
                <OptionCard
                  key={p.link_id}
                  icon={ShieldCheck}
                  title={`My ${strengthLabel(p.strength).toLowerCase()} shield photo`}
                  hint={`Linked ${formatRelative(serverTime(p.linked_at))} · ${shortReference(p.consent_reference)}`}
                  selected={chosenTarget === p.link_id}
                  onPress={() => setTarget(p.link_id)}
                />
              ))}
              <OptionCard
                icon={KeyRound}
                title="A reference I type in"
                hint="For example, someone else's, or a made-up one"
                selected={chosenTarget === MANUAL}
                onPress={() => setTarget(MANUAL)}
              />
              {chosenTarget === MANUAL && (
                <TextField placeholder="mgc_…" value={manualRef} onChangeText={setManualRef} autoCapitalize="none" autoCorrect={false} />
              )}
            </View>
          </Field>
          {linked.length === 0 && (
            <Callout tone="info" icon={SlidersHorizontal} title="No linked photos yet">
              Link a shielded photo in My AI consent to see how your own policy is enforced.
            </Callout>
          )}

          <Field label="What should the platform do?" hint={chosen ? `MIRRORGARD is asked about: ${chosen.category_label}` : undefined}>
            <ChipGroup multiple={false} options={info.items.map((t) => ({ value: t.key, label: t.label }))} value={transformation} onChange={setTransformation} />
          </Field>

          <Text variant="caption" tone="subtle">
            Nothing is generated, whatever the answer: the demo only shows the decision. Other AI platforms aren&apos;t connected unless they
            integrate with MIRRORGARD separately.
          </Text>
        </>
      ) : null}

      <Sheet
        open={!!result}
        onClose={() => setResult(null)}
        onClosed={() => {
          const action = afterSheet.current;
          afterSheet.current = null;
          action?.();
        }}
        title="The platform's answer"
        footer={
          <>
            <Button block size="lg" onPress={() => setResult(null)}>
              Done
            </Button>
            <Button
              block
              variant="ghost"
              icon={SlidersHorizontal}
              onPress={() => {
                afterSheet.current = () => router.navigate("/ai-consent");
                setResult(null);
              }}
            >
              Change my AI consent
            </Button>
          </>
        }
      >
        {!!result && !!outcome && (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <IconTile icon={outcome.icon} tone={outcome.tone} size={52} />
              <Text variant="heading" style={{ flex: 1 }}>
                {result.headline}
              </Text>
            </View>
            <Text variant="callout" tone="muted">
              {result.explanation}
            </Text>
            <View>
              <KeyValue label="Request" value={result.transformation_label} />
              <KeyValue label="Checked category" value={result.category_label} />
              <KeyValue
                label="MIRRORGARD answered"
                value={
                  <Pill tone={DECISION[result.verification.decision].tone} size="sm">
                    {DECISION[result.verification.decision].label}
                  </Pill>
                }
              />
              <KeyValue label="Reason" value={result.verification.reason.replace(/_/g, " ")} mono />
              {result.verification.policy_version !== null && <KeyValue label="Policy version" value={`v${result.verification.policy_version}`} />}
              <KeyValue label="Processed" value="No (demonstration)" />
            </View>
          </View>
        )}
      </Sheet>
    </StackScreen>
  );
}
