import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert, Download, Info, RotateCcw, ScanFace, ShieldCheck, ShieldHalf, Trash2 } from "lucide-react-native";
import { ShieldConsentCard } from "@/components/domain/ai-consent";
import { StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { KeyValue } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Callout, Card, Pill, ProgressBar, SectionHeader, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { backend } from "@/lib/api/backend";
import type { ProtectionLevel, ShieldJobDto, ShieldReportDto, ShieldVariantDto } from "@/lib/api/backend";
import { formatBytes } from "@/lib/files";
import { haptic } from "@/lib/haptics";
import { isShieldRunning, originalFor, saveShielded, strengthLabel, useShieldJob, useShieldOriginal, useShieldedImage } from "@/lib/shield";
import { toast } from "@/lib/toast";
import { radius, useTheme, type Tone } from "@/theme";

const LEVEL: Record<ProtectionLevel, { tone: Tone; label: string }> = {
  strong: { tone: "success", label: "Strong protection" },
  partial: { tone: "warning", label: "Partial protection" },
  weak: { tone: "danger", label: "Weak protection" },
};

const pct = (v: number | null) => (v === null ? "—" : `${Math.round(Math.max(0, v) * 100)}%`);

function Photo({ uri, label, loading }: { uri?: string; label: string; loading?: boolean }) {
  const { colors: c } = useTheme();
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <View style={{ aspectRatio: 3 / 4, borderRadius: radius.lg, overflow: "hidden", backgroundColor: c.muted }}>
        {uri ? (
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={160} cachePolicy="none" accessibilityLabel={label} />
        ) : loading ? (
          <Skeleton height={9999} rounded={0} style={StyleSheet.absoluteFill} />
        ) : null}
      </View>
      <Text variant="caption" tone="muted" align="center">
        {label}
      </Text>
    </View>
  );
}

/** One "identity match" bar: how much a face model still sees the person. */
function MatchBar({ label, value, threshold, tone }: { label: string; value: number | null; threshold: number; tone: Tone }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text variant="callout" tone="muted">
          {label}
        </Text>
        <Text variant="callout" weight="semibold">
          {value === null ? "No face found" : pct(value)}
        </Text>
      </View>
      <ProgressBar value={value === null ? 0 : Math.max(0, value)} tone={value !== null && value >= threshold ? tone : "success"} height={8} />
    </View>
  );
}

function VariantCard({ v, report }: { v: ShieldVariantDto; report: ShieldReportDto }) {
  return (
    <Card padding={16}>
      <View style={{ gap: 2, marginBottom: 12 }}>
        <Text variant="bodyStrong">{v.label}</Text>
        <Text variant="caption" tone="muted">
          {v.description}
        </Text>
      </View>
      <View style={{ gap: 12 }}>
        <MatchBar label="Your original" value={v.target_similarity_unprotected} threshold={report.target_different_below} tone="danger" />
        <MatchBar label="Shielded copy" value={v.target_similarity} threshold={report.target_different_below} tone="warning" />
      </View>
    </Card>
  );
}

function Running({ job }: { job: ShieldJobDto }) {
  const { colors: c } = useTheme();
  const steps = ["Finding your face", "Cloaking your identity", "Testing it like a face-swap app would"];
  const current = job.progress < 0.05 ? 0 : job.progress < 0.9 ? 1 : 2;
  return (
    <Card padding={20}>
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <ShieldHalf size={26} color={c.accentText} />
          <View style={{ flex: 1 }}>
            <Text variant="heading">{job.status === "pending" ? "Waiting to start…" : "Shielding your photo…"}</Text>
            <Text variant="callout" tone="muted">
              {`${Math.round(job.progress * 100)}% · usually 1–3 minutes`}
            </Text>
          </View>
        </View>
        <ProgressBar value={job.progress} height={8} />
        <View style={{ gap: 6 }}>
          {steps.map((s, i) => (
            <Text key={s} variant="callout" tone={i === current ? "default" : i < current ? "success" : "subtle"} weight={i === current ? "semibold" : "regular"}>
              {`${i < current ? "✓" : i === current ? "•" : "○"}  ${s}`}
            </Text>
          ))}
        </View>
        <Text variant="caption" tone="muted">
          You can leave this screen. The server keeps working, and you&apos;ll find it under Recent.
        </Text>
      </View>
    </Card>
  );
}

function Result({ job, report }: { job: ShieldJobDto; report: ShieldReportDto }) {
  const level = LEVEL[report.protection_level];
  const local = originalFor(job.shield_id);
  const { data: fetchedOriginal, isLoading: originalLoading } = useShieldOriginal(job.shield_id, job.image_id);
  const { data: shielded, isLoading: shieldedLoading } = useShieldedImage(job.shield_id, true);
  const social = report.variants.find((v) => v.name === "social_1080") ?? report.variants[0];
  const validatorStillMatches = social?.validator_similarity !== null && (social?.validator_similarity ?? 0) >= report.validator_same_from;

  return (
    <>
      <Card padding={20} style={{ overflow: "hidden" }}>
        <View style={{ gap: 10 }}>
          <Pill tone={level.tone} icon={report.protection_level === "strong" ? ShieldCheck : CircleAlert}>
            {level.label}
          </Pill>
          <Text variant="callout">{report.summary}</Text>
        </View>
      </Card>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <Photo uri={local ?? fetchedOriginal} label="Original" loading={!local && originalLoading} />
        <Photo uri={shielded} label="Shielded" loading={shieldedLoading} />
      </View>

      <SectionHeader title="What a face-swap app sees" />
      <Text variant="callout" tone="muted" style={{ marginTop: -6 }}>
        {`Identity match on ${report.target_model}, the model most face-swap tools copy faces with. Under ${Math.round(
          report.target_different_below * 100,
        )}% it reads a different person.`}
      </Text>
      {report.variants.map((v) => (
        <VariantCard key={v.name} v={v} report={report} />
      ))}

      <Callout tone={validatorStillMatches ? "neutral" : "success"} icon={ScanFace} title="Independent check">
        {`An unrelated face model (${report.validator_model}) that the shield never trained against matches the posted copy at ${pct(
          social?.validator_similarity ?? null,
        )} (it reads "same person" from ${Math.round(report.validator_same_from * 100)}%). ${
          validatorStillMatches
            ? "So tools built on other face models may still recognise you: the shield is aimed at ArcFace-based tools."
            : "So the change also confused a model it wasn't built against."
        }`}
      </Callout>

      <Card padding={16}>
        <Text variant="bodyStrong" style={{ marginBottom: 8 }}>
          Image quality
        </Text>
        <KeyValue label="Largest change to a pixel" value={`${report.quality.max_pixel_change} / 255`} />
        <KeyValue label="Similarity to your original (SSIM)" value={report.quality.ssim.toFixed(3)} />
        <KeyValue label="Face area (SSIM)" value={report.quality.face_ssim.toFixed(3)} />
        <KeyValue label="Signal to noise (PSNR)" value={`${report.quality.psnr_db.toFixed(1)} dB`} />
        <KeyValue label="Faces shielded" value={`${report.faces_protected} of ${report.faces_detected}`} />
        <KeyValue label="Strength" value={`${strengthLabel(job.strength)} (${report.epsilon_255}/255)`} />
        {!!job.output && <KeyValue label="File" value={`JPEG · ${job.output.width}×${job.output.height} · ${formatBytes(job.output.file_size_bytes)}`} />}
        <KeyValue label="Location and camera data" value={report.metadata_removed ? "Removed" : "Kept"} />
      </Card>

      <Callout tone="info" icon={Info} title="Good to know">
        {report.limitations}
      </Callout>

      <ShieldConsentCard shieldId={job.shield_id} />
    </>
  );
}

export default function ShieldJob() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const { data: job, isLoading, error } = useShieldJob(id);
  const { data: shielded } = useShieldedImage(id, job?.status === "completed");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const save = async () => {
    if (!shielded) return;
    try {
      await saveShielded(shielded, "shielded-photo.jpg");
      haptic.success();
    } catch (e) {
      toast.error("Couldn't save the photo", { description: (e as Error).message });
    }
  };

  const remove = async () => {
    if (!id) return;
    setDeleting(true);
    try {
      await backend.shield.remove(id);
      await qc.invalidateQueries({ queryKey: ["shield"] });
      toast.success("Deleted from the server");
      router.back();
    } catch (e) {
      toast.error("Couldn't delete it", { description: (e as Error).message });
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const completed = job?.status === "completed" && !!job.report;

  return (
    <StackScreen
      title="Deepfake shield"
      footer={
        completed ? (
          <>
            <Button variant="outline" size="lg" icon={Trash2} onPress={() => setConfirmDelete(true)} accessibilityLabel="Delete from the server" />
            <Button size="lg" block style={{ flex: 1 }} icon={Download} disabled={!shielded} onPress={save}>
              Save shielded photo
            </Button>
          </>
        ) : job?.status === "failed" ? (
          <Button size="lg" block style={{ flex: 1 }} icon={RotateCcw} onPress={() => router.replace("/shield")}>
            Try another photo
          </Button>
        ) : undefined
      }
    >
      {isLoading ? (
        <Skeleton height={180} />
      ) : !job ? (
        <Callout tone="danger" icon={CircleAlert} title="Couldn't load this shield">
          {(error as Error | null)?.message ?? "It may have been deleted."}
        </Callout>
      ) : isShieldRunning(job) ? (
        <Running job={job} />
      ) : job.status === "failed" ? (
        <Callout tone="danger" icon={CircleAlert} title="The shield didn't finish">
          {job.error_message ?? "Something went wrong on the server."}
        </Callout>
      ) : job.report ? (
        <Result job={job} report={job.report} />
      ) : null}

      <Sheet
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete from the server?"
        footer={
          <>
            <Button block size="lg" variant="danger" icon={Trash2} loading={deleting} onPress={remove}>
              Delete
            </Button>
            <Button block variant="ghost" onPress={() => setConfirmDelete(false)}>
              Cancel
            </Button>
          </>
        }
      >
        <Text variant="callout" tone="muted">
          Removes the shielded copy and its report from your server. Save it first if you want to keep it. Your original upload stays in your server
          library.
        </Text>
      </Sheet>
    </StackScreen>
  );
}
