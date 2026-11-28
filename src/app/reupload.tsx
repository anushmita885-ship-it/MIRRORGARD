import { useState } from "react";
import { View } from "react-native";
import { AtSign, Link2, Plus, Repeat2 } from "lucide-react-native";
import { RelationshipPill } from "@/components/domain/status";
import { FilePickerCard } from "@/components/media/file-picker";
import { SensitiveImage } from "@/components/media/sensitive-image";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { ChipGroup, Field, OptionCard, TextField } from "@/components/ui/inputs";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Card, Divider, EmptyState, Pill, SectionHeader } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import type { LocalFile, RecurrenceCheck } from "@/lib/api/types";
import { formatDate, formatRelative, percent } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { useApiMutation, useIdentifiers, useIncidents, useRecurrenceChecks } from "@/lib/queries";
import { radius } from "@/theme";

const STATUS: Record<RecurrenceCheck["status"], { label: string; tone: "warning" | "danger" | "neutral" | "success" }> = {
  needs_review: { label: "Needs review", tone: "warning" },
  linked: { label: "Linked to case", tone: "danger" },
  no_match: { label: "No match", tone: "success" },
  dismissed: { label: "Not a match", tone: "neutral" },
};

function CheckResult({ check }: { check: RecurrenceCheck }) {
  const { data: incidents = [] } = useIncidents();
  const resolve = useApiMutation((r: Parameters<typeof api.recurrence.resolve>[1]) => api.recurrence.resolve(check.id, r), { success: "Saved" });
  const best = check.matches[0];
  const caseTitle = (id?: string) => incidents.find((i) => i.id === id)?.title;

  return (
    <Card>
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <Text variant="subheading" numberOfLines={1} style={{ flex: 1 }}>
            {check.fileName}
          </Text>
          <Pill tone={STATUS[check.status].tone} size="sm" dot>
            {STATUS[check.status].label}
          </Pill>
        </View>
        <Text variant="caption" tone="subtle">
          Checked {formatRelative(check.at)}
          {check.sourceUrl ? ` · ${check.sourceUrl}` : ""}
        </Text>
        {check.matches.length ? (
          check.matches.slice(0, 3).map((m, i) => (
            <View key={`${m.refId}-${i}`}>
              {i > 0 && <Divider style={{ marginBottom: 12 }} />}
              <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                <SensitiveImage blobKey={m.blobKey} alt={m.label} sensitive thumbnail style={{ width: 56, height: 56 }} rounded={radius.md} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text variant="callout" weight="semibold" numberOfLines={1}>
                    {m.label}
                  </Text>
                  {caseTitle(m.incidentId) && (
                    <Text variant="caption" tone="muted" numberOfLines={1}>
                      {caseTitle(m.incidentId)}
                    </Text>
                  )}
                  <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                    <RelationshipPill relationship={m.relationship} size="sm" />
                    <Text variant="label" tone="muted">
                      {percent(m.similarity)}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ))
        ) : (
          <Text variant="callout" tone="muted">
            It doesn&apos;t look like anything you&apos;ve documented so far.
          </Text>
        )}
        {check.status === "needs_review" && best && (
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button
              size="sm"
              style={{ flex: 1 }}
              block
              loading={resolve.isPending}
              onPress={() => {
                haptic.press();
                resolve.mutate({ type: "link", incidentId: best.incidentId ?? incidents[0]?.id });
              }}
              disabled={!best.incidentId && !incidents.length}
            >
              It&apos;s a reupload
            </Button>
            <Button size="sm" variant="outline" style={{ flex: 1 }} block onPress={() => resolve.mutate({ type: "dismiss" })}>
              Not a match
            </Button>
          </View>
        )}
      </View>
    </Card>
  );
}

export default function Reupload() {
  const { data: checks = [] } = useRecurrenceChecks();
  const { data: identifiers = [] } = useIdentifiers();
  const { data: incidents = [] } = useIncidents();
  const [file, setFile] = useState<LocalFile>();
  const [source, setSource] = useState("");
  const [latest, setLatest] = useState<RecurrenceCheck | null>(null);
  const [trackOpen, setTrackOpen] = useState(false);
  const [idType, setIdType] = useState<("account" | "url")[]>(["account"]);
  const [idValue, setIdValue] = useState("");
  const [idCase, setIdCase] = useState("");

  const check = useApiMutation(({ f, s }: { f: LocalFile; s?: string }) => api.recurrence.check(f, s));
  const track = useApiMutation(api.recurrence.addIdentifier, { success: "Now tracking" });

  const run = async () => {
    if (!file) return;
    const res = await check.mutateAsync({ f: file, s: source.trim() || undefined });
    haptic[res.matches.length ? "warning" : "success"]();
    setLatest(res);
    setFile(undefined);
    setSource("");
  };

  const shown = latest ? checks.find((c) => c.id === latest.id) ?? latest : null;
  const history = checks.filter((c) => c.id !== shown?.id);

  return (
    <StackScreen title="Reupload check">
      <PageIntro
        title="Has it come back?"
        body="Compare a newly found image with every image and protected photo you've documented. Matches always need your review."
      />
      <FilePickerCard value={file} onChange={setFile} allowVideo={false} title="Choose the new image" />
      {!!file && <TextField label="Where did you find it? (optional)" value={source} onChangeText={setSource} placeholder="https://…" autoCapitalize="none" keyboardType="url" />}
      <Button icon={Repeat2} block size="lg" disabled={!file} loading={check.isPending} onPress={run}>
        Check for matches
      </Button>

      {!!shown && (
        <View style={{ gap: 12 }}>
          <SectionHeader title="Result" />
          <CheckResult check={shown} />
        </View>
      )}

      <View style={{ gap: 12 }}>
        <SectionHeader title="Accounts and links you're tracking" action="Add" onAction={() => setTrackOpen(true)} />
        {identifiers.length ? (
          <ListGroup>
            {identifiers.map((i) => (
              <ListRow
                key={i.id}
                icon={i.type === "account" ? AtSign : Link2}
                iconTone="danger"
                title={i.value}
                subtitle={`${i.platform ? `${i.platform} · ` : ""}seen ${i.occurrences}× · last ${formatDate(i.lastSeen)}`}
              />
            ))}
          </ListGroup>
        ) : (
          <Card tone="muted">
            <Text variant="callout" tone="muted">
              Track the accounts or links involved so you can recognise them if they appear again.
            </Text>
          </Card>
        )}
      </View>

      {history.length > 0 && (
        <View style={{ gap: 12 }}>
          <SectionHeader title="Earlier checks" />
          {history.map((c) => (
            <CheckResult key={c.id} check={c} />
          ))}
        </View>
      )}
      {!checks.length && !shown && <EmptyState icon={Repeat2} title="No checks yet" body="Your results will be kept here so you can see patterns over time." />}

      <Sheet
        open={trackOpen}
        onClose={() => setTrackOpen(false)}
        title="Track an account or link"
        footer={
          <Button
            block
            size="lg"
            disabled={!idValue.trim() || !idCase}
            loading={track.isPending}
            icon={Plus}
            onPress={async () => {
              await track.mutateAsync({ type: idType[0], value: idValue.trim(), incidentId: idCase });
              setIdValue("");
              setTrackOpen(false);
            }}
          >
            Start tracking
          </Button>
        }
      >
        <ChipGroup
          multiple={false}
          value={idType}
          onChange={(v) => setIdType(v.length ? v : ["account"])}
          options={[
            { value: "account", label: "Account" },
            { value: "url", label: "Link" },
          ]}
        />
        <TextField label={idType[0] === "account" ? "Account handle" : "Link"} value={idValue} onChangeText={setIdValue} autoCapitalize="none" placeholder={idType[0] === "account" ? "@handle" : "https://…"} />
        <Field label="Related case">
          <View style={{ gap: 8 }}>
            {incidents.map((i) => (
              <OptionCard key={i.id} title={i.title} selected={idCase === i.id} onPress={() => setIdCase(i.id)} />
            ))}
          </View>
        </Field>
      </Sheet>
    </StackScreen>
  );
}
