import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Cpu, FolderPlus, RotateCcw, ScanFace, ScanSearch } from "lucide-react-native";
import { CompareView, IntegrityReportView } from "@/components/domain/analysis";
import { FingerprintCard } from "@/components/domain/fingerprint";
import { FilePickerCard } from "@/components/media/file-picker";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { Field, OptionCard } from "@/components/ui/inputs";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Callout } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import { isLive, updateBackendPrefs, useBackendPrefs, useBackendStatus, useServerSession } from "@/lib/api/backend";
import type { LabResult } from "@/lib/api/contract";
import type { LocalFile } from "@/lib/api/types";
import { haptic } from "@/lib/haptics";
import { useApiMutation, useIncidents } from "@/lib/queries";
import { toast } from "@/lib/toast";

export default function ImageCheck() {
  const [file, setFile] = useState<LocalFile>();
  const [original, setOriginal] = useState<LocalFile>();
  const [result, setResult] = useState<LabResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const { data: incidents = [] } = useIncidents();
  const prefs = useBackendPrefs();
  useBackendStatus();
  const serverAccount = useServerSession();
  // Server checks need a server sign-in: the image is uploaded privately, then analysed.
  const serverAvailable = !!serverAccount && isLive("POST", "/integrity/upload") && isLive("POST", "/analysis");

  const save = useApiMutation(api.evidence.add, { success: "Saved to the case" });

  const run = async () => {
    if (!file) return;
    setBusy(true);
    try {
      setResult(await api.lab.analyse(file, original));
      haptic.success();
    } catch (e) {
      toast.error("Couldn't check this image", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setResult(null);
    setFile(undefined);
    setOriginal(undefined);
  };

  // The server's model-based Check on Image, handed the image picked here (if any).
  const deepCheck = (
    <ListGroup footer="Real AI models on your MIRRORGARD server: AI-generated images, face swaps and edited areas, with a full report. Asks before uploading.">
      <ListRow
        icon={ScanFace}
        iconTone="danger"
        title="Check on Image"
        subtitle="AI & deepfake detection"
        onPress={() =>
          router.push(
            file
              ? { pathname: "/image-check", params: { uri: file.uri, name: file.name, mimeType: file.mimeType, size: String(file.size ?? 0) } }
              : "/image-check",
          )
        }
      />
    </ListGroup>
  );

  return (
    <StackScreen
      title="Image check"
      footer={
        result ? (
          <>
            <Button variant="outline" size="lg" icon={RotateCcw} onPress={reset} accessibilityLabel="Check another image" />
            <Button size="lg" block style={{ flex: 1 }} icon={FolderPlus} onPress={() => setSaveOpen(true)}>
              Save to a case
            </Button>
          </>
        ) : (
          <Button size="lg" block style={{ flex: 1 }} icon={ScanSearch} disabled={!file} loading={busy} onPress={run}>
            {busy ? "Checking…" : "Check image"}
          </Button>
        )
      }
    >
      {!result ? (
        <>
          <PageIntro
            title="Was this image edited?"
            body="We look for explainable signs of editing or AI generation. Nothing is saved unless you choose to."
          />
          <Field label="The image you're worried about">
            <FilePickerCard value={file} onChange={setFile} allowVideo={false} title="Choose the suspected image" />
          </Field>
          <Field label="Your original (optional)" hint="Adding it lets us compare the two and show what changed">
            <FilePickerCard value={original} onChange={setOriginal} allowVideo={false} title="Choose your original photo" />
          </Field>
          {!!serverAvailable && (
            <ListGroup footer="Uploads the image to your MIRRORGARD server, where it's kept privately, for its AI-generation, face-manipulation and forensic checks. Off by default.">
              <ListRow
                icon={Cpu}
                iconTone="info"
                title="Add server checks"
                toggle={{ value: prefs.serverAnalysis, onChange: (v) => updateBackendPrefs({ serverAnalysis: v }) }}
              />
            </ListGroup>
          )}
          {deepCheck}
          <Callout tone="neutral">No tool can prove an image is real or fake. Use what you find here to describe the image when you report it.</Callout>
        </>
      ) : (
        <>
          {!!result.comparison && original && file && (
            <View style={{ gap: 10 }}>
              <Text variant="subheading">Compared with your original</Text>
              <CompareView comparison={result.comparison} original={{ uri: original.uri, label: original.name }} suspect={{ uri: file.uri, label: file.name }} />
            </View>
          )}
          <IntegrityReportView report={result.report} />
          <FingerprintCard fp={result.fingerprint} compareTo={result.original?.fingerprint.pHash} />
          {deepCheck}
        </>
      )}

      <Sheet open={saveOpen} onClose={() => setSaveOpen(false)} title="Save to which case?" description="We'll add the image as suspected evidence, fingerprinted and analysed.">
        {incidents
          .filter((i) => i.status !== "resolved")
          .map((i) => (
            <OptionCard
              key={i.id}
              title={i.title}
              selected={false}
              onPress={async () => {
                if (!file) return;
                // Original first, so the suspected image is analysed against it.
                if (original) await api.evidence.add({ incidentId: i.id, kind: "original", label: original.name, file: original, sensitive: true });
                const item = await save.mutateAsync({ incidentId: i.id, kind: "suspected", label: file.name, file, sensitive: true });
                setSaveOpen(false);
                router.replace({ pathname: "/evidence/[id]", params: { id: item.id } });
              }}
            />
          ))}
        <Button
          variant="secondary"
          icon={FolderPlus}
          block
          onPress={() => {
            setSaveOpen(false);
            router.push("/case/new");
          }}
        >
          Start a new case
        </Button>
      </Sheet>
    </StackScreen>
  );
}
