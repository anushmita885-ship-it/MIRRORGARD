import { useState } from "react";
import { useWindowDimensions } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { FilePlus2, Share2 } from "lucide-react-native";
import { EvidenceGrid } from "@/components/domain/evidence";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/surface";
import { api } from "@/lib/api";
import { shareFile } from "@/lib/files";
import { useEvidence, useIncident } from "@/lib/queries";
import { toast } from "@/lib/toast";
import { GUTTER } from "@/theme";

export default function CaseEvidence() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const { data: incident } = useIncident(id);
  const { data: evidence, isLoading } = useEvidence({ incidentId: id });
  const [busy, setBusy] = useState(false);

  const exportPackage = async () => {
    if (!evidence?.length) return;
    setBusy(true);
    try {
      const file = await api.evidence.exportPackage(evidence.map((e) => e.id));
      await shareFile(file, "Save or share the evidence package");
    } catch (e) {
      toast.error("Couldn't export", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <StackScreen
      title="Evidence"
      refreshable
      footer={
        <>
          {!!evidence?.length && <Button variant="outline" size="lg" icon={Share2} loading={busy} onPress={exportPackage} accessibilityLabel="Export evidence package" />}
          <Button size="lg" icon={FilePlus2} block style={{ flex: 1 }} onPress={() => router.push({ pathname: "/evidence/add", params: { caseId: id } })}>
            Add evidence
          </Button>
        </>
      }
    >
      <PageIntro title={incident?.title ?? "Evidence"} body="Every file is fingerprinted when it's added, and every view and export is logged." />
      {isLoading ? (
        <Skeleton height={220} rounded={20} />
      ) : evidence?.length ? (
        <EvidenceGrid items={[...evidence].sort((a, b) => b.addedAt.localeCompare(a.addedAt))} width={width - GUTTER * 2} />
      ) : (
        <EmptyState icon={FilePlus2} title="No evidence yet" body="Add the misused image, screenshots of posts or messages, or links to where it appears." />
      )}
    </StackScreen>
  );
}
