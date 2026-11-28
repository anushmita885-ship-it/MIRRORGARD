import { useMemo, useState } from "react";
import { Alert, Linking, Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ChevronRight, Ellipsis, ExternalLink, EyeOff, FileQuestion, GitCompareArrows, History, ScanSearch, SquarePen, Trash2 } from "lucide-react-native";
import { CompareView, IntegrityReportView } from "@/components/domain/analysis";
import { KIND_TONE } from "@/components/domain/evidence";
import { CopyValue, FingerprintCard } from "@/components/domain/fingerprint";
import { SensitiveImage } from "@/components/media/sensitive-image";
import { StackScreen } from "@/components/layout/screen";
import { Button, IconButton } from "@/components/ui/button";
import { TextField } from "@/components/ui/inputs";
import { KeyValue, ListGroup, ListRow } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Card, EmptyState, Pill, SectionHeader, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import type { ItemRef } from "@/lib/api/contract";
import type { ComparisonResult } from "@/lib/api/types";
import { formatBytes } from "@/lib/files";
import { EVIDENCE_KIND_LABEL, formatDateTime } from "@/lib/format";
import { isImage } from "@/lib/imaging/media";
import { useApiMutation, useAudit, useEvidence, useEvidenceItem, useIncident, useMedia } from "@/lib/queries";
import { toast } from "@/lib/toast";
import { useColors } from "@/theme";

const AUDIT_LABEL: Record<string, string> = {
  uploaded: "Added to vault",
  fingerprinted: "Fingerprinted",
  viewed: "Viewed",
  analysed: "Analysed",
  exported: "Exported",
  included_in_report: "Included in a report",
  deleted: "Deleted",
};

export default function EvidenceDetail() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: item, isLoading, isError } = useEvidenceItem(id);
  const { data: incident } = useIncident(item?.incidentId ?? "");
  const { data: siblings = [] } = useEvidence({ incidentId: item?.incidentId });
  const { data: media = [] } = useMedia();
  const { data: audit = [] } = useAudit({ evidenceId: id });

  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState("");
  const [note, setNote] = useState("");
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);

  const original = useMemo((): (ItemRef & { blobKey?: string; label: string }) | undefined => {
    const ev = siblings.find((e) => e.kind === "original" && e.id !== id && e.fingerprint);
    if (ev) return { refType: "evidence", refId: ev.id, blobKey: ev.blobKey, label: ev.label };
    const m = media.find((x) => incident?.linkedMediaIds.includes(x.id));
    if (m) return { refType: "media", refId: m.id, blobKey: m.blobKey, label: m.title };
    return undefined;
  }, [siblings, media, incident, id]);

  const analyse = useApiMutation(() => api.evidence.analyse(id, original ? { refType: original.refType, refId: original.refId } : undefined), { success: "Analysis complete" });
  // The reference is passed in at call time: closures must not dereference values that may still be loading.
  const compare = useApiMutation((ref: ItemRef) => api.evidence.compare(ref, { refType: "evidence", refId: id }));
  const update = useApiMutation((patch: { label?: string; note?: string; sensitive?: boolean }) => api.evidence.update(id, patch), { success: "Saved" });
  const remove = useApiMutation(() => api.evidence.remove(id));

  if (isLoading) {
    return (
      <StackScreen>
        <Skeleton height={300} rounded={20} />
        <Skeleton height={120} rounded={20} />
      </StackScreen>
    );
  }
  if (isError || !item) {
    return (
      <StackScreen>
        <EmptyState icon={FileQuestion} title="Evidence not found" body="It may have been deleted." />
      </StackScreen>
    );
  }

  const image = !!item.mimeType && isImage(item.mimeType);
  const canCompare = image && !!original && item.kind !== "original" && !!item.fingerprint;

  return (
    <StackScreen actions={<IconButton icon={Ellipsis} accessibilityLabel="Evidence options" size={40} onPress={() => setMenu(true)} />}>
      <View style={{ gap: 8 }}>
        <Pill tone={KIND_TONE[item.kind]} dot>
          {EVIDENCE_KIND_LABEL[item.kind]}
        </Pill>
        <Text variant="title">{item.label}</Text>
        {!!incident && (
          <Pressable onPress={() => router.push({ pathname: "/case/[id]", params: { id: incident.id } })} accessibilityRole="link" style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text variant="callout" tone="accent" weight="semibold" numberOfLines={1}>
              {incident.title}
            </Text>
            <ChevronRight size={16} color={c.accentText} />
          </Pressable>
        )}
      </View>

      {item.blobKey ? (
        <SensitiveImage blobKey={item.blobKey} alt={item.label} sensitive={item.sensitive} evidenceId={item.id} fit="contain" style={{ width: "100%", aspectRatio: 1 }} />
      ) : item.url ? (
        <Card>
          <View style={{ gap: 12 }}>
            <CopyValue label="Link" value={item.url} />
            <Button
              variant="outline"
              size="sm"
              icon={ExternalLink}
              onPress={() =>
                Alert.alert("Open this link?", "It may show the harmful content. You can always come back.", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Open", onPress: () => Linking.openURL(item.url!) },
                ])
              }
            >
              Open link
            </Button>
          </View>
        </Card>
      ) : null}

      {!!item.note && (
        <Card tone="muted">
          <Text variant="body">{item.note}</Text>
        </Card>
      )}

      <Card>
        <KeyValue label="Captured" value={formatDateTime(item.capturedAt)} />
        <KeyValue label="Added" value={formatDateTime(item.addedAt)} />
        {!!item.sourcePlatform && <KeyValue label="Where" value={item.sourcePlatform} />}
        {!!item.fileName && <KeyValue label="File" value={item.fileName} />}
        {item.size !== undefined && <KeyValue label="Size" value={formatBytes(item.size)} />}
      </Card>

      {!!item.fingerprint && <FingerprintCard fp={item.fingerprint} />}

      {!!canCompare && (
        <View style={{ gap: 12 }}>
          <SectionHeader title="Compare with the original" />
          {comparison ? (
            <CompareView comparison={comparison} original={{ blobKey: original?.blobKey, label: original?.label ?? "Original" }} suspect={{ blobKey: item.blobKey, label: item.label, evidenceId: item.id }} sensitive={item.sensitive} />
          ) : (
            <Card>
              <View style={{ gap: 12 }}>
                <Text variant="callout" tone="muted">
                  See how similar this is to “{original?.label}”, and where it changed.
                </Text>
                <Button
                  icon={GitCompareArrows}
                  loading={compare.isPending}
                  onPress={async () => {
                    try {
                      if (original) setComparison(await compare.mutateAsync({ refType: original.refType, refId: original.refId }));
                    } catch {
                      /* toast shown by the mutation */
                    }
                  }}
                >
                  Compare now
                </Button>
              </View>
            </Card>
          )}
        </View>
      )}

      {!!image && (
        <View style={{ gap: 12 }}>
          <SectionHeader title="Integrity check" action={item.integrity ? "Run again" : undefined} onAction={() => analyse.mutate()} />
          {item.integrity ? (
            <IntegrityReportView report={item.integrity} sensitive={item.sensitive} />
          ) : (
            <Card>
              <View style={{ gap: 12 }}>
                <Text variant="callout" tone="muted">
                  Look for signs of editing or AI generation: metadata, compression and an error-level map{original ? ", plus a comparison with your original" : ""}.
                </Text>
                <Button icon={ScanSearch} loading={analyse.isPending} onPress={() => analyse.mutate()}>
                  Check this image
                </Button>
              </View>
            </Card>
          )}
        </View>
      )}

      {audit.length > 0 && (
        <View style={{ gap: 12 }}>
          <SectionHeader title="Handling history" />
          <ListGroup footer="Every view, analysis and export of this item is logged, so you can show it was handled carefully.">
            {audit.slice(0, 8).map((a) => (
              <ListRow key={a.id} icon={History} iconTone="neutral" title={AUDIT_LABEL[a.action] ?? a.action} subtitle={[formatDateTime(a.at), a.detail].filter(Boolean).join(" · ")} />
            ))}
          </ListGroup>
        </View>
      )}

      <Sheet open={menu} onClose={() => setMenu(false)} title="Evidence options">
        <ListGroup>
          <ListRow
            icon={SquarePen}
            title="Edit description and notes"
            onPress={() => {
              setMenu(false);
              setLabel(item.label);
              setNote(item.note ?? "");
              setTimeout(() => setEditing(true), 250);
            }}
          />
          <ListRow icon={EyeOff} title="Blur this item" toggle={{ value: item.sensitive, onChange: (v) => update.mutate({ sensitive: v }) }} />
          <ListRow
            icon={Trash2}
            destructive
            title="Delete from vault"
            onPress={() => {
              setMenu(false);
              Alert.alert("Delete this evidence?", "The file and its fingerprints will be removed from this phone. Exported copies aren't affected.", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Delete",
                  style: "destructive",
                  onPress: async () => {
                    await remove.mutateAsync();
                    toast.success("Evidence deleted");
                    router.back();
                  },
                },
              ]);
            }}
          />
        </ListGroup>
      </Sheet>

      <Sheet
        open={editing}
        onClose={() => setEditing(false)}
        title="Edit evidence"
        footer={
          <Button
            block
            size="lg"
            loading={update.isPending}
            onPress={async () => {
              await update.mutateAsync({ label: label.trim() || item.label, note: note.trim() });
              setEditing(false);
            }}
          >
            Save
          </Button>
        }
      >
        <TextField label="Description" value={label} onChangeText={setLabel} />
        <TextField label="Notes" value={note} onChangeText={setNote} multiline />
      </Sheet>
    </StackScreen>
  );
}
