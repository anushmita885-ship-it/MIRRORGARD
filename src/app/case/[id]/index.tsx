import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { BadgeCheck, Baby, ChevronRight, Ellipsis, FileDown, Network, Plus, Send, SquarePen, Trash2 } from "lucide-react-native";
import { EvidenceTile } from "@/components/domain/evidence";
import { NextSteps, buildSteps } from "@/components/domain/next-steps";
import { CaseStatusPill } from "@/components/domain/status";
import { TakedownCard } from "@/components/domain/takedown-card";
import { Timeline } from "@/components/domain/timeline";
import { StackScreen } from "@/components/layout/screen";
import { GradientFill } from "@/components/ui/backdrop";
import { Button, IconButton } from "@/components/ui/button";
import { OptionCard, TextField } from "@/components/ui/inputs";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Callout, Card, EmptyState, Pill, SectionHeader, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import { useSyncRecord } from "@/lib/api/backend";
import type { IncidentStatus } from "@/lib/api/types";
import { ABUSE_TYPE_LABEL, INCIDENT_STATUS_LABEL, formatDate } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { useApiMutation, useConsent, useEvidence, useIncident, useLineage, useTakedowns, useTimeline } from "@/lib/queries";
import { radius, useColors } from "@/theme";

const TILE = 124;

export default function CaseHub() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: incident, isLoading, isError } = useIncident(id);
  const { data: evidence = [] } = useEvidence({ incidentId: id });
  const { data: takedowns = [] } = useTakedowns({ incidentId: id });
  const { data: timeline = [] } = useTimeline(id);
  const { data: allConsent = [] } = useConsent();
  const { data: lineage } = useLineage(id);
  const sync = useSyncRecord("incident", id);

  const [menu, setMenu] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [account, setAccount] = useState("");
  const [note, setNote] = useState("");

  const update = useApiMutation((patch: Parameters<typeof api.incidents.update>[1]) => api.incidents.update(id, patch), { success: "Case updated" });
  const addNote = useApiMutation((text: string) => api.incidents.addNote(id, text), { success: "Note added to the timeline" });
  const remove = useApiMutation(() => api.incidents.remove(id));

  const consent = useMemo(
    () => allConsent.filter((e) => e.incidentId === id || incident?.linkedMediaIds.includes(e.mediaId)),
    [allConsent, id, incident],
  );

  if (isLoading) {
    return (
      <StackScreen>
        <Skeleton height={28} width="40%" />
        <Skeleton height={40} />
        <Skeleton height={320} rounded={20} />
      </StackScreen>
    );
  }
  if (isError || !incident) {
    return (
      <StackScreen>
        <EmptyState icon={Network} title="Case not found" body="It may have been deleted." action={<Button onPress={() => router.replace("/cases")}>Go to cases</Button>} />
      </StackScreen>
    );
  }

  const steps = buildSteps({ incident, evidence, takedowns, timeline, consent });
  const imageNodes = lineage?.nodes.length ?? 0;
  const sortedEvidence = [...evidence].sort((a, b) => b.addedAt.localeCompare(a.addedAt));

  return (
    <StackScreen
      refreshable
      actions={<IconButton icon={Ellipsis} accessibilityLabel="Case options" size={40} onPress={() => setMenu(true)} />}
    >
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable onPress={() => setStatusOpen(true)} accessibilityRole="button" accessibilityLabel={`Status: ${INCIDENT_STATUS_LABEL[incident.status]}. Change`}>
            <CaseStatusPill status={incident.status} />
          </Pressable>
          <Text variant="caption" tone="subtle">
            Found {formatDate(incident.discoveredAt)}
          </Text>
          {!!sync?.remoteId && (
            <Text variant="caption" tone="subtle">
              {sync.dirty ? "· Changes not synced yet" : "· Synced with server"}
            </Text>
          )}
          {!sync?.remoteId && !!sync?.error && (
            <Text variant="caption" tone="danger" numberOfLines={1} style={{ flexShrink: 1 }}>
              · Not synced yet
            </Text>
          )}
        </View>
        <Text variant="title" accessibilityRole="header">
          {incident.title}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {incident.abuseTypes.map((t) => (
            <Pill key={t} size="sm">
              {ABUSE_TYPE_LABEL[t]}
            </Pill>
          ))}
          {incident.platforms.map((p) => (
            <Pill key={p} size="sm" tone="info">
              {p}
            </Pill>
          ))}
        </View>
      </View>

      {incident.involvesMinor !== "no" && (
        <Callout tone="info" icon={Baby} title="Under-18 safeguards are on">
          This case stores links only. Take It Down and Childline (1098) can help. See Support for details.
        </Callout>
      )}

      <NextSteps steps={steps} />

      <View style={{ gap: 12 }}>
        <SectionHeader
          title={`Evidence${evidence.length ? ` · ${evidence.length}` : ""}`}
          action={evidence.length ? "See all" : undefined}
          onAction={() => router.push({ pathname: "/case/[id]/evidence", params: { id } })}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }} style={{ marginHorizontal: -20 }}>
          <Pressable
            onPress={() => {
              haptic.tap();
              router.push({ pathname: "/evidence/add", params: { caseId: id } });
            }}
            accessibilityRole="button"
            accessibilityLabel="Add evidence"
            style={({ pressed }) => ({
              width: TILE,
              height: TILE,
              borderRadius: radius.lg,
              borderWidth: 1.5,
              borderStyle: "dashed",
              borderColor: c.borderStrong,
              backgroundColor: pressed ? c.muted : c.card,
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            })}
          >
            <Plus size={24} color={c.accentText} />
            <Text variant="label" tone="accent">
              Add evidence
            </Text>
          </Pressable>
          {sortedEvidence.slice(0, 8).map((e) => (
            <EvidenceTile key={e.id} item={e} width={TILE} />
          ))}
        </ScrollView>
      </View>

      <ListGroup>
        <ListRow
          icon={Network}
          iconTone="accent"
          title="Image lineage map"
          subtitle={imageNodes > 1 ? `${imageNodes} images and how they relate` : "Appears once there are two or more images"}
          onPress={() => router.push({ pathname: "/case/[id]/lineage", params: { id } })}
        />
        <ListRow
          icon={BadgeCheck}
          iconTone="success"
          title="Consent record"
          subtitle={consent.length ? `${consent.length} entr${consent.length === 1 ? "y" : "ies"} in your ledger` : "Where the original was shared, and for what"}
          onPress={() => router.push({ pathname: "/case/[id]/consent", params: { id } })}
        />
      </ListGroup>

      <View style={{ gap: 12 }}>
        <SectionHeader
          title={`Takedowns${takedowns.length ? ` · ${takedowns.length}` : ""}`}
          action={takedowns.length > 2 ? "See all" : undefined}
          onAction={() => router.push({ pathname: "/case/[id]/takedowns", params: { id } })}
        />
        {takedowns.slice(0, 2).map((t) => (
          <TakedownCard key={t.id} t={t} />
        ))}
        <Button variant="secondary" icon={Send} block onPress={() => router.push({ pathname: "/takedown/new", params: { caseId: id } })}>
          Report to a platform
        </Button>
      </View>

      <View style={{ gap: 12 }}>
        <SectionHeader title="Timeline" action="See all" onAction={() => router.push({ pathname: "/case/[id]/timeline", params: { id } })} />
        <Card>
          <Timeline events={timeline.slice(0, 4)} compact />
          <Button variant="ghost" size="sm" icon={Plus} onPress={() => setNoteOpen(true)} style={{ marginTop: 10 }}>
            Add a note
          </Button>
        </Card>
      </View>

      <Card>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text variant="subheading">Your account</Text>
            <Pressable
              onPress={() => {
                setTitle(incident.title);
                setAccount(incident.account);
                setEditOpen(true);
              }}
              hitSlop={10}
              accessibilityRole="button"
            >
              <Text variant="callout" tone="accent" weight="semibold">
                Edit
              </Text>
            </Pressable>
          </View>
          <Text variant="body" tone={incident.account ? "default" : "muted"}>
            {incident.account || "You haven't written your account yet. It can help when you report this to police or a platform."}
          </Text>
        </View>
      </Card>

      <Pressable
        onPress={() => router.push({ pathname: "/case/[id]/report", params: { id } })}
        accessibilityRole="button"
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 18, borderRadius: radius.xl, transform: [{ scale: pressed ? 0.985 : 1 }] })}
      >
        <GradientFill borderRadius={radius.xl} />
        <FileDown size={24} color={c.onAccent} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" tone="onAccent">
            Create evidence report
          </Text>
          <Text variant="caption" style={{ color: "rgba(255,255,255,0.8)" }}>
            PDF with hashes, timeline and takedown log
          </Text>
        </View>
        <ChevronRight size={20} color={c.onAccent} />
      </Pressable>

      {/* ── Sheets ── */}
      <Sheet open={menu} onClose={() => setMenu(false)} title="Case options">
        <ListGroup>
          <ListRow
            icon={SquarePen}
            title="Edit name and account"
            onPress={() => {
              setMenu(false);
              setTitle(incident.title);
              setAccount(incident.account);
              setTimeout(() => setEditOpen(true), 250);
            }}
          />
          <ListRow
            icon={BadgeCheck}
            title="Change status"
            value={INCIDENT_STATUS_LABEL[incident.status]}
            onPress={() => {
              setMenu(false);
              setTimeout(() => setStatusOpen(true), 250);
            }}
          />
          <ListRow
            icon={Trash2}
            destructive
            title="Delete case"
            onPress={() => {
              setMenu(false);
              Alert.alert("Delete this case?", "Its evidence, takedown log and timeline will be permanently removed from this phone.", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Delete",
                  style: "destructive",
                  onPress: async () => {
                    await remove.mutateAsync();
                    router.back();
                  },
                },
              ]);
            }}
          />
        </ListGroup>
      </Sheet>

      <Sheet open={statusOpen} onClose={() => setStatusOpen(false)} title="Case status">
        {(
          [
            ["open", "Open", "You're still working on this"],
            ["monitoring", "Monitoring", "Removed for now. Watching for reuploads"],
            ["resolved", "Resolved", "Nothing more to do. You can reopen it at any time"],
          ] as [IncidentStatus, string, string][]
        ).map(([v, l, h]) => (
          <OptionCard
            key={v}
            title={l}
            hint={h}
            selected={incident.status === v}
            onPress={async () => {
              await update.mutateAsync({ status: v });
              setStatusOpen(false);
            }}
          />
        ))}
      </Sheet>

      <Sheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit case"
        footer={
          <Button
            block
            size="lg"
            loading={update.isPending}
            disabled={!title.trim()}
            onPress={async () => {
              await update.mutateAsync({ title: title.trim(), account: account.trim() });
              setEditOpen(false);
            }}
          >
            Save
          </Button>
        }
      >
        <TextField label="Case name" value={title} onChangeText={setTitle} />
        <TextField label="What happened, in your words" value={account} onChangeText={setAccount} multiline />
      </Sheet>

      <Sheet
        open={noteOpen}
        onClose={() => setNoteOpen(false)}
        title="Add a note"
        description="Notes are timestamped and added to the timeline."
        footer={
          <Button
            block
            size="lg"
            loading={addNote.isPending}
            disabled={!note.trim()}
            onPress={async () => {
              await addNote.mutateAsync(note.trim());
              setNote("");
              setNoteOpen(false);
            }}
          >
            Add note
          </Button>
        }
      >
        <TextField value={note} onChangeText={setNote} multiline placeholder="e.g. Called 1930, complaint number…" autoFocus />
      </Sheet>
    </StackScreen>
  );
}
