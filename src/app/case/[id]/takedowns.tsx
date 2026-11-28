import { router, useLocalSearchParams } from "expo-router";
import { Send } from "lucide-react-native";
import { TakedownCard } from "@/components/domain/takedown-card";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/surface";
import { useTakedowns } from "@/lib/queries";

export default function CaseTakedowns() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading } = useTakedowns({ incidentId: id });
  return (
    <StackScreen
      title="Takedowns"
      refreshable
      footer={
        <Button size="lg" block style={{ flex: 1 }} icon={Send} onPress={() => router.push({ pathname: "/takedown/new", params: { caseId: id } })}>
          Report to a platform
        </Button>
      }
    >
      <PageIntro title="Removal requests" body="Track what you reported, where, its reference number and the platform's reply." />
      {isLoading ? (
        <Skeleton height={130} rounded={20} />
      ) : data?.length ? (
        data.map((t) => <TakedownCard key={t.id} t={t} />)
      ) : (
        <EmptyState icon={Send} title="Nothing reported yet" body="We'll show you how to report on each platform and draft the complaint for you." />
      )}
    </StackScreen>
  );
}
