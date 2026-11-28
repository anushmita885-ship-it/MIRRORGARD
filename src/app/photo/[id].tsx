import { useState } from "react";
import { Alert, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { BadgeCheck, CloudUpload, Globe, ImageOff, ShieldCheck, SquarePen, Trash2, Undo2 } from "lucide-react-native";
import { ConsentEntryCard, ConsentFields } from "@/components/domain/consent";
import { FingerprintCard } from "@/components/domain/fingerprint";
import { DnaGlyph } from "@/components/media/dna-glyph";
import { SensitiveImage } from "@/components/media/sensitive-image";
import { StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Card, EmptyState, Pill, SectionHeader, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import { useSyncRecord } from "@/lib/api/backend";
import type { ConsentDeclaration } from "@/lib/api/types";
import { formatDate, formatRelative } from "@/lib/format";
import { useApiMutation, useConsent, useMediaItem } from "@/lib/queries";
import { radius, useColors } from "@/theme";

const STOPNCII_LABEL = { not_started: "Not started", prepared: "Prepared", submitted: "Case created" } as const;

export default function PhotoDetail() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: m, isLoading, isError } = useMediaItem(id);
  const { data: ledger = [] } = useConsent({ mediaId: id });
  const sync = useSyncRecord("media", id);

  const [editing, setEditing] = useState(false);
  const [consent, setConsent] = useState<ConsentDeclaration | null>(null);

  const scan = useApiMutation(() => api.discovery.start([id]), { success: "Scan started. Results appear in Exposure scan." });
  const update = useApiMutation((d: ConsentDeclaration) => api.media.update(id, { consent: d }), { success: "Consent record updated" });
  const withdraw = useApiMutation(
    (declaration: ConsentDeclaration) => api.consent.append({ mediaId: id, type: "withdrawn", declaration, note: "I withdraw any permission to use this photo." }),
    { success: "Withdrawal recorded in your ledger" },
  );
  const remove = useApiMutation(() => api.media.remove(id));

  if (isLoading) {
    return (
      <StackScreen>
        <Skeleton height={280} rounded={20} />
      </StackScreen>
    );
  }
  if (isError || !m) {
    return (
      <StackScreen>
        <EmptyState icon={ImageOff} title="Photo not found" />
      </StackScreen>
    );
  }

  return (
    <StackScreen title="Protected photo">
      {!!m.storedCopy && m.blobKey ? (
        <SensitiveImage blobKey={m.blobKey} alt={m.title} fit="contain" style={{ width: "100%", aspectRatio: 1 }} />
      ) : (
        <View style={{ alignItems: "center", justifyContent: "center", gap: 12, paddingVertical: 28, borderRadius: radius.xl, backgroundColor: c.accentSoft }}>
          <DnaGlyph hash={m.fingerprint.pHash} size={130} />
          <Text variant="caption" tone="muted">
            Fingerprint only. No copy of this photo is stored.
          </Text>
        </View>
      )}

      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          <Pill tone="success" icon={ShieldCheck} size="sm">
            Protected
          </Pill>
          <Pill size="sm">{m.storedCopy ? "Private copy kept" : "Fingerprint only"}</Pill>
          {!!sync?.syncedAt && (
            <Pill tone="info" icon={CloudUpload} size="sm">
              Backed up
            </Pill>
          )}
        </View>
        <Text variant="title">{m.title}</Text>
        <Text variant="callout" tone="muted">
          Added {formatDate(m.addedAt)} · {m.kind === "video" ? "Video" : "Image"}
        </Text>
      </View>

      <ListGroup>
        <ListRow
          icon={Globe}
          iconTone="info"
          title="Scan the web for copies"
          subtitle={
            m.discovery.openMatches
              ? `${m.discovery.openMatches} match${m.discovery.openMatches === 1 ? "" : "es"} to review`
              : m.discovery.lastScanAt
                ? `Last scanned ${formatRelative(m.discovery.lastScanAt)}`
                : "Never scanned"
          }
          value={scan.isPending ? "Starting…" : undefined}
          onPress={async () => {
            if (m.discovery.openMatches) return router.push("/discovery");
            await scan.mutateAsync();
            router.push("/discovery");
          }}
        />
        <ListRow
          icon={ShieldCheck}
          iconTone="accent"
          title="StopNCII protection"
          subtitle={m.protection.caseRef ? `Case ${m.protection.caseRef}` : STOPNCII_LABEL[m.protection.stopNcii]}
          onPress={() => router.push("/prevention")}
        />
      </ListGroup>

      <FingerprintCard fp={m.fingerprint} />

      <View style={{ gap: 12 }}>
        <SectionHeader
          title="Consent ledger"
          action="Update"
          onAction={() => {
            setConsent({ ...m.consent });
            setEditing(true);
          }}
        />
        {ledger.length ? (
          ledger.map((e) => <ConsentEntryCard key={e.id} entry={e} />)
        ) : (
          <Card tone="muted">
            <Text variant="callout" tone="muted">
              No entries yet. Record where you shared this photo and what you allowed.
            </Text>
          </Card>
        )}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            size="sm"
            variant="outline"
            icon={SquarePen}
            onPress={() => {
              setConsent({ ...m.consent });
              setEditing(true);
            }}
          >
            Update consent
          </Button>
          <Button
            size="sm"
            variant="outline"
            icon={Undo2}
            loading={withdraw.isPending}
            onPress={() =>
              Alert.alert("Record that you withdraw consent?", "This adds a timestamped entry to the ledger. Earlier entries stay, so the history is complete.", [
                { text: "Cancel", style: "cancel" },
                { text: "Record", onPress: () => withdraw.mutate(m.consent) },
              ])
            }
          >
            Withdraw
          </Button>
        </View>
        <ListGroup>
          <ListRow icon={BadgeCheck} iconTone="success" title="Open the full ledger" subtitle="Verify that no entry has been changed" onPress={() => router.push("/ledger")} />
        </ListGroup>
      </View>

      <Button
        variant="danger"
        icon={Trash2}
        block
        onPress={() =>
          Alert.alert("Stop protecting this photo?", "Its fingerprints, any stored copy and its consent entries will be deleted from this phone.", [
            { text: "Cancel", style: "cancel" },
            {
              text: "Delete",
              style: "destructive",
              onPress: async () => {
                await remove.mutateAsync();
                router.back();
              },
            },
          ])
        }
      >
        Delete protected photo
      </Button>

      <Sheet
        open={editing}
        onClose={() => setEditing(false)}
        title="How it can be used"
        description="Saving adds a new, timestamped entry. Old entries are kept."
        footer={
          <Button
            block
            size="lg"
            loading={update.isPending}
            onPress={async () => {
              await update.mutateAsync(consent!);
              setEditing(false);
            }}
          >
            Save to ledger
          </Button>
        }
      >
        {!!consent && <ConsentFields value={consent} onChange={setConsent} />}
      </Sheet>
    </StackScreen>
  );
}
