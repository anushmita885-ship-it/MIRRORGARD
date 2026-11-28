import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Check, FileText, Image as ImageIcon, Link2, MessageSquareWarning, ScanSearch, Smartphone, Video, type LucideIcon } from "lucide-react-native";
import { FilePickerCard } from "@/components/media/file-picker";
import { StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { ChipGroup, DateField, Field, OptionCard, TextField } from "@/components/ui/inputs";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Callout } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import type { EvidenceKind, LocalFile } from "@/lib/api/types";
import { EVIDENCE_KIND_OPTIONS, PLATFORM_OPTIONS } from "@/lib/constants";
import { EVIDENCE_KIND_LABEL } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { useApiMutation, useIncident, useIncidents } from "@/lib/queries";

const KIND_ICON: Record<EvidenceKind, LucideIcon> = {
  suspected: ScanSearch,
  original: ImageIcon,
  screenshot: Smartphone,
  message: MessageSquareWarning,
  video: Video,
  document: FileText,
  url: Link2,
};

const KINDS: { value: EvidenceKind; hint: string }[] = [...EVIDENCE_KIND_OPTIONS, { value: "url", hint: "A link to where the content appears" }];

export default function AddEvidence() {
  const params = useLocalSearchParams<{ caseId?: string; kind?: EvidenceKind }>();
  const { data: incidents = [] } = useIncidents();
  const [caseId, setCaseId] = useState<string[]>(params.caseId ? [params.caseId] : []);
  const { data: incident } = useIncident(caseId[0] ?? "");
  const minor = !!incident && incident.involvesMinor !== "no";

  const [kind, setKind] = useState<EvidenceKind | undefined>(params.kind);
  const [file, setFile] = useState<LocalFile>();
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [platform, setPlatform] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [captured, setCaptured] = useState(new Date());
  const [sensitive, setSensitive] = useState(params.kind !== "message");

  const effectiveKind: EvidenceKind | undefined = minor ? "url" : kind;
  const isUrl = effectiveKind === "url";
  const add = useApiMutation(api.evidence.add, { success: (e) => (e.integrity ? "Saved and analysed" : "Evidence saved") });

  const valid = !!caseId[0] && !!effectiveKind && (isUrl ? /^https?:\/\/\S+/i.test(url.trim()) : !!file);

  const submit = async () => {
    if (!valid) return;
    const item = await add.mutateAsync({
      incidentId: caseId[0],
      kind: effectiveKind!,
      label: label.trim() || (isUrl ? url.trim().replace(/^https?:\/\//, "").slice(0, 60) : file?.name ?? EVIDENCE_KIND_LABEL[effectiveKind!]),
      note: note.trim() || undefined,
      file: isUrl ? undefined : file,
      url: isUrl ? url.trim() : undefined,
      sourcePlatform: platform[0],
      capturedAt: captured.toISOString(),
      sensitive,
    });
    haptic.success();
    if (item.integrity) router.replace({ pathname: "/evidence/[id]", params: { id: item.id } });
    else router.back();
  };

  const open = incidents.filter((i) => i.status !== "resolved");

  return (
    <StackScreen
      modal
      title="Add evidence"
      footer={
        <Button size="lg" block style={{ flex: 1 }} icon={Check} disabled={!valid} loading={add.isPending} onPress={submit}>
          {add.isPending ? (file ? "Fingerprinting…" : "Saving…") : "Save to vault"}
        </Button>
      }
    >
      {!params.caseId && (
        <Field label="Which case is this for?">
          {open.length ? (
            <View style={{ gap: 8 }}>
              {open.map((i) => (
                <OptionCard key={i.id} title={i.title} selected={caseId[0] === i.id} onPress={() => setCaseId([i.id])} />
              ))}
            </View>
          ) : (
            <Button variant="secondary" onPress={() => router.replace("/case/new")}>
              Start a case first
            </Button>
          )}
        </Field>
      )}

      {minor ? (
        <Callout tone="info" title="Links only for this case">
          Because someone under 18 may be involved, MIRRORGARD won&apos;t store images for this case. Save the link to where it appears instead.
        </Callout>
      ) : (
        <Field label="What are you adding?">
          <View style={{ gap: 8 }}>
            {KINDS.map((k) => (
              <OptionCard
                key={k.value}
                icon={KIND_ICON[k.value]}
                title={EVIDENCE_KIND_LABEL[k.value]}
                hint={k.hint}
                selected={kind === k.value}
                onPress={() => {
                  setKind(k.value);
                  setSensitive(k.value !== "message" && k.value !== "url" && k.value !== "document");
                }}
              />
            ))}
          </View>
        </Field>
      )}

      {!!effectiveKind && (
        <>
          {isUrl ? (
            <TextField label="Link" value={url} onChangeText={setUrl} placeholder="https://…" autoCapitalize="none" keyboardType="url" autoCorrect={false} />
          ) : (
            <FilePickerCard
              value={file}
              onChange={setFile}
              allowVideo={effectiveKind === "video" || effectiveKind === "suspected"}
              types={effectiveKind === "document" ? ["*/*"] : undefined}
              title={effectiveKind === "screenshot" || effectiveKind === "message" ? "Add a screenshot" : "Add the file"}
              sensitive={sensitive}
            />
          )}
          {effectiveKind === "suspected" && file && (
            <Text variant="caption" tone="muted">
              We&apos;ll fingerprint it and check it for signs of editing straight away, compared against your original if this case has one.
            </Text>
          )}
          <TextField label="Short description" value={label} onChangeText={setLabel} placeholder="e.g. Edited photo in Telegram channel" />
          <Field label="Where was it?">
            <ChipGroup multiple={false} scroll value={platform} onChange={setPlatform} options={PLATFORM_OPTIONS.map((p) => ({ value: p, label: p }))} />
          </Field>
          <DateField label="When was it captured or first seen?" value={captured} onChange={setCaptured} />
          <TextField label="Notes (optional)" value={note} onChangeText={setNote} multiline placeholder="Anything that might help later: who posted it, how many people saw it…" />
          <ListGroup>
            <ListRow title="Blur this item" subtitle="Keep it hidden until you choose to look" toggle={{ value: sensitive, onChange: setSensitive }} />
          </ListGroup>
        </>
      )}
    </StackScreen>
  );
}
