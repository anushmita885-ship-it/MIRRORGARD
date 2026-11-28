import { View } from "react-native";
import {
  BadgeCheck,
  FileDown,
  FilePlus2,
  FolderPlus,
  Globe,
  NotebookPen,
  Repeat2,
  ScanSearch,
  Send,
  ShieldCheck,
  SquarePen,
  type LucideIcon,
} from "lucide-react-native";
import { Text } from "@/components/ui/text";
import type { TimelineEvent, TimelineEventType } from "@/lib/api/types";
import { formatDateTime, formatRelative } from "@/lib/format";
import { toneColors, useColors, type Tone } from "@/theme";

const ICON: Record<TimelineEventType, { icon: LucideIcon; tone: Tone }> = {
  created: { icon: FolderPlus, tone: "accent" },
  evidence: { icon: FilePlus2, tone: "warning" },
  analysis: { icon: ScanSearch, tone: "info" },
  consent: { icon: BadgeCheck, tone: "success" },
  takedown: { icon: Send, tone: "accent" },
  status: { icon: SquarePen, tone: "neutral" },
  recurrence: { icon: Repeat2, tone: "danger" },
  discovery: { icon: Globe, tone: "info" },
  protection: { icon: ShieldCheck, tone: "success" },
  report: { icon: FileDown, tone: "accent" },
  note: { icon: NotebookPen, tone: "neutral" },
};

export function Timeline({ events, compact }: { events: TimelineEvent[]; compact?: boolean }) {
  const c = useColors();
  return (
    <View>
      {events.map((e, i) => {
        const meta = ICON[e.type] ?? ICON.note;
        const t = toneColors(c, meta.tone);
        const last = i === events.length - 1;
        return (
          <View key={e.id} style={{ flexDirection: "row", gap: 14 }}>
            <View style={{ alignItems: "center", width: 34 }}>
              <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}>
                <meta.icon size={16} color={t.fg} strokeWidth={2.2} />
              </View>
              {!last && <View style={{ flex: 1, width: 2, borderRadius: 1, backgroundColor: c.border, marginVertical: 4 }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 18, paddingTop: 6, gap: 2 }}>
              <Text variant="bodyStrong" style={{ fontSize: 14, lineHeight: 20 }}>
                {e.title}
              </Text>
              {!!e.detail && !compact && (
                <Text variant="caption" tone="muted">
                  {e.detail}
                </Text>
              )}
              <Text variant="caption" tone="subtle">
                {compact ? formatRelative(e.at) : formatDateTime(e.at)}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
