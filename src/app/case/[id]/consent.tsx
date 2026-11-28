import { useMemo, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { BadgeCheck, Flag, ShieldPlus } from "lucide-react-native";
import { ConsentEntryCard, ConsentFields } from "@/components/domain/consent";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { ChipGroup, Field, TextField } from "@/components/ui/inputs";
import { Sheet } from "@/components/ui/sheet";
import { Callout, EmptyState, Skeleton } from "@/components/ui/surface";
import { api } from "@/lib/api";
import type { ConsentDeclaration } from "@/lib/api/types";
import { useApiMutation, useConsent, useIncident, useMedia } from "@/lib/queries";

export default function CaseConsent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: incident } = useIncident(id);
  const { data: media = [] } = useMedia();
  const { data: all = [], isLoading } = useConsent();

  const linked = media.filter((m) => incident?.linkedMediaIds.includes(m.id));
  const entries = useMemo(() => all.filter((e) => e.incidentId === id || incident?.linkedMediaIds.includes(e.mediaId)), [all, id, incident]);
  const title = (mid: string) => media.find((m) => m.id === mid)?.title;

  const [open, setOpen] = useState(false);
  const [mediaId, setMediaId] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [declaration, setDeclaration] = useState<ConsentDeclaration | null>(null);

  const link = useApiMutation((ids: string[]) => api.incidents.update(id, { linkedMediaIds: ids }), { success: "Photo linked to this case" });
  const append = useApiMutation(api.consent.append, { success: "Added to your consent ledger" });

  const start = () => {
    const first = linked[0];
    setMediaId(first ? [first.id] : []);
    setDeclaration(first ? { ...first.consent } : null);
    setNote(incident ? `Misuse reported: ${incident.title}` : "");
    setOpen(true);
  };

  return (
    <StackScreen
      title="Consent record"
      footer={
        linked.length ? (
          <Button size="lg" block style={{ flex: 1 }} icon={Flag} onPress={start}>
            Record misuse
          </Button>
        ) : undefined
      }
    >
      <PageIntro
        title="How it was meant to be used"
        body="Your own timestamped account of where a photo was shared and what you allowed. Each entry is chained by hash, so later changes can be detected."
      />
      <Callout tone="neutral">This is a record of your declarations, not legal proof of consent or ownership.</Callout>

      {!linked.length && (
        <View style={{ gap: 12 }}>
          {media.length ? (
            <Field label="Which protected photo is the original?" hint="Linking a photo connects its consent record to this case">
              <ChipGroup value={[]} onChange={(v) => incident && link.mutate([...incident.linkedMediaIds, ...v])} options={media.map((m) => ({ value: m.id, label: m.title }))} />
            </Field>
          ) : (
            <EmptyState
              icon={ShieldPlus}
              title="Protect the original first"
              body="Consent records belong to a protected photo. Register the original (fingerprint only is fine) and link it here."
              action={<Button onPress={() => router.push("/photo/register")}>Protect a photo</Button>}
            />
          )}
        </View>
      )}

      {isLoading ? (
        <Skeleton height={160} rounded={20} />
      ) : entries.length ? (
        entries.map((e) => <ConsentEntryCard key={e.id} entry={e} mediaTitle={title(e.mediaId)} />)
      ) : linked.length ? (
        <EmptyState icon={BadgeCheck} title="No entries for this case yet" body="Record that this photo was misused, alongside how you originally shared it." />
      ) : null}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Record misuse"
        description="We'll add a timestamped entry to the ledger for this photo."
        footer={
          <Button
            block
            size="lg"
            loading={append.isPending}
            disabled={!mediaId[0] || !declaration}
            onPress={async () => {
              await append.mutateAsync({ mediaId: mediaId[0], type: "misuse_reported", declaration: declaration!, note: note.trim() || undefined, incidentId: id });
              setOpen(false);
            }}
          >
            Add to ledger
          </Button>
        }
      >
        {linked.length > 1 && (
          <Field label="Photo">
            <ChipGroup
              multiple={false}
              value={mediaId}
              onChange={(v) => {
                setMediaId(v);
                const m = linked.find((x) => x.id === v[0]);
                if (m) setDeclaration({ ...m.consent });
              }}
              options={linked.map((m) => ({ value: m.id, label: m.title }))}
            />
          </Field>
        )}
        <TextField label="What happened" value={note} onChangeText={setNote} multiline />
        {!!declaration && <ConsentFields value={declaration} onChange={setDeclaration} />}
      </Sheet>
    </StackScreen>
  );
}
