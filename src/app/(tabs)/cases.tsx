import { useMemo, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { FolderOpen, FolderPlus, Lock, Send, Share2 } from "lucide-react-native";
import { CaseCard } from "@/components/domain/case-card";
import { EvidenceGrid } from "@/components/domain/evidence";
import { TakedownCard, isFollowUpDue } from "@/components/domain/takedown-card";
import { TabScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { ChipGroup, Segmented } from "@/components/ui/inputs";
import { Card, EmptyState, IconTile, SectionHeader, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import type { EvidenceKind, IncidentStatus } from "@/lib/api/types";
import { shareFile } from "@/lib/files";
import { EVIDENCE_KIND_LABEL } from "@/lib/format";
import { useEvidence, useIncidents, useTakedowns } from "@/lib/queries";
import { toast } from "@/lib/toast";
import { GUTTER } from "@/theme";

type View3 = "cases" | "takedowns" | "evidence";

function CasesView() {
  const { data, isLoading } = useIncidents();
  const [filter, setFilter] = useState<("all" | IncidentStatus)[]>(["all"]);
  const f = filter[0] ?? "all";
  const list = useMemo(
    () => (data ?? []).filter((i) => f === "all" || i.status === f).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [data, f],
  );
  if (isLoading) return <Skeleton height={150} rounded={20} />;
  if (!data?.length) {
    return (
      <EmptyState
        icon={FolderOpen}
        title="No cases yet"
        body="A case keeps everything about one situation together: what happened, evidence, reports and replies."
        action={
          <Button icon={FolderPlus} onPress={() => router.push("/case/new")}>
            Start a case
          </Button>
        }
      />
    );
  }
  return (
    <View style={{ gap: 14 }}>
      <ChipGroup
        multiple={false}
        scroll
        value={filter}
        onChange={(v) => setFilter(v.length ? v : ["all"])}
        options={[
          { value: "all", label: `All ${data.length}` },
          { value: "open", label: "Open" },
          { value: "monitoring", label: "Monitoring" },
          { value: "resolved", label: "Resolved" },
        ]}
      />
      {list.map((i) => (
        <CaseCard key={i.id} incident={i} />
      ))}
      {!list.length && (
        <Text variant="callout" tone="muted" align="center" style={{ paddingVertical: 24 }}>
          No cases with this status.
        </Text>
      )}
      <Button variant="secondary" icon={FolderPlus} block onPress={() => router.push("/case/new")}>
        Start a new case
      </Button>
    </View>
  );
}

function TakedownsView() {
  const { data: takedowns, isLoading } = useTakedowns();
  const { data: incidents } = useIncidents();
  const title = (id: string) => incidents?.find((i) => i.id === id)?.title;
  if (isLoading) return <Skeleton height={130} rounded={20} />;
  if (!takedowns?.length) {
    return (
      <EmptyState
        icon={Send}
        title="No takedown requests yet"
        body="When you report content to a platform, log it here with its reference number. We'll remind you to follow up."
        action={
          incidents?.length ? (
            <Button icon={Send} onPress={() => router.push("/takedown/new")}>
              Log a takedown request
            </Button>
          ) : undefined
        }
      />
    );
  }
  const due = takedowns.filter(isFollowUpDue);
  const active = takedowns.filter((t) => !isFollowUpDue(t) && ["draft", "submitted", "pending", "escalated"].includes(t.status));
  const closed = takedowns.filter((t) => ["removed", "rejected"].includes(t.status));
  const removed = takedowns.filter((t) => t.status === "removed").length;
  return (
    <View style={{ gap: 14 }}>
      <Card tone="muted">
        <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
          {[
            ["Reported", takedowns.length],
            ["In progress", takedowns.filter((t) => ["submitted", "pending", "escalated"].includes(t.status)).length],
            ["Removed", removed],
          ].map(([l, n]) => (
            <View key={l as string} style={{ alignItems: "center", gap: 2 }}>
              <Text variant="title">{n}</Text>
              <Text variant="caption" tone="muted">
                {l}
              </Text>
            </View>
          ))}
        </View>
      </Card>
      {[
        ["Follow up now", due],
        ["In progress", active],
        ["Closed", closed],
      ].map(([label, list]) =>
        (list as typeof takedowns).length ? (
          <View key={label as string} style={{ gap: 10 }}>
            <SectionHeader title={label as string} />
            {(list as typeof takedowns).map((t) => (
              <TakedownCard key={t.id} t={t} caseTitle={title(t.incidentId)} />
            ))}
          </View>
        ) : null,
      )}
      <Button variant="secondary" icon={Send} block onPress={() => router.push("/takedown/new")}>
        Log a takedown request
      </Button>
    </View>
  );
}

function EvidenceView() {
  const { width } = useWindowDimensions();
  const { data, isLoading } = useEvidence();
  const [kinds, setKinds] = useState<("all" | EvidenceKind)[]>(["all"]);
  const [busy, setBusy] = useState(false);
  const k = kinds[0] ?? "all";
  const list = (data ?? []).filter((e) => k === "all" || e.kind === k);
  const present = [...new Set((data ?? []).map((e) => e.kind))];

  const exportAll = async () => {
    setBusy(true);
    try {
      const file = await api.evidence.exportPackage(list.map((e) => e.id));
      await shareFile(file, "Save or share the evidence package");
    } catch (e) {
      toast.error("Couldn't export", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) return <Skeleton height={200} rounded={20} />;
  return (
    <View style={{ gap: 14 }}>
      <Card>
        <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
          <IconTile icon={Lock} tone="success" size={44} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="bodyStrong">{data?.length ?? 0} items in your vault</Text>
            <Text variant="caption" tone="muted">
              Stored privately on this phone. Every file is fingerprinted, and each view or export is logged.
            </Text>
          </View>
        </View>
        {!!list.length && (
          <Button variant="secondary" size="sm" icon={Share2} loading={busy} onPress={exportAll} style={{ marginTop: 14 }}>
            Export {k === "all" ? "all" : EVIDENCE_KIND_LABEL[k].toLowerCase()} ({list.length})
          </Button>
        )}
      </Card>
      {!data?.length ? (
        <EmptyState icon={Lock} title="Your vault is empty" body="Evidence you add to a case (screenshots, links, messages, images) is kept here." />
      ) : (
        <>
          {present.length > 1 && (
            <ChipGroup
              multiple={false}
              scroll
              value={kinds}
              onChange={(v) => setKinds(v.length ? v : ["all"])}
              options={[{ value: "all" as const, label: "All" }, ...present.map((p) => ({ value: p, label: EVIDENCE_KIND_LABEL[p] }))]}
            />
          )}
          <EvidenceGrid items={list} width={width - GUTTER * 2} />
        </>
      )}
    </View>
  );
}

export default function CasesTab() {
  const params = useLocalSearchParams<{ view?: View3 }>();
  const [view, setView] = useState<View3>(params.view ?? "cases");
  const { data: takedowns } = useTakedowns();
  const due = (takedowns ?? []).filter(isFollowUpDue).length;

  // Follow a deep link like /cases?view=takedowns
  const [lastParam, setLastParam] = useState(params.view);
  if (params.view !== lastParam) {
    setLastParam(params.view);
    if (params.view) setView(params.view);
  }

  return (
    <TabScreen title="Cases" subtitle="Your cases, reports and evidence, kept private.">
      <Segmented
        value={view}
        onChange={(v) => {
          setView(v);
          router.setParams({ view: v });
        }}
        options={[
          { value: "cases", label: "Cases" },
          { value: "takedowns", label: "Takedowns", count: due },
          { value: "evidence", label: "Vault" },
        ]}
      />
      {view === "cases" ? <CasesView /> : view === "takedowns" ? <TakedownsView /> : <EvidenceView />}
    </TabScreen>
  );
}
