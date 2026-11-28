import { useMemo } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { FilePlus2, Network } from "lucide-react-native";
import { LineageGraphView } from "@/components/domain/lineage-graph";
import { RelationshipPill } from "@/components/domain/status";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { Callout, Card, EmptyState, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import type { Relationship } from "@/lib/api/types";
import { RELATIONSHIP_HINT } from "@/lib/format";
import { useEvidence, useLineage, useMedia } from "@/lib/queries";

export default function CaseLineage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: graph, isLoading } = useLineage(id);
  const { data: evidence } = useEvidence({ incidentId: id });
  const { data: media } = useMedia();

  const hashes = useMemo(() => {
    const out: Record<string, string | undefined> = {};
    graph?.nodes.forEach((n) => {
      const src = n.refType === "evidence" ? evidence?.find((e) => e.id === n.refId)?.fingerprint : media?.find((m) => m.id === n.refId)?.fingerprint;
      out[n.id] = src?.pHash;
    });
    return out;
  }, [graph, evidence, media]);

  const used = [...new Set(graph?.edges.map((e) => e.relationship) ?? [])] as Relationship[];

  return (
    <StackScreen title="Image lineage">
      <PageIntro
        title="How the images relate"
        body="Each copy is matched to its closest earlier image using Image DNA, so you can see what was reposted and what was edited."
      />
      {isLoading ? (
        <Skeleton height={260} rounded={20} />
      ) : graph && graph.nodes.length > 1 ? (
        <>
          <Card padding={14}>
            <LineageGraphView graph={graph} hashes={hashes} />
          </Card>
          <Text variant="caption" tone="subtle" align="center">
            Scroll sideways to follow the chain. Tap an image to open it.
          </Text>
          {used.length > 0 && (
            <Card>
              <View style={{ gap: 14 }}>
                <Text variant="subheading">What the links mean</Text>
                {used.map((r) => (
                  <View key={r} style={{ gap: 4 }}>
                    <RelationshipPill relationship={r} size="sm" />
                    <Text variant="callout" tone="muted">
                      {RELATIONSHIP_HINT[r]}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
          )}
          <Callout tone="neutral" icon={Network}>
            These are possible relationships based on visual similarity. Please review them yourself before relying on them.
          </Callout>
        </>
      ) : (
        <EmptyState
          icon={Network}
          title="Not enough images yet"
          body="Add your original and at least one suspected copy. The map builds itself from their fingerprints."
          action={
            <Button icon={FilePlus2} onPress={() => router.push({ pathname: "/evidence/add", params: { caseId: id } })}>
              Add an image
            </Button>
          }
        />
      )}
    </StackScreen>
  );
}
