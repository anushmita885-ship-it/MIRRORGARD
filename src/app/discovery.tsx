import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, FlaskConical, Globe, Server, ShieldPlus, X } from "lucide-react-native";
import { DiscoveryStatusPill, RelationshipPill } from "@/components/domain/status";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { ChipGroup, Field, OptionCard } from "@/components/ui/inputs";
import { Sheet } from "@/components/ui/sheet";
import { Callout, Card, EmptyState, SectionHeader } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import { useBackendStatus, useServerSession } from "@/lib/api/backend";
import { traceProvider } from "@/lib/api/hybrid";
import type { DiscoveryResult } from "@/lib/api/types";
import { formatDate, formatRelative, percent } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { useApiMutation, useDiscoveryResults, useIncidents, useMedia, useScans } from "@/lib/queries";
import { useColors } from "@/theme";

function ResultCard({ r, mediaTitle, onConfirm }: { r: DiscoveryResult; mediaTitle?: string; onConfirm: () => void }) {
  const review = useApiMutation((status: "dismissed" | "needs_review") => api.discovery.review(r.id, status));
  return (
    <Card>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <Text variant="subheading" numberOfLines={1} style={{ flex: 1 }}>
            {r.domain}
          </Text>
          <DiscoveryStatusPill status={r.status} />
        </View>
        <Text variant="callout" tone="muted" numberOfLines={2}>
          {r.pageTitle}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <RelationshipPill relationship={r.relationship} size="sm" />
          <Text variant="label" tone="muted">
            {percent(r.similarity)} similar
          </Text>
          <Text variant="caption" tone="subtle">
            · first seen {formatDate(r.firstSeen)}
          </Text>
        </View>
        {!!mediaTitle && (
          <Text variant="caption" tone="subtle">
            Matches “{mediaTitle}”
          </Text>
        )}
        {r.status === "needs_review" && (
          <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
            <Button size="sm" style={{ flex: 1 }} block onPress={onConfirm}>
              This is misuse
            </Button>
            <Button size="sm" variant="outline" style={{ flex: 1 }} block icon={X} loading={review.isPending} onPress={() => review.mutate("dismissed")}>
              Not misuse
            </Button>
          </View>
        )}
      </View>
    </Card>
  );
}

export default function Discovery() {
  const c = useColors();
  const online = useBackendStatus().state === "online";
  const account = useServerSession()?.user.id;
  // The server's reverse image search (Image Trace), when it's set up there.
  const { data: provider } = useQuery({
    queryKey: ["server", "trace-provider", account ?? "", online],
    queryFn: traceProvider,
    enabled: online && !!account,
    staleTime: 60_000,
  });
  const server = !!provider?.available;
  const [consentOpen, setConsentOpen] = useState(false);
  const { data: media = [] } = useMedia();
  const { data: incidents = [] } = useIncidents();
  const [choice, setChoice] = useState<string[] | null>(null);
  const selected = choice ?? media.map((m) => m.id);
  const { data: scans = [] } = useScans(true);
  const running = scans.find((s) => s.status === "running");
  const { data: results = [], refetch } = useDiscoveryResults();
  const [confirming, setConfirming] = useState<DiscoveryResult | null>(null);

  const start = useApiMutation(
    ({ ids, consent }: { ids: string[]; consent: boolean }) => api.discovery.start(ids, { serverConsent: consent }),
    { success: server ? "Search complete" : "Scan started", error: "The scan didn't finish" },
  );
  const confirm = useApiMutation(({ r, caseId }: { r: DiscoveryResult; caseId: string }) => api.discovery.review(r.id, "confirmed", caseId), {
    success: "Added to the case as evidence",
  });

  // Refresh results when a running scan finishes.
  const wasRunning = useRef(false);
  useEffect(() => {
    if (wasRunning.current && !running) {
      void refetch();
      haptic.success();
    }
    wasRunning.current = !!running;
  }, [running, refetch]);

  const toReview = results.filter((r) => r.status === "needs_review");
  const reviewed = results.filter((r) => r.status !== "needs_review");
  const title = (id: string) => media.find((m) => m.id === id)?.title;

  return (
    <StackScreen title="Exposure scan" refreshable>
      <PageIntro
        title="Is it online?"
        body={
          server
            ? "Search the web for copies of your protected photos with your server's reverse image search."
            : "Search the public web for copies of your protected photos, using their Image DNA."
        }
      />

      <Callout tone={server ? "success" : "warning"} icon={server ? Server : FlaskConical} title={server ? `Searching with ${provider?.display_name ?? "your server"}` : "Demo results"}>
        {server
          ? "Each scan asks for your permission first, because the selected photos are uploaded to your server and sent to its search partner."
          : provider?.unavailable_reason
            ? `${provider.unavailable_reason} Until then, results come from fictional .example sites to show how it works.`
            : "Your server doesn't offer reverse image search yet, so results come from fictional .example sites to show how it works."}
      </Callout>

      {media.length ? (
        <>
          <Field label="Photos to look for">
            <ChipGroup value={selected} onChange={setChoice} options={media.map((m) => ({ value: m.id, label: m.title }))} />
          </Field>
          {running ? (
            <Card tone="accent">
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                <ActivityIndicator color={c.accent} />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">Scanning…</Text>
                  <Text variant="caption" tone="muted">
                    {running.sourcesSearched.join(" · ")}
                  </Text>
                </View>
              </View>
            </Card>
          ) : (
            <Button
              icon={Globe}
              size="lg"
              block
              disabled={!selected.length}
              loading={start.isPending}
              onPress={() => (server ? setConsentOpen(true) : start.mutate({ ids: selected, consent: false }))}
            >
              Scan {selected.length === media.length ? "all photos" : `${selected.length} photo${selected.length === 1 ? "" : "s"}`}
            </Button>
          )}
        </>
      ) : (
        <EmptyState
          icon={ShieldPlus}
          title="Protect a photo first"
          body="Scans look for your protected photos' Image DNA. Register one to begin."
          action={<Button onPress={() => router.push("/photo/register")}>Protect a photo</Button>}
        />
      )}

      {toReview.length > 0 && (
        <View style={{ gap: 12 }}>
          <SectionHeader title={`To review · ${toReview.length}`} />
          <Text variant="caption" tone="muted">
            Take your time. Matches are possible relationships, not certainties. Pages aren&apos;t opened unless you choose to.
          </Text>
          {toReview.map((r) => (
            <ResultCard key={r.id} r={r} mediaTitle={title(r.mediaId)} onConfirm={() => setConfirming(r)} />
          ))}
        </View>
      )}

      {!running && scans.length > 0 && !toReview.length && (
        <Card tone="muted">
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <CircleCheck size={20} color={c.success} />
            <Text variant="callout" tone="muted" style={{ flex: 1 }}>
              Nothing new to review. Last scan {formatRelative(scans[0].finishedAt ?? scans[0].startedAt)}.
            </Text>
          </View>
        </Card>
      )}

      {reviewed.length > 0 && (
        <View style={{ gap: 12 }}>
          <SectionHeader title="Reviewed" />
          {reviewed.map((r) => (
            <ResultCard key={r.id} r={r} mediaTitle={title(r.mediaId)} onConfirm={() => setConfirming(r)} />
          ))}
        </View>
      )}

      <Sheet
        open={consentOpen}
        onClose={() => setConsentOpen(false)}
        title="Upload photos for this search?"
        description={provider?.privacy_disclosure}
        footer={
          <View style={{ gap: 10 }}>
            <Button
              block
              size="lg"
              onPress={() => {
                setConsentOpen(false);
                start.mutate({ ids: selected, consent: true });
              }}
            >
              I agree, search now
            </Button>
            <Button block variant="ghost" onPress={() => setConsentOpen(false)}>
              Not now
            </Button>
          </View>
        }
      >
        <Text variant="callout" tone="muted">
          {selected.length === 1 ? "The selected photo" : `The ${selected.length} selected photos`} will be stored privately on your MIRRORGARD server and sent to{" "}
          {provider?.display_name ?? "its search partner"} for this search only. Photos kept as fingerprints only can&apos;t be searched this way.
        </Text>
      </Sheet>

      <Sheet open={!!confirming} onClose={() => setConfirming(null)} title="Add to which case?" description="We'll save the link as evidence and add it to the timeline.">
        {incidents
          .filter((i) => i.status !== "resolved")
          .map((i) => (
            <OptionCard
              key={i.id}
              title={i.title}
              selected={false}
              onPress={async () => {
                await confirm.mutateAsync({ r: confirming!, caseId: i.id });
                setConfirming(null);
              }}
            />
          ))}
        <Button
          variant="secondary"
          block
          onPress={() => {
            setConfirming(null);
            router.push("/case/new");
          }}
        >
          Start a new case
        </Button>
      </Sheet>
    </StackScreen>
  );
}
