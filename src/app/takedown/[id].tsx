import { useState } from "react";
import { Alert, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { BellRing, Copy, RefreshCw, Scale, Send, Trash2 } from "lucide-react-native";
import { TAKEDOWN_TONE, TakedownStatusPill } from "@/components/domain/status";
import { CopyValue } from "@/components/domain/fingerprint";
import { platformName } from "@/components/domain/takedown-card";
import { StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { ChipGroup, Field, OptionCard, TextField } from "@/components/ui/inputs";
import { KeyValue } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Callout, Card, EmptyState, SectionHeader, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import { PLATFORM_GUIDES } from "@/lib/api/reference";
import type { TakedownStatus } from "@/lib/api/types";
import { TAKEDOWN_STATUS_LABEL, formatDate, formatDateTime, formatRelative } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { useApiMutation, useIncident, useTakedowns } from "@/lib/queries";
import { toast } from "@/lib/toast";
import { toneColors, useColors } from "@/theme";

const STATUS_HINT: Partial<Record<TakedownStatus, string>> = {
  submitted: "You've reported it and are waiting to hear back",
  pending: "The platform acknowledged it and is reviewing",
  removed: "The content has been taken down",
  rejected: "The platform declined to remove it",
  escalated: "Sent to a grievance officer, the police or a court",
};

export default function TakedownDetail() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: all, isLoading } = useTakedowns();
  const t = all?.find((x) => x.id === id);
  const { data: incident } = useIncident(t?.incidentId ?? "");
  const guide = PLATFORM_GUIDES.find((p) => p.id === t?.platformId);

  const [now] = useState(Date.now);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<TakedownStatus>("pending");
  const [ref, setRef] = useState("");
  const [note, setNote] = useState("");

  const update = useApiMutation((patch: Parameters<typeof api.takedowns.update>[1]) => api.takedowns.update(id, patch), { success: "Takedown updated" });
  const remove = useApiMutation(() => api.takedowns.remove(id));

  if (isLoading) {
    return (
      <StackScreen>
        <Skeleton height={200} rounded={20} />
      </StackScreen>
    );
  }
  if (!t) {
    return (
      <StackScreen>
        <EmptyState icon={Send} title="Takedown not found" />
      </StackScreen>
    );
  }

  const name = platformName(t.platformId);
  const closed = t.status === "removed";

  return (
    <StackScreen
      footer={
        <Button
          size="lg"
          block
          style={{ flex: 1 }}
          icon={RefreshCw}
          onPress={() => {
            setStatus(t.status === "draft" ? "submitted" : t.status === "submitted" ? "pending" : t.status);
            setRef(t.referenceNumber ?? "");
            setNote("");
            setOpen(true);
          }}
        >
          Update status
        </Button>
      }
    >
      <View style={{ gap: 8 }}>
        <TakedownStatusPill status={t.status} />
        <Text variant="title">{name}</Text>
        {!!incident && (
          <Text variant="callout" tone="muted">
            {incident.title}
          </Text>
        )}
      </View>

      {!closed && t.followUpAt && (
        <Callout tone={new Date(t.followUpAt).getTime() < now + 86_400_000 ? "warning" : "neutral"} icon={BellRing} title={`Follow up ${formatRelative(t.followUpAt)}`}>
          If you haven&apos;t heard back by {formatDate(t.followUpAt)}, check the report&apos;s status in the app or escalate it.
        </Callout>
      )}

      <Card>
        <View style={{ gap: 10 }}>
          <CopyValue label="Reported link" value={t.url} />
          {!!t.reportedAccount && <KeyValue label="Account" value={t.reportedAccount} />}
          <KeyValue label="Reference" value={t.referenceNumber ?? "Not added yet"} mono={!!t.referenceNumber} />
          <KeyValue label="Logged" value={formatDateTime(t.createdAt)} />
          {!!t.submittedAt && <KeyValue label="Submitted" value={formatDateTime(t.submittedAt)} />}
        </View>
      </Card>

      {!closed && (
        <Field label="Remind me to follow up">
          <ChipGroup
            multiple={false}
            value={[]}
            onChange={(v) => {
              const days = Number(v[0]);
              update.mutate({ followUpAt: new Date(Date.now() + days * 86_400_000).toISOString() });
            }}
            options={[
              { value: "1", label: "Tomorrow" },
              { value: "2", label: "In 2 days" },
              { value: "5", label: "In 5 days" },
              { value: "7", label: "Next week" },
            ]}
          />
        </Field>
      )}

      {(t.status === "rejected" || t.status === "escalated") && guide && (
        <Callout tone="accent" icon={Scale} title="If the platform won't act">
          {guide.escalation}
        </Callout>
      )}

      <View style={{ gap: 12 }}>
        <SectionHeader title="History" />
        <Card>
          {[...t.history].reverse().map((h, i, arr) => {
            const tone = toneColors(c, TAKEDOWN_TONE[h.status]);
            return (
              <View key={`${h.at}-${i}`} style={{ flexDirection: "row", gap: 12, paddingBottom: i === arr.length - 1 ? 0 : 16 }}>
                <View style={{ alignItems: "center" }}>
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: tone.solid, marginTop: 5 }} />
                  {i < arr.length - 1 && <View style={{ flex: 1, width: 2, backgroundColor: c.border, marginTop: 4 }} />}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">{TAKEDOWN_STATUS_LABEL[h.status]}</Text>
                  {!!h.note && (
                    <Text variant="callout" tone="muted">
                      {h.note}
                    </Text>
                  )}
                  <Text variant="caption" tone="subtle">
                    {formatDateTime(h.at)}
                  </Text>
                </View>
              </View>
            );
          })}
        </Card>
      </View>

      <View style={{ gap: 12 }}>
        <SectionHeader title="Complaint text" />
        <Card>
          <Text variant="callout" selectable>
            {t.complaintText}
          </Text>
          <Button
            size="sm"
            variant="outline"
            icon={Copy}
            style={{ marginTop: 12 }}
            onPress={async () => {
              await Clipboard.setStringAsync(t.complaintText);
              haptic.success();
              toast.success("Complaint copied");
            }}
          >
            Copy
          </Button>
        </Card>
      </View>

      <Button
        variant="danger"
        icon={Trash2}
        block
        onPress={() =>
          Alert.alert("Delete this takedown record?", "This only removes it from MIRRORGARD. It doesn't withdraw your report on the platform.", [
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
        Delete record
      </Button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="What's the latest?"
        footer={
          <Button
            block
            size="lg"
            loading={update.isPending}
            onPress={async () => {
              await update.mutateAsync({ status, referenceNumber: ref.trim() || undefined, note: note.trim() || undefined });
              if (status === "removed") haptic.success();
              setOpen(false);
            }}
          >
            Save update
          </Button>
        }
      >
        {(["submitted", "pending", "removed", "rejected", "escalated"] as TakedownStatus[]).map((s) => (
          <OptionCard key={s} title={TAKEDOWN_STATUS_LABEL[s]} hint={STATUS_HINT[s]} selected={status === s} onPress={() => setStatus(s)} />
        ))}
        <TextField label="Reference number" value={ref} onChangeText={setRef} autoCapitalize="characters" />
        <TextField label="Note (optional)" value={note} onChangeText={setNote} multiline placeholder="e.g. They replied asking for ID proof" />
      </Sheet>
    </StackScreen>
  );
}
