import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, ArrowRight, Baby, Check } from "lucide-react-native";
import { StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { ChipGroup, DateField, Field, OptionCard, TextField } from "@/components/ui/inputs";
import { Callout, Card, ProgressBar } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import type { AbuseType, MinorInvolved } from "@/lib/api/types";
import { ABUSE_TYPE_OPTIONS, PLATFORM_OPTIONS } from "@/lib/constants";
import { ABUSE_TYPE_LABEL, formatDate } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { useApiMutation, useMedia } from "@/lib/queries";

const STEPS = ["What happened", "Where and when", "In your words", "Check and save"];

function suggestTitle(types: AbuseType[], platforms: string[]) {
  const what = types[0] ? ABUSE_TYPE_LABEL[types[0]] : "Image misuse";
  return platforms[0] ? `${what} on ${platforms[0]}` : what;
}

export default function NewCase() {
  const params = useLocalSearchParams<{ type?: AbuseType }>();
  const { data: media } = useMedia();
  const [step, setStep] = useState(0);
  const [types, setTypes] = useState<AbuseType[]>(params.type ? [params.type] : []);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [discovered, setDiscovered] = useState(new Date());
  const [minor, setMinor] = useState<MinorInvolved>("no");
  const [title, setTitle] = useState("");
  const [account, setAccount] = useState("");
  const [linked, setLinked] = useState<string[]>([]);

  const create = useApiMutation(api.incidents.create, { success: "Case created. Your next steps are ready." });

  const canNext = step === 0 ? types.length > 0 : true;
  const finalTitle = title.trim() || suggestTitle(types, platforms);

  const next = async () => {
    if (step < STEPS.length - 1) {
      haptic.tap();
      setStep(step + 1);
      return;
    }
    const inc = await create.mutateAsync({
      title: finalTitle,
      abuseTypes: types,
      platforms,
      discoveredAt: discovered.toISOString(),
      account: account.trim(),
      linkedMediaIds: linked,
      involvesMinor: minor,
    });
    haptic.success();
    router.replace({ pathname: "/case/[id]", params: { id: inc.id } });
  };

  return (
    <StackScreen
      modal
      title="New case"
      footer={
        <>
          {step > 0 && <Button variant="outline" size="lg" icon={ArrowLeft} onPress={() => setStep(step - 1)} accessibilityLabel="Back" />}
          <Button size="lg" style={{ flex: 1 }} block disabled={!canNext} loading={create.isPending} iconRight={step < STEPS.length - 1 ? ArrowRight : Check} onPress={next}>
            {step < STEPS.length - 1 ? "Continue" : "Create case"}
          </Button>
        </>
      }
    >
      <View style={{ gap: 8 }}>
        <Text variant="label" tone="accent">
          STEP {step + 1} OF {STEPS.length} · {STEPS[step].toUpperCase()}
        </Text>
        <ProgressBar value={(step + 1) / STEPS.length} />
      </View>

      {step === 0 && (
        <>
          <View style={{ gap: 6 }}>
            <Text variant="title">What&apos;s happening?</Text>
            <Text variant="body" tone="muted">
              Choose everything that fits. You can change this later. Nothing here is shared.
            </Text>
          </View>
          <View style={{ gap: 10 }}>
            {ABUSE_TYPE_OPTIONS.map((o) => (
              <OptionCard
                key={o.value}
                multiple
                title={ABUSE_TYPE_LABEL[o.value]}
                hint={o.hint}
                selected={types.includes(o.value)}
                onPress={() => setTypes(types.includes(o.value) ? types.filter((t) => t !== o.value) : [...types, o.value])}
              />
            ))}
          </View>
          {types.includes("sextortion") && (
            <Callout tone="warning" title="If someone is demanding money or more images">
              Don&apos;t pay and don&apos;t send anything more. Keep the messages. You can call 1930 any time to report it.
            </Callout>
          )}
        </>
      )}

      {step === 1 && (
        <>
          <View style={{ gap: 6 }}>
            <Text variant="title">Where and when?</Text>
            <Text variant="body" tone="muted">
              This helps us prepare the right reporting steps for each platform.
            </Text>
          </View>
          <Field label="Where did you see it?" hint="Pick all that apply">
            <ChipGroup value={platforms} onChange={setPlatforms} options={PLATFORM_OPTIONS.map((p) => ({ value: p, label: p }))} />
          </Field>
          <DateField label="When did you find out?" value={discovered} onChange={setDiscovered} />
          <Field label="Is anyone in the images under 18?">
            <View style={{ gap: 8 }}>
              {(
                [
                  ["no", "No"],
                  ["yes", "Yes"],
                  ["unsure", "I'm not sure"],
                ] as [MinorInvolved, string][]
              ).map(([v, l]) => (
                <OptionCard key={v} title={l} selected={minor === v} onPress={() => setMinor(v)} />
              ))}
            </View>
          </Field>
          {minor !== "no" && (
            <Callout tone="info" icon={Baby} title="Extra protection for under-18s">
              We&apos;ll only store links for this case, never images. Take It Down (NCMEC) can help remove images of minors, and Childline is on 1098.
            </Callout>
          )}
        </>
      )}

      {step === 2 && (
        <>
          <View style={{ gap: 6 }}>
            <Text variant="title">In your own words</Text>
            <Text variant="body" tone="muted">
              Write as much or as little as you like. Your account stays connected to the evidence and can go into your report.
            </Text>
          </View>
          <TextField label="Case name" value={title} onChangeText={setTitle} placeholder={suggestTitle(types, platforms)} hint="Only you see this" />
          <TextField
            label="What happened?"
            value={account}
            onChangeText={setAccount}
            multiline
            placeholder="For example: a friend sent me a link where my photo had been edited…"
          />
          {!!media?.length && minor === "no" && (
            <Field label="Is one of your protected photos involved?" hint="Linking it lets us compare it with what you find">
              <ChipGroup value={linked} onChange={setLinked} options={media.map((m) => ({ value: m.id, label: m.title }))} />
            </Field>
          )}
        </>
      )}

      {step === 3 && (
        <>
          <View style={{ gap: 6 }}>
            <Text variant="title">Ready to save</Text>
            <Text variant="body" tone="muted">
              Next, we&apos;ll help you add evidence and report it, one step at a time.
            </Text>
          </View>
          <Card>
            <View style={{ gap: 14 }}>
              {[
                ["Case", finalTitle],
                ["What happened", types.map((t) => ABUSE_TYPE_LABEL[t]).join(", ")],
                ["Where", platforms.join(", ") || "Not specified"],
                ["Found on", formatDate(discovered)],
                ["Under 18 involved", minor === "no" ? "No" : minor === "yes" ? "Yes" : "Not sure"],
                ["Your account", account.trim() ? `${account.trim().slice(0, 120)}${account.trim().length > 120 ? "…" : ""}` : "Not written yet"],
              ].map(([k, v]) => (
                <View key={k} style={{ gap: 2 }}>
                  <Text variant="label" tone="subtle">
                    {k}
                  </Text>
                  <Text variant="body">{v}</Text>
                </View>
              ))}
            </View>
          </Card>
          <Callout tone="neutral">Saved privately on this phone. Nothing is reported or shared until you choose to.</Callout>
        </>
      )}
    </StackScreen>
  );
}
