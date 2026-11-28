import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { BadgeCheck, Link2, ShieldAlert, ShieldCheck } from "lucide-react-native";
import { ConsentEntryCard } from "@/components/domain/consent";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/inputs";
import { Callout, EmptyState, Skeleton } from "@/components/ui/surface";
import { api } from "@/lib/api";
import { haptic } from "@/lib/haptics";
import { useConsent, useMedia } from "@/lib/queries";

export default function Ledger() {
  const { data: entries = [], isLoading } = useConsent();
  const { data: media = [] } = useMedia();
  const [filter, setFilter] = useState<string[]>(["all"]);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<{ valid: boolean; checked: number } | null>(null);
  const f = filter[0] ?? "all";
  const list = entries.filter((e) => f === "all" || e.mediaId === f);
  const title = (id: string) => media.find((m) => m.id === id)?.title;

  const verify = async () => {
    setVerifying(true);
    try {
      const r = await api.consent.verify();
      setResult(r);
      haptic[r.valid ? "success" : "warning"]();
    } finally {
      setVerifying(false);
    }
  };

  return (
    <StackScreen title="Consent ledger" refreshable>
      <PageIntro
        title="Your consent record"
        body="A timestamped record of where your photos were shared and what you allowed. Each entry includes the hash of the one before, so any later change breaks the chain."
      />
      <Button variant="secondary" icon={Link2} loading={verifying} onPress={verify} block>
        Verify the chain
      </Button>
      {!!result &&
        (result.valid ? (
          <Callout tone="success" icon={ShieldCheck} title="Intact">
            {`All ${result.checked} entries check out. Nothing has been altered since it was recorded.`}
          </Callout>
        ) : (
          <Callout tone="danger" icon={ShieldAlert} title="Something changed">
            One or more entries no longer match their hash. Export your data and keep the copy safe.
          </Callout>
        ))}
      <Callout tone="neutral">This records your own declarations. It isn&apos;t independent legal proof of consent or ownership.</Callout>

      {media.length > 1 && (
        <ChipGroup
          multiple={false}
          scroll
          value={filter}
          onChange={(v) => setFilter(v.length ? v : ["all"])}
          options={[{ value: "all", label: "All photos" }, ...media.map((m) => ({ value: m.id, label: m.title }))]}
        />
      )}

      {isLoading ? (
        <Skeleton height={160} rounded={20} />
      ) : list.length ? (
        <View style={{ gap: 12 }}>
          {list.map((e) => (
            <ConsentEntryCard key={e.id} entry={e} mediaTitle={title(e.mediaId)} />
          ))}
        </View>
      ) : (
        <EmptyState
          icon={BadgeCheck}
          title="No entries yet"
          body="Entries are created when you protect a photo and describe how you shared it."
          action={<Button onPress={() => router.push("/photo/register")}>Protect a photo</Button>}
        />
      )}
    </StackScreen>
  );
}
