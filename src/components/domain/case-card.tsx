import { View } from "react-native";
import { router } from "expo-router";
import { Clock, FileStack, Send } from "lucide-react-native";
import { Card } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import type { Incident } from "@/lib/api/types";
import { ABUSE_TYPE_LABEL, formatRelative } from "@/lib/format";
import { useColors } from "@/theme";
import { CaseStatusPill } from "./status";

function Stat({ icon: Icon, label }: { icon: typeof Clock; label: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      <Icon size={14} color={c.textSubtle} />
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}

export function CaseCard({ incident }: { incident: Incident }) {
  const c = useColors();
  const { stats } = incident;
  const takedowns = stats.takedowns
    ? stats.removedTakedowns
      ? `${stats.removedTakedowns}/${stats.takedowns} removed`
      : `${stats.pendingTakedowns || stats.takedowns} reported`
    : "Not reported yet";
  return (
    <Card onPress={() => router.push({ pathname: "/case/[id]", params: { id: incident.id } })} accessibilityLabel={`Case: ${incident.title}`}>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <CaseStatusPill status={incident.status} size="sm" />
          <Text variant="caption" tone="subtle">
            {formatRelative(incident.updatedAt)}
          </Text>
        </View>
        <View style={{ gap: 3 }}>
          <Text variant="subheading" numberOfLines={2}>
            {incident.title}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {incident.abuseTypes.map((t) => ABUSE_TYPE_LABEL[t]).join(" · ") || "Not categorised"}
          </Text>
        </View>
        <View style={{ height: 1, backgroundColor: c.border }} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 6 }}>
          <Stat icon={FileStack} label={`${stats.evidence} evidence`} />
          <Stat icon={Send} label={takedowns} />
          {incident.platforms.length > 0 && <Stat icon={Clock} label={incident.platforms.slice(0, 2).join(", ") + (incident.platforms.length > 2 ? "…" : "")} />}
        </View>
      </View>
    </Card>
  );
}
