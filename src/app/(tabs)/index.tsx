import { useState } from "react";
import { Linking, Pressable, View, useWindowDimensions } from "react-native";
import { router, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowRight, BellRing, FolderPlus, FolderOpen, Globe, Phone, Repeat2, ScanSearch, type LucideIcon } from "lucide-react-native";
import { platformName } from "@/components/domain/takedown-card";
import { Timeline } from "@/components/domain/timeline";
import { TabScreen } from "@/components/layout/screen";
import { QuickExitButton, SupportButton } from "@/components/safety/safety";
import { GradientFill } from "@/components/ui/backdrop";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/inputs";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Card, IconTile, SectionHeader, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { formatRelative } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { useAskAssistant, useDashboard, useDiscoveryResults, useIncidents, useRecurrenceChecks } from "@/lib/queries";
import { useSession } from "@/lib/session";
import { GUTTER, radius, shadow, useTheme, type Tone } from "@/theme";

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Hello" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** Short guides that open the guidance assistant on a question. */
const TOPICS = [
  {
    key: "deepfakes",
    label: "Deepfakes",
    cards: [
      { title: "What is a deepfake?", body: "AI can put your face on images you never took.", q: "I found an AI-generated image of me" },
      { title: "Can I show it's fake?", body: "What an image check can and can't tell you.", q: "Someone made a deepfake of me, how do I prove it is edited?" },
    ],
  },
  {
    key: "sextortion",
    label: "Threats",
    cards: [
      { title: "Someone is threatening me", body: "What to do first, and what not to do.", q: "Someone is threatening to share my photos unless I pay" },
      { title: "Should I pay them?", body: "Why paying rarely makes it stop.", q: "They are demanding money, should I pay?" },
    ],
  },
  {
    key: "profiles",
    label: "Fake profiles",
    cards: [
      { title: "A profile uses my photos", body: "How to report impersonation.", q: "A fake profile is using my photos" },
      { title: "Was my account hacked?", body: "Lock your accounts down quickly.", q: "I think my account was hacked, how do I secure it?" },
    ],
  },
  {
    key: "reporting",
    label: "Reporting",
    cards: [
      { title: "Reporting to the police", body: "Cyber cell, 1930 and online complaints.", q: "How do I file a police complaint?" },
      { title: "Getting it taken down", body: "Platform reports and follow-ups.", q: "How do I remove the post?" },
    ],
  },
] as const;

function SmallCard({ icon, tone, title, hint, href }: { icon: LucideIcon; tone: Tone; title: string; hint: string; href: Href }) {
  const { colors: c } = useTheme();
  return (
    <Card onPress={() => router.push(href)} padding={16} style={{ flex: 1 }} accessibilityLabel={title} accessibilityHint={hint}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <IconTile icon={icon} tone={tone} size={40} />
        <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={2}>
          {title}
        </Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: 12, gap: 8 }}>
        <Text variant="caption" tone="muted" style={{ flex: 1 }} numberOfLines={2}>
          {hint}
        </Text>
        <ArrowRight size={20} color={c.text} strokeWidth={1.8} />
      </View>
    </Card>
  );
}

export default function Home() {
  const { colors: c, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const session = useSession();
  const { data: summary, isLoading } = useDashboard();
  const { data: incidents } = useIncidents();
  const { data: matches } = useDiscoveryResults({ status: "needs_review" });
  const { data: checks } = useRecurrenceChecks();
  const [topic, setTopic] = useState<string[]>([TOPICS[0].key]);
  const ask = useAskAssistant();

  const name = session?.user.name.split(" ")[0] ?? "";
  const open = (incidents ?? []).filter((i) => i.status !== "resolved").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const latest = open[0];
  const reviewChecks = (checks ?? []).filter((x) => x.status === "needs_review");
  const followUps = summary?.followUpsDue ?? [];
  const attention = followUps.length + (matches?.length ?? 0) + reviewChecks.length;
  const half = Math.floor((width - GUTTER * 2 - 12) / 2);
  const guides = TOPICS.find((t) => t.key === topic[0])?.cards ?? TOPICS[0].cards;

  const header = (
    <View style={{ paddingTop: insets.top + 10, paddingHorizontal: GUTTER, gap: 18 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
          <GradientFill />
          <Text variant="heading" tone="onAccent">
            {(name || "?").charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="callout" tone="muted">
            Hi{name ? `, ${name}` : ""}
          </Text>
          <Text variant="bodyStrong">Welcome back</Text>
        </View>
        <SupportButton />
        <QuickExitButton />
      </View>
      <Text variant="display" accessibilityRole="header" style={{ maxWidth: 330 }}>
        {greeting()}. {open.length ? "Let's keep going." : "How can we help you?"}
      </Text>
    </View>
  );

  return (
    <TabScreen header={header}>
      {/* Main actions, laid out like the reference: one tall card and two small ones */}
      <View style={{ flexDirection: "row", gap: 12, marginTop: 4 }}>
        <View
          style={{
            width: half,
            backgroundColor: c.card,
            borderRadius: radius.xl,
            padding: 16,
            justifyContent: "space-between",
            gap: 14,
            borderWidth: scheme === "dark" ? 1 : 0,
            borderColor: c.border,
            ...shadow(c, scheme),
          }}
        >
          <View style={{ gap: 12 }}>
            <IconTile icon={latest ? FolderOpen : FolderPlus} size={40} />
            {isLoading ? (
              <Skeleton height={40} />
            ) : latest ? (
              <View style={{ gap: 4 }}>
                <Text variant="subheading">Continue your case</Text>
                <Text variant="caption" tone="muted" numberOfLines={3}>
                  {latest.title} · {formatRelative(latest.updatedAt)}
                </Text>
              </View>
            ) : (
              <View style={{ gap: 4 }}>
                <Text variant="subheading">Report what happened</Text>
                <Text variant="caption" tone="muted">
                  Start a private case. Only you can see it.
                </Text>
              </View>
            )}
          </View>
          <Button
            size="sm"
            block
            onPress={() => (latest ? router.push({ pathname: "/case/[id]", params: { id: latest.id } }) : router.push("/case/new"))}
          >
            {latest ? "Continue" : "Start now"}
          </Button>
        </View>
        <View style={{ flex: 1, gap: 12 }}>
          <SmallCard icon={ScanSearch} tone="info" title="Check an image" hint="Signs of editing or AI" href="/check" />
          <SmallCard icon={Globe} tone="accent" title="Scan the web" hint="Find copies of your photos" href="/discovery" />
        </View>
      </View>

      {open.length > 0 && (
        <Pressable onPress={() => router.push("/cases")} accessibilityRole="button" style={{ flexDirection: "row", gap: 10 }}>
          {[
            [String(open.length), `open case${open.length === 1 ? "" : "s"}`],
            [String(summary?.pendingTakedowns ?? 0), "takedowns in progress"],
            [String(summary?.removedTakedowns ?? 0), "removed"],
          ].map(([n, l]) => (
            <View key={l} style={{ flex: 1, backgroundColor: c.glass, borderRadius: radius.lg, paddingVertical: 12, paddingHorizontal: 12, gap: 2 }}>
              <Text variant="heading">{n}</Text>
              <Text variant="caption" tone="muted" numberOfLines={2}>
                {l}
              </Text>
            </View>
          ))}
        </Pressable>
      )}

      {attention > 0 && (
        <View style={{ gap: 12 }}>
          <SectionHeader title="Needs your attention" />
          <ListGroup>
            {followUps.map((t) => (
              <ListRow
                key={t.id}
                icon={BellRing}
                iconTone="warning"
                title={`Follow up with ${platformName(t.platformId)}`}
                subtitle={t.referenceNumber ? `Ref ${t.referenceNumber} · due ${formatRelative(t.followUpAt)}` : `Due ${formatRelative(t.followUpAt)}`}
                onPress={() => router.push({ pathname: "/takedown/[id]", params: { id: t.id } })}
              />
            ))}
            {!!matches?.length && (
              <ListRow
                icon={Globe}
                iconTone="info"
                title={`${matches.length} possible match${matches.length === 1 ? "" : "es"} online`}
                subtitle="Review them when you feel ready."
                onPress={() => router.push("/discovery")}
              />
            )}
            {reviewChecks.length > 0 && (
              <ListRow
                icon={Repeat2}
                iconTone="danger"
                title={`${reviewChecks.length} reupload check${reviewChecks.length === 1 ? "" : "s"} to review`}
                subtitle="A new image looks like one you've documented."
                onPress={() => router.push("/reupload")}
              />
            )}
          </ListGroup>
        </View>
      )}

      <View style={{ gap: 12 }}>
        <SectionHeader title="Learn" action="Ask anything" onAction={() => router.push("/assistant")} />
        <ChipGroup multiple={false} scroll value={topic} onChange={(v) => v.length && setTopic(v)} options={TOPICS.map((t) => ({ value: t.key, label: t.label }))} />
        <View style={{ flexDirection: "row", gap: 12 }}>
          {guides.map((g) => (
            <Card key={g.title} padding={16} style={{ flex: 1, justifyContent: "space-between", gap: 12 }}>
              <View style={{ gap: 6 }}>
                <Text variant="bodyStrong">{g.title}</Text>
                <Text variant="caption" tone="muted" numberOfLines={3}>
                  {g.body}
                </Text>
              </View>
              <Button
                variant="neutral"
                size="sm"
                block
                onPress={() => {
                  haptic.tap();
                  // Ask now, then open the chat, which shows "Thinking…" until the answer arrives.
                  ask.mutate(g.q);
                  router.push("/assistant");
                }}
              >
                Discover
              </Button>
            </Card>
          ))}
        </View>
      </View>

      {!!summary?.recentActivity.length && (
        <View style={{ gap: 12 }}>
          <SectionHeader title="Recent activity" />
          <Card>
            <Timeline events={summary.recentActivity.slice(0, 4)} compact />
          </Card>
        </View>
      )}

      <Card tone="accent">
        <View style={{ gap: 12 }}>
          <Text variant="subheading" tone="accent">
            You&apos;re not alone
          </Text>
          <Text variant="callout" tone="muted">
            What happened is not your fault. Trained people can help you report it and feel safer, any time of day.
          </Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button size="sm" icon={Phone} onPress={() => Linking.openURL("tel:1930")}>
              Call 1930
            </Button>
            <Button size="sm" variant="outline" onPress={() => router.push("/support")}>
              All helplines
            </Button>
          </View>
        </View>
      </Card>
    </TabScreen>
  );
}
