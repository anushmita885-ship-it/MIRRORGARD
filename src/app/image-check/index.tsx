import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { FileSearch, Layers, Lock, ScanFace, ScanSearch, Server, Sparkles } from "lucide-react-native";
import { FilePickerCard } from "@/components/media/file-picker";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/inputs";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Callout, IconTile, Pill } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { serverTime } from "@/lib/api/backend";
import type { ImageCheckJobDto } from "@/lib/api/backend";
import type { LocalFile } from "@/lib/api/types";
import { formatRelative } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { VERDICT, isCheckRunning, startImageCheck, useImageCheckAvailability, useImageCheckEngine, useImageChecks } from "@/lib/image-check";
import { toast } from "@/lib/toast";

const CHECKS = [
  { icon: Sparkles, key: "smaug", title: "AI-generated image", body: "Was the whole picture made by an AI image generator?" },
  { icon: ScanFace, key: "effort", title: "Deepfake / face swap", body: "Was a face swapped in or digitally altered?" },
  { icon: Layers, key: "trufor", title: "Edits and pasted-in areas", body: "Was part of a real photo edited, pasted in or filled in, and where?" },
  { icon: FileSearch, key: null, title: "File details", body: "What the file says about itself: camera, software, AI labels." },
];

function CheckRow({ job }: { job: ImageCheckJobDto }) {
  const verdict = job.report?.overall.verdict;
  const pill = isCheckRunning(job) ? (
    <Pill tone="info" size="sm">{`${Math.round(job.progress * 100)}%`}</Pill>
  ) : job.status === "failed" ? (
    <Pill tone="danger" size="sm">Failed</Pill>
  ) : verdict ? (
    <Pill tone={VERDICT[verdict].tone} size="sm">
      {VERDICT[verdict].short}
    </Pill>
  ) : undefined;
  return (
    <ListRow
      icon={ScanSearch}
      iconTone="info"
      title={job.report ? job.report.overall.headline : isCheckRunning(job) ? "Checking…" : "Check"}
      subtitle={formatRelative(serverTime(job.created_at))}
      value={pill}
      onPress={() => router.push({ pathname: "/image-check/[id]", params: { id: String(job.check_id) } })}
    />
  );
}

export default function ImageCheckStart() {
  // A file handed over from the on-device image check, if any.
  const params = useLocalSearchParams<{ uri?: string; name?: string; mimeType?: string; size?: string }>();
  const availability = useImageCheckAvailability();
  const ready = availability === "ready";
  const { data: engine } = useImageCheckEngine(ready);
  const { data: checks } = useImageChecks(ready);
  const [file, setFile] = useState<LocalFile | undefined>(
    params.uri ? { uri: params.uri, name: params.name ?? "image", mimeType: params.mimeType ?? "image/jpeg", size: Number(params.size ?? 0) } : undefined,
  );
  const [consentOpen, setConsentOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const engineReady = ready && engine?.available !== false;
  const missing = (engine?.models ?? []).filter((m) => !m.available);
  // YuNet only finds faces for the deepfake check, so it shares that check's name.
  const missingNames = [...new Set(missing.map((m) => CHECKS.find((c) => c.key === (m.key === "yunet" ? "effort" : m.key))?.title ?? m.name))];

  const start = async (picked: LocalFile) => {
    setBusy(true);
    try {
      const job = await startImageCheck(picked);
      haptic.success();
      router.replace({ pathname: "/image-check/[id]", params: { id: String(job.check_id) } });
    } catch (e) {
      toast.error("Couldn't start the check", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <StackScreen
      title="Check on Image"
      footer={
        <Button size="lg" block style={{ flex: 1 }} icon={ScanSearch} disabled={!file || !engineReady} loading={busy} onPress={() => setConsentOpen(true)}>
          {busy ? "Uploading…" : "Check this image"}
        </Button>
      }
    >
      <PageIntro
        eyebrow="AI & deepfake detection"
        title="Is this image what it seems?"
        body="AI models on your MIRRORGARD server look for signs the image was AI-generated, a face was swapped, or part of it was edited. You get a report explaining what they found and how sure they are."
      />

      {availability === "no-server" && (
        <Callout tone="info" icon={Server} title="Needs your MIRRORGARD server">
          These checks run AI models on your server, not on this phone. Connect a server to use them. The quick on-device check still works without one.
        </Callout>
      )}
      {availability === "missing" && (
        <Callout tone="warning" icon={Server} title="Your server doesn't have Check on Image yet">
          Update the MIRRORGARD backend to a version with Check on Image, then check the connection again.
        </Callout>
      )}
      {availability === "signed-out" && (
        <Callout tone="info" icon={Server} title="Sign in to your server">
          The image is uploaded privately to your own account on the server, so you need to be signed in.
        </Callout>
      )}
      {availability !== "ready" && (
        <Button variant="secondary" icon={Server} onPress={() => router.push("/server")}>
          MIRRORGARD server settings
        </Button>
      )}
      {ready && engine?.available === false && (
        <Callout tone="warning" icon={Server} title="Check on Image isn't set up on the server">
          {engine.detail}
        </Callout>
      )}
      {ready && !!engine?.available && missing.length > 0 && (
        <Callout tone="warning" icon={Server} title="Some checks aren't set up on the server">
          {`Not installed: ${missingNames.join(", ")}. Those parts of the report will say they didn't run, and the result will be marked incomplete.`}
        </Callout>
      )}

      <Field label="The image you want to check">
        <FilePickerCard value={file} onChange={setFile} allowVideo={false} title="Choose the image" hint="From your gallery or the Files app. JPEG, PNG, WebP or HEIC." />
      </Field>

      <View style={{ gap: 14, marginTop: 4 }}>
        {CHECKS.map((h) => {
          const off = !!h.key && missing.some((m) => m.key === h.key || (h.key === "effort" && m.key === "yunet"));
          return (
            <View key={h.title} style={{ flexDirection: "row", gap: 14, alignItems: "flex-start", opacity: off ? 0.5 : 1 }}>
              <IconTile icon={h.icon} size={40} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{off ? `${h.title} (not set up)` : h.title}</Text>
                <Text variant="callout" tone="muted">
                  {h.body}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <Callout tone="neutral" title="What it can't do">
        No tool can prove an image is real or fake. New AI tools and careful edits can go undetected, and unusual real photos can be flagged. Use the
        report as one piece of evidence when you describe the image or report it.
      </Callout>

      {!!checks?.items.length && (
        <ListGroup title="Recent checks">
          {checks.items.slice(0, 5).map((j) => (
            <CheckRow key={String(j.check_id)} job={j} />
          ))}
        </ListGroup>
      )}

      <Sheet
        open={consentOpen}
        onClose={() => setConsentOpen(false)}
        title="Upload this image for checking?"
        description="Each check asks first, because the image leaves this phone."
        footer={
          <View style={{ gap: 10 }}>
            <Button
              block
              size="lg"
              icon={Lock}
              onPress={() => {
                setConsentOpen(false);
                if (file) void start(file);
              }}
            >
              I agree, check it
            </Button>
            <Button block variant="ghost" onPress={() => setConsentOpen(false)}>
              Not now
            </Button>
          </View>
        }
      >
        <Text variant="callout" tone="muted">
          {engine?.notice ??
            "Your image is uploaded to your MIRRORGARD server and kept privately in your account. The checks run on the server itself; it isn't sent to any outside service."}
        </Text>
        <Text variant="callout" tone="muted">
          The uploaded copy stays in your private server library. You can delete the report afterwards.
        </Text>
      </Sheet>
    </StackScreen>
  );
}
