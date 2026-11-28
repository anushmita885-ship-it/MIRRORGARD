import { useMemo, useState } from "react";
import { Share, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Clipboard from "expo-clipboard";
import * as WebBrowser from "expo-web-browser";
import { Copy, ExternalLink, Share2, ShieldCheck } from "lucide-react-native";
import { StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { ChipGroup, Field, OptionCard, TextField } from "@/components/ui/inputs";
import { Callout, Card } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import type { TakedownStatus } from "@/lib/api/types";
import { draftComplaint } from "@/lib/complaint";
import { haptic } from "@/lib/haptics";
import { useApiMutation, useEvidence, useIncident, useIncidents, usePlatforms } from "@/lib/queries";
import { toast } from "@/lib/toast";
import { radius, useColors } from "@/theme";

export default function NewTakedown() {
  const c = useColors();
  const params = useLocalSearchParams<{ caseId?: string }>();
  const { data: incidents = [] } = useIncidents();
  const [caseId, setCaseId] = useState(params.caseId ?? "");
  const { data: incident } = useIncident(caseId);
  const { data: evidence = [] } = useEvidence({ incidentId: caseId || undefined });
  const { data: platforms = [] } = usePlatforms();

  const [platformChoice, setPlatformId] = useState<string[] | null>(null);
  const [url, setUrl] = useState("");
  const [account, setAccount] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const [status, setStatus] = useState<TakedownStatus>("submitted");
  const [reference, setReference] = useState("");

  // Pre-select the platform from the case when there's an obvious match.
  const suggested = incident ? platforms.find((p) => incident.platforms.some((name) => name.toLowerCase().startsWith(p.name.toLowerCase().split(" ")[0]))) : undefined;
  const platformId = platformChoice ?? (suggested ? [suggested.id] : []);
  const platform = platforms.find((p) => p.id === platformId[0]);
  const hashes = useMemo(
    () => evidence.filter((e) => e.fingerprint && e.kind !== "original").map((e) => e.fingerprint!.sha256).slice(0, 3),
    [evidence],
  );

  // The draft follows the form until the person edits it themselves.
  const draft = platform && incident ? draftComplaint({ platform, incident, url: url.trim(), account: account.trim() || undefined, hashes }) : "";
  const complaint = edit ?? draft;

  const create = useApiMutation(api.takedowns.create, { success: "Takedown logged. We'll remind you to follow up." });
  const valid = !!caseId && !!platform && /^https?:\/\/\S+/i.test(url.trim()) && !!complaint.trim();

  const submit = async () => {
    if (!platform) return;
    const t = await create.mutateAsync({
      incidentId: caseId,
      platformId: platform.id,
      url: url.trim(),
      reportedAccount: account.trim() || undefined,
      complaintText: complaint,
      status,
      referenceNumber: reference.trim() || undefined,
    });
    haptic.success();
    router.replace({ pathname: "/takedown/[id]", params: { id: t.id } });
  };

  return (
    <StackScreen
      modal
      title="Report to a platform"
      footer={
        <Button size="lg" block style={{ flex: 1 }} disabled={!valid} loading={create.isPending} onPress={submit}>
          {status === "draft" ? "Save draft" : "Log this report"}
        </Button>
      }
    >
      {!params.caseId && (
        <Field label="Which case?">
          <View style={{ gap: 8 }}>
            {incidents
              .filter((i) => i.status !== "resolved")
              .map((i) => (
                <OptionCard key={i.id} title={i.title} selected={caseId === i.id} onPress={() => setCaseId(i.id)} />
              ))}
          </View>
        </Field>
      )}

      <Field label="Where is it posted?">
        <ChipGroup multiple={false} value={platformId} onChange={setPlatformId} options={platforms.map((p) => ({ value: p.id, label: p.name }))} />
      </Field>

      {!!platform && (
        <Card>
          <View style={{ gap: 12 }}>
            <Text variant="subheading">How to report on {platform.name}</Text>
            {platform.steps.map((s, i) => (
              <View key={i} style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
                  <Text variant="label" tone="accent">
                    {i + 1}
                  </Text>
                </View>
                <Text variant="callout" style={{ flex: 1 }}>
                  {s}
                </Text>
              </View>
            ))}
            {!!platform.formUrl && (
              <Button variant="secondary" size="sm" icon={ExternalLink} onPress={() => WebBrowser.openBrowserAsync(platform.formUrl!)}>
                Open {platform.name} help
              </Button>
            )}
            <Text variant="caption" tone="muted">
              {platform.expectedResponse}
            </Text>
          </View>
        </Card>
      )}

      {!!platform?.stopNcii && (
        <Callout tone="accent" icon={ShieldCheck} title={`${platform.name} works with StopNCII`}>
          If the image is intimate, a StopNCII case can help stop it being uploaded again. Find it under Protect.
        </Callout>
      )}

      <TextField label="Link to the content" value={url} onChangeText={setUrl} placeholder="https://…" autoCapitalize="none" keyboardType="url" autoCorrect={false} />
      <TextField label="Account that posted it (optional)" value={account} onChangeText={setAccount} placeholder="@handle or profile link" autoCapitalize="none" />

      {!!platform && (
        <Field label="Your complaint" hint="Drafted for you. Edit it, then copy it into the platform's form. MIRRORGARD never sends anything for you.">
          <TextField
            value={complaint}
            onChangeText={setEdit}
            multiline
            style={{ minHeight: 220, fontSize: 14, lineHeight: 21 }}
          />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button
              size="sm"
              variant="outline"
              icon={Copy}
              onPress={async () => {
                await Clipboard.setStringAsync(complaint);
                haptic.success();
                toast.success("Complaint copied");
              }}
            >
              Copy
            </Button>
            <Button size="sm" variant="outline" icon={Share2} onPress={() => Share.share({ message: complaint })}>
              Share
            </Button>
          </View>
        </Field>
      )}

      <Field label="Have you sent it yet?">
        <View style={{ gap: 8 }}>
          <OptionCard title="Yes, I've reported it" hint="We'll remind you to follow up in 2 days" selected={status === "submitted"} onPress={() => setStatus("submitted")} />
          <OptionCard title="Not yet, save as a draft" selected={status === "draft"} onPress={() => setStatus("draft")} />
        </View>
      </Field>
      {status === "submitted" && (
        <TextField label="Reference or ticket number (optional)" value={reference} onChangeText={setReference} placeholder="From the platform's confirmation" autoCapitalize="characters" />
      )}
      <View style={{ height: 4, borderRadius: radius.sm }} />
    </StackScreen>
  );
}
