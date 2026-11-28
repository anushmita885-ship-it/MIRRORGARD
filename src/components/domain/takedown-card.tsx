import { View } from "react-native";
import { router } from "expo-router";
import { BellRing } from "lucide-react-native";
import { Card, Pill } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { PLATFORM_GUIDES } from "@/lib/api/reference";
import type { TakedownRequest } from "@/lib/api/types";
import { formatDate, formatRelative } from "@/lib/format";
import { TakedownStatusPill } from "./status";

export const platformName = (id: string) => PLATFORM_GUIDES.find((p) => p.id === id)?.name ?? id;

export function hostOf(url: string) {
  const m = url.match(/^[a-z]+:\/\/([^/?#]+)/i);
  return m ? m[1].replace(/^www\./, "") : url;
}

const ACTIVE = new Set(["submitted", "pending", "escalated"]);

export function isFollowUpDue(t: TakedownRequest) {
  return ACTIVE.has(t.status) && !!t.followUpAt && new Date(t.followUpAt).getTime() <= Date.now() + 86_400_000;
}

export function TakedownCard({ t, caseTitle }: { t: TakedownRequest; caseTitle?: string }) {
  const due = isFollowUpDue(t);
  return (
    <Card onPress={() => router.push({ pathname: "/takedown/[id]", params: { id: t.id } })} accessibilityLabel={`Takedown on ${platformName(t.platformId)}`}>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <Text variant="subheading" numberOfLines={1} style={{ flex: 1 }}>
            {platformName(t.platformId)}
          </Text>
          <TakedownStatusPill status={t.status} size="sm" />
        </View>
        <View style={{ gap: 2 }}>
          <Text variant="callout" tone="muted" numberOfLines={1}>
            {hostOf(t.url)}
            {t.reportedAccount ? ` · ${t.reportedAccount}` : ""}
          </Text>
          {!!caseTitle && (
            <Text variant="caption" tone="subtle" numberOfLines={1}>
              {caseTitle}
            </Text>
          )}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <Text variant="caption" tone="subtle" mono>
            {t.referenceNumber ? `Ref ${t.referenceNumber}` : "No reference yet"}
          </Text>
          {due ? (
            <Pill tone="warning" icon={BellRing} size="sm">
              Follow up {formatRelative(t.followUpAt)}
            </Pill>
          ) : (
            <Text variant="caption" tone="subtle">
              Updated {formatDate(t.updatedAt)}
            </Text>
          )}
        </View>
      </View>
    </Card>
  );
}
