import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert, FileSearch, Info, Layers, RotateCcw, ScanFace, ScanSearch, Sparkles, Trash2 } from "lucide-react-native";
import { CheckedImage, FacesList, MetadataFacts, SectionCard, VerdictCard } from "@/components/domain/image-check";
import { StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { KeyValue } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Callout, Card, ProgressBar, SectionHeader, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { backend } from "@/lib/api/backend";
import type { ImageCheckJobDto, ImageCheckReportDto } from "@/lib/api/backend";
import { haptic } from "@/lib/haptics";
import { STAGES, checkedPhotoFor, isCheckRunning, stageState, useCheckHeatmap, useCheckedPhoto, useImageCheck } from "@/lib/image-check";
import { toast } from "@/lib/toast";
import { useTheme } from "@/theme";

function Running({ job }: { job: ImageCheckJobDto }) {
  const { colors: c } = useTheme();
  return (
    <Card padding={20}>
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <ScanSearch size={26} color={c.accentText} />
          <View style={{ flex: 1 }}>
            <Text variant="heading">{job.status === "pending" ? "Waiting to start…" : "Checking your image…"}</Text>
            <Text variant="callout" tone="muted">
              {`${Math.round(job.progress * 100)}% · usually 1–3 minutes, longer for large photos`}
            </Text>
          </View>
        </View>
        <ProgressBar value={job.progress} height={8} />
        <View style={{ gap: 6 }}>
          {STAGES.map((s) => {
            const state = job.status === "pending" ? -1 : stageState(job.stage, s.stage);
            return (
              <Text key={s.stage} variant="callout" tone={state === 0 ? "default" : state > 0 ? "success" : "subtle"} weight={state === 0 ? "semibold" : "regular"}>
                {`${state > 0 ? "✓" : state === 0 ? "•" : "○"}  ${s.label}`}
              </Text>
            );
          })}
        </View>
        <Text variant="caption" tone="muted">
          You can leave this screen. The server keeps working, and you&apos;ll find the report under Recent checks.
        </Text>
      </View>
    </Card>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

function Report({ job, report }: { job: ImageCheckJobDto; report: ImageCheckReportDto }) {
  const checkId = String(job.check_id);
  const local = checkedPhotoFor(checkId);
  const { data: fetched, isLoading } = useCheckedPhoto(checkId, String(job.image_id));
  const { data: heatmap } = useCheckHeatmap(checkId, report.manipulation.heatmap_available);
  const face = report.face_manipulation;
  const t = report.thresholds;

  return (
    <>
      <VerdictCard overall={report.overall} />

      <CheckedImage
        uri={local ?? fetched}
        loading={!local && isLoading}
        width={report.image.width}
        height={report.image.height}
        heatmapUri={heatmap}
        faces={face.faces.filter((f) => f.score !== null)}
      />

      <SectionHeader title="What each check found" />
      <SectionCard icon={Sparkles} name="AI-generated image" section={report.ai_generated} thresholds={t.ai_generated} />
      <SectionCard icon={ScanFace} name="Deepfake / face swap" section={face} thresholds={t.face_manipulation}>
        <FacesList faces={face.faces} />
      </SectionCard>
      <SectionCard icon={Layers} name="Edits and pasted-in areas" section={report.manipulation} thresholds={t.manipulation} />
      <SectionCard icon={FileSearch} name="File details" section={report.metadata}>
        <MetadataFacts facts={report.metadata.facts} />
      </SectionCard>

      <Card padding={16}>
        <Text variant="bodyStrong" style={{ marginBottom: 6 }}>
          How the result was decided
        </Text>
        <Text variant="caption" tone="muted" style={{ marginBottom: 8 }}>
          Scores from different models aren&apos;t averaged. Each model&apos;s score is put in a band, then the first rule that applies decides: AI
          generation, then a face finding, then an edit finding. Unsure scores, or checks that couldn&apos;t run, make the result inconclusive. &quot;No
          strong signals&quot; never means &quot;authentic&quot;.
        </Text>
        <KeyValue label="AI-generated: unsure from / signal from" value={`${pct(t.ai_generated.low)} / ${pct(t.ai_generated.high)}`} />
        <KeyValue label="Face swap: unsure from / signal from" value={`${pct(t.face_manipulation.low)} / ${pct(t.face_manipulation.high)}`} />
        <KeyValue label="Edits: unsure from / signal from" value={`${pct(t.manipulation.low)} / ${pct(t.manipulation.high)}`} />
        <KeyValue label="Checked in" value={`${report.duration_seconds.toFixed(0)} s on your server`} />
      </Card>

      <Callout tone="info" icon={Info} title="Good to know">
        {report.limitations.join(" ")}
      </Callout>

      <Card padding={16}>
        <Text variant="bodyStrong" style={{ marginBottom: 6 }}>
          Models used
        </Text>
        {report.models.map((m) => (
          <View key={m.key} style={{ paddingVertical: 6, gap: 1 }}>
            <Text variant="callout" weight="medium">
              {m.name}
            </Text>
            <Text variant="caption" tone="muted">
              {`Version ${m.version} · ${m.licence}`}
            </Text>
          </View>
        ))}
      </Card>
    </>
  );
}

export default function ImageCheckResult() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const { data: job, isLoading, error } = useImageCheck(id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const remove = async () => {
    if (!id) return;
    setDeleting(true);
    try {
      await backend.imageCheck.remove(id);
      void qc.invalidateQueries({ queryKey: ["image-check", "list"] });
      haptic.success();
      toast.success("Report deleted from the server");
      // Reached by `replace` after starting a check, so there may be nothing to go back to.
      if (router.canGoBack()) router.back();
      else router.replace("/image-check");
      // Forget the deleted job once this screen has gone (removing it while mounted refetches it: a 404).
      setTimeout(() => qc.removeQueries({ queryKey: ["image-check", "job", id] }), 1000);
    } catch (e) {
      toast.error("Couldn't delete it", { description: (e as Error).message });
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const done = !!job && !isCheckRunning(job);

  return (
    <StackScreen
      title="Check on Image"
      footer={
        done ? (
          <>
            <Button variant="outline" size="lg" icon={Trash2} onPress={() => setConfirmDelete(true)} accessibilityLabel="Delete the report from the server" />
            <Button size="lg" block style={{ flex: 1 }} icon={RotateCcw} onPress={() => router.replace("/image-check")}>
              Check another image
            </Button>
          </>
        ) : undefined
      }
    >
      {isLoading ? (
        <Skeleton height={180} />
      ) : !job ? (
        <Callout tone="danger" icon={CircleAlert} title="Couldn't load this check">
          {(error as Error | null)?.message ?? "It may have been deleted."}
        </Callout>
      ) : isCheckRunning(job) ? (
        <Running job={job} />
      ) : job.status === "failed" ? (
        <Callout tone="danger" icon={CircleAlert} title="The check didn't finish">
          {job.error_message ?? "Something went wrong on the server. No result was produced."}
        </Callout>
      ) : job.report ? (
        <Report job={job} report={job.report} />
      ) : (
        <Callout tone="warning" icon={CircleAlert} title="No report">
          The server finished but didn&apos;t return a readable report. Try checking the image again.
        </Callout>
      )}

      <Sheet
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this report?"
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
          Removes the report and its highlighted area from your server. The uploaded image stays in your private server library.
        </Text>
      </Sheet>
    </StackScreen>
  );
}
