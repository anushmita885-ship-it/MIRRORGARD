import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { EyeOff, MapPinOff, ScanFace, Server, ShieldHalf, Sparkles } from "lucide-react-native";
import { FilePickerCard } from "@/components/media/file-picker";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { Field, Segmented } from "@/components/ui/inputs";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Callout, IconTile, Pill } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { serverTime } from "@/lib/api/backend";
import type { ShieldJobDto, ShieldStrength } from "@/lib/api/backend";
import type { LocalFile } from "@/lib/api/types";
import { formatRelative } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { SHIELD_STRENGTHS, isShieldRunning, startShield, strengthLabel, useShieldAvailability, useShieldEngine, useShieldJobs } from "@/lib/shield";
import { toast } from "@/lib/toast";

const how = (eps: number) => [
  { icon: ScanFace, title: "Only your face changes", body: `A tiny change, at most ${eps} out of 255 per pixel, on the face and nowhere else.` },
  { icon: Sparkles, title: "Tested before you get it", body: "We check it the way a face-swap app would, including after it's recompressed for social media." },
  { icon: MapPinOff, title: "Location data removed", body: "The shielded copy has no EXIF, so no GPS or camera details." },
];

function JobRow({ job }: { job: ShieldJobDto }) {
  const level = job.report?.protection_level;
  const pill = isShieldRunning(job) ? (
    <Pill tone="info" size="sm">{`${Math.round(job.progress * 100)}%`}</Pill>
  ) : job.status === "failed" ? (
    <Pill tone="danger" size="sm">Failed</Pill>
  ) : level ? (
    <Pill tone={level === "strong" ? "success" : level === "partial" ? "warning" : "danger"} size="sm">
      {level === "strong" ? "Strong" : level === "partial" ? "Partial" : "Weak"}
    </Pill>
  ) : undefined;
  return (
    <ListRow
      icon={ShieldHalf}
      iconTone="accent"
      title={`${strengthLabel(job.strength)} shield`}
      subtitle={formatRelative(serverTime(job.created_at))}
      value={pill}
      onPress={() => router.push({ pathname: "/shield/[id]", params: { id: job.shield_id } })}
    />
  );
}

export default function Shield() {
  const availability = useShieldAvailability();
  const ready = availability === "ready";
  const { data: engine } = useShieldEngine(ready);
  const { data: jobs } = useShieldJobs(ready);
  const [file, setFile] = useState<LocalFile>();
  const [strength, setStrength] = useState<ShieldStrength>("medium");
  const [busy, setBusy] = useState(false);

  const engineReady = ready && engine?.available !== false;
  const preset = SHIELD_STRENGTHS.find((s) => s.value === strength) ?? SHIELD_STRENGTHS[1];

  const submit = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const job = await startShield(file, strength);
      haptic.success();
      router.replace({ pathname: "/shield/[id]", params: { id: job.shield_id } });
    } catch (e) {
      toast.error("Couldn't start the shield", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <StackScreen
      title="Deepfake shield"
      footer={
        <Button size="lg" block style={{ flex: 1 }} icon={ShieldHalf} disabled={!file || !engineReady} loading={busy} onPress={submit}>
          {busy ? "Uploading…" : "Shield this photo"}
        </Button>
      }
    >
      <PageIntro
        eyebrow="Before you post"
        title="Make your photos harder to deepfake"
        body="We add a small, nearly invisible change to your face so face-swap apps and AI tools that copy faces read someone else. Post the shielded copy instead of your original."
      />

      {availability === "no-server" && (
        <Callout tone="info" icon={Server} title="Needs your MIRRORGARD server">
          The shield runs a face model on your server, not on this phone. Connect a server to use it.
        </Callout>
      )}
      {availability === "missing" && (
        <Callout tone="warning" icon={Server} title="Your server doesn't have the shield yet">
          Update the MIRRORGARD backend to a version with the Deepfake Shield, then check the connection again.
        </Callout>
      )}
      {availability === "signed-out" && (
        <Callout tone="info" icon={Server} title="Sign in to your server">
          Your photo is uploaded privately to your own account on the server, so you need to be signed in.
        </Callout>
      )}
      {availability !== "ready" && (
        <Button variant="secondary" icon={Server} onPress={() => router.push("/server")}>
          MIRRORGARD server settings
        </Button>
      )}
      {ready && engine?.available === false && (
        <Callout tone="warning" icon={Server} title="The shield isn't set up on the server">
          {engine.detail}
        </Callout>
      )}

      <Field label="Your photo">
        <FilePickerCard value={file} onChange={setFile} allowVideo={false} sensitive={false} title="Choose a photo of you" hint="From your gallery or the Files app" />
      </Field>

      <Field label="Strength" hint={preset.hint}>
        <Segmented options={SHIELD_STRENGTHS.map((s) => ({ value: s.value, label: s.label }))} value={strength} onChange={setStrength} />
      </Field>

      <View style={{ gap: 14, marginTop: 4 }}>
        {how(preset.eps).map((h) => (
          <View key={h.title} style={{ flexDirection: "row", gap: 14, alignItems: "flex-start" }}>
            <IconTile icon={h.icon} size={40} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{h.title}</Text>
              <Text variant="callout" tone="muted">
                {h.body}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <Callout tone="neutral" icon={EyeOff} title="What it can't do">
        It targets tools that read faces through the ArcFace model (most face-swap apps and many &quot;put this face in a picture&quot; generators). It
        doesn&apos;t stop edits that keep your real face, can&apos;t protect photos that are already online, and isn&apos;t a guarantee.
      </Callout>

      {!!jobs?.items.length && (
        <ListGroup title="Recent">
          {jobs.items.slice(0, 5).map((j) => (
            <JobRow key={j.shield_id} job={j} />
          ))}
        </ListGroup>
      )}
    </StackScreen>
  );
}
