import { Pressable, View } from "react-native";
import { router, type Href } from "expo-router";
import { Check, ChevronRight } from "lucide-react-native";
import { Card, ProgressBar } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import type { ConsentEntry, EvidenceItem, Incident, TakedownRequest, TimelineEvent } from "@/lib/api/types";
import { haptic } from "@/lib/haptics";
import { radius, useColors } from "@/theme";

interface Step {
  key: string;
  title: string;
  hint: string;
  done: boolean;
  href: Href;
}

export function buildSteps({
  incident,
  evidence,
  takedowns,
  timeline,
  consent,
}: {
  incident: Incident;
  evidence: EvidenceItem[];
  takedowns: TakedownRequest[];
  timeline: TimelineEvent[];
  consent: ConsentEntry[];
}): Step[] {
  const id = incident.id;
  const minor = incident.involvesMinor !== "no";
  const suspected = evidence.find((e) => e.kind === "suspected" && e.fingerprint);
  const steps: Step[] = [
    {
      key: "misuse",
      title: minor ? "Save links to where it appears" : "Save what you found",
      hint: minor ? "Links only, never images, for under-18 cases" : "The misused image, a screenshot or a link",
      done: evidence.some((e) => e.kind !== "original"),
      href: { pathname: "/evidence/add", params: { caseId: id, kind: minor ? "url" : "suspected" } },
    },
  ];
  if (!minor) {
    steps.push(
      {
        key: "original",
        title: "Add your original photo",
        hint: "So we can compare it with the misused one",
        done: evidence.some((e) => e.kind === "original") || incident.linkedMediaIds.length > 0,
        href: { pathname: "/evidence/add", params: { caseId: id, kind: "original" } },
      },
      {
        key: "compare",
        title: "Check the image for editing",
        hint: "Explainable signs of manipulation, side by side",
        done: evidence.some((e) => e.kind === "suspected" && !!e.integrity),
        href: suspected ? { pathname: "/evidence/[id]", params: { id: suspected.id } } : { pathname: "/evidence/add", params: { caseId: id, kind: "suspected" } },
      },
      {
        key: "consent",
        title: "Record how the photo was meant to be used",
        hint: "Your account of where it was shared, and for what",
        done: consent.length > 0,
        href: { pathname: "/case/[id]/consent", params: { id } },
      },
    );
  }
  steps.push(
    {
      key: "report",
      title: "Report it to the platform",
      hint: "We'll draft the complaint and track the reply",
      done: takedowns.length > 0,
      href: { pathname: "/takedown/new", params: { caseId: id } },
    },
    {
      key: "export",
      title: "Export an evidence report",
      hint: "A PDF for police, cybercrime.gov.in or a lawyer",
      done: timeline.some((t) => t.type === "report"),
      href: { pathname: "/case/[id]/report", params: { id } },
    },
  );
  return steps;
}

export function NextSteps({ steps }: { steps: Step[] }) {
  const c = useColors();
  const done = steps.filter((s) => s.done).length;
  const nextKey = steps.find((s) => !s.done)?.key;
  return (
    <Card padding={0}>
      <View style={{ padding: 16, gap: 10 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          <Text variant="subheading">{done === steps.length ? "All steps done" : "Your next steps"}</Text>
          <Text variant="label" tone="muted">
            {done} of {steps.length}
          </Text>
        </View>
        <ProgressBar value={done / steps.length} tone={done === steps.length ? "success" : "accent"} />
      </View>
      {steps.map((s, i) => {
        const isNext = s.key === nextKey;
        const last = i === steps.length - 1;
        return (
          <Pressable
            key={s.key}
            onPress={() => {
              haptic.tap();
              router.push(s.href);
            }}
            accessibilityRole="button"
            accessibilityState={{ checked: s.done }}
            accessibilityLabel={`${s.title}${s.done ? ", done" : ""}`}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              paddingHorizontal: 16,
              paddingVertical: 13,
              backgroundColor: pressed ? c.muted : isNext ? c.accentSoft : "transparent",
              borderTopWidth: 1,
              borderColor: c.border,
              // Keep the highlight inside the card's rounded corners (no overflow clipping, so shadows survive).
              borderBottomLeftRadius: last ? radius.xl : 0,
              borderBottomRightRadius: last ? radius.xl : 0,
            })}
          >
            <View
              style={{
                width: 26,
                height: 26,
                borderRadius: 13,
                borderWidth: s.done ? 0 : 2,
                borderColor: isNext ? c.accent : c.borderStrong,
                backgroundColor: s.done ? c.success : "transparent",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {!!s.done && <Check size={15} color="#fff" strokeWidth={3} />}
            </View>
            <View style={{ flex: 1, gap: 1 }}>
              <Text variant="bodyStrong" tone={s.done ? "muted" : "default"} style={s.done ? { textDecorationLine: "line-through" } : undefined}>
                {s.title}
              </Text>
              {!s.done && (
                <Text variant="caption" tone="muted">
                  {s.hint}
                </Text>
              )}
            </View>
            <ChevronRight size={18} color={isNext ? c.accentText : c.textSubtle} />
          </Pressable>
        );
      })}
    </Card>
  );
}
