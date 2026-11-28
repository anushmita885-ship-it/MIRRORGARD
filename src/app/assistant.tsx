import { useEffect, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, type ScrollViewInstance } from "react-native";
import { router, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowUp, Sparkles, Trash2 } from "lucide-react-native";
import { Orb } from "@/components/brand/orb";
import { StackScreen } from "@/components/layout/screen";
import { GradientFill } from "@/components/ui/backdrop";
import { IconButton } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import type { AssistantMessage } from "@/lib/api/types";
import { formatTime } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { useApiMutation, useAskAssistant, useAssistantHistory, useAssistantReplying } from "@/lib/queries";
import { GUTTER, fonts, radius, shadow, useTheme } from "@/theme";

const PROMPTS = [
  "Someone is threatening to share my photos",
  "I found an AI-generated image of me",
  "A fake profile is using my photos",
  "How do I report this to the police?",
  "I feel overwhelmed",
];

/** Renders the assistant's light markdown: **bold**, "- " bullets and numbered lines. */
function RichText({ content, inverse }: { content: string; inverse?: boolean }) {
  const lines = content.split("\n");
  const inline = (line: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <Text key={i} weight="bold" tone={inverse ? "onAccent" : "default"}>
          {part.slice(2, -2)}
        </Text>
      ) : (
        part
      ),
    );
  return (
    <View style={{ gap: 6 }}>
      {lines.map((line, i) => {
        if (!line.trim()) return null;
        const bullet = line.match(/^\s*[-•]\s+(.*)$/);
        const numbered = line.match(/^\s*(\d+)\.\s+(.*)$/);
        if (bullet || numbered) {
          return (
            <View key={i} style={{ flexDirection: "row", gap: 8, paddingLeft: 2 }}>
              <Text variant="callout" tone={inverse ? "onAccent" : "muted"} style={{ width: numbered ? 18 : 10 }}>
                {numbered ? `${numbered[1]}.` : "•"}
              </Text>
              <Text variant="callout" tone={inverse ? "onAccent" : "default"} style={{ flex: 1 }}>
                {inline(numbered ? numbered[2] : bullet![1])}
              </Text>
            </View>
          );
        }
        return (
          <Text key={i} variant="callout" tone={inverse ? "onAccent" : "default"}>
            {inline(line)}
          </Text>
        );
      })}
    </View>
  );
}

/** The assistant's avatar: a lilac gradient circle with a sparkle. */
function AssistantAvatar() {
  const { colors: c } = useTheme();
  return (
    <View style={{ width: 40, height: 40, borderRadius: 20, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
      <GradientFill />
      <Sparkles size={18} color={c.onAccent} />
    </View>
  );
}

function Bubble({ m }: { m: AssistantMessage }) {
  const { colors: c, scheme } = useTheme();
  const mine = m.role === "user";
  const bubble = (
    <View
      style={{
        maxWidth: mine ? "82%" : "100%",
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: radius.xl,
        backgroundColor: mine ? c.accentSoft : c.card,
        borderWidth: scheme === "dark" && !mine ? 1 : 0,
        borderColor: c.border,
        ...(mine ? {} : shadow(c, scheme, 1)),
      }}
    >
      <RichText content={m.content} />
    </View>
  );
  return (
    <View style={{ alignItems: mine ? "flex-end" : "flex-start", gap: 6 }}>
      {mine ? (
        bubble
      ) : (
        <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start", maxWidth: "94%" }}>
          <AssistantAvatar />
          <View style={{ flexShrink: 1 }}>{bubble}</View>
        </View>
      )}
      {!!m.actions?.length && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, maxWidth: "88%", marginLeft: 50 }}>
          {m.actions.map((a) => (
            <Pressable
              key={a.href + a.label}
              onPress={() => {
                haptic.tap();
                router.push(a.href as Href);
              }}
              accessibilityRole="link"
              style={({ pressed }) => ({ paddingHorizontal: 12, height: 34, borderRadius: 17, justifyContent: "center", backgroundColor: pressed ? c.accentSoftStrong : c.accentSoft })}
            >
              <Text variant="label" tone="accent" style={{ fontSize: 13 }}>
                {a.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <Text variant="caption" tone="subtle" style={{ fontSize: 11, marginLeft: mine ? 0 : 50 }}>
        {formatTime(m.at)}
      </Text>
    </View>
  );
}

export default function Assistant() {
  const { colors: c, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { data: history = [] } = useAssistantHistory();
  const [text, setText] = useState("");
  const scroller = useRef<ScrollViewInstance>(null);
  const send = useAskAssistant();
  // True while any question is being answered, including one asked from Home.
  const replying = useAssistantReplying();
  const clear = useApiMutation(() => api.assistant.clear());

  useEffect(() => {
    const t = setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(t);
  }, [history.length, replying]);

  const submit = (value = text) => {
    const v = value.trim();
    if (!v || replying) return;
    haptic.press();
    setText("");
    send.mutate(v);
  };

  return (
    <StackScreen
      title="Guidance"
      scroll={false}
      actions={
        history.length ? (
          <IconButton
            icon={Trash2}
            size={40}
            accessibilityLabel="Clear conversation"
            onPress={() =>
              Alert.alert("Clear this conversation?", "It's only stored on this phone.", [
                { text: "Cancel", style: "cancel" },
                { text: "Clear", style: "destructive", onPress: () => clear.mutate() },
              ])
            }
          />
        ) : undefined
      }
    >
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={0}>
        <ScrollView ref={scroller} contentContainerStyle={{ padding: GUTTER, gap: 16, flexGrow: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
          {!history.length && (
            <View style={{ alignItems: "center", gap: 10, paddingBottom: 12 }}>
              <Orb size={190} />
              <Text variant="heading" align="center">
                How can I help?
              </Text>
              <Text variant="callout" tone="muted" align="center" style={{ maxWidth: 320 }}>
                Private, step-by-step guidance. I never contact anyone or share anything. If you&apos;re in danger, call 112.
              </Text>
              <View style={{ gap: 8, alignSelf: "stretch", marginTop: 10 }}>
                {PROMPTS.map((p) => (
                  <Pressable
                    key={p}
                    onPress={() => submit(p)}
                    accessibilityRole="button"
                    style={({ pressed }) => ({ paddingHorizontal: 18, paddingVertical: 14, borderRadius: radius.full, backgroundColor: pressed ? c.muted : c.card, ...shadow(c, scheme, 1) })}
                  >
                    <Text variant="callout" weight="medium">
                      {p}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
          {history.map((m) => (
            <Bubble key={m.id} m={m} />
          ))}
          {replying && (
            <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
              <AssistantAvatar />
              <View style={{ paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.xl, backgroundColor: c.card, ...shadow(c, scheme, 1) }}>
                <Text variant="callout" tone="muted">
                  Thinking…
                </Text>
              </View>
            </View>
          )}
        </ScrollView>
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            gap: 10,
            paddingHorizontal: GUTTER,
            paddingTop: 10,
            paddingBottom: Math.max(insets.bottom, 12),
          }}
        >
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Ask anything…"
            placeholderTextColor={c.textSubtle}
            multiline
            accessibilityLabel="Message"
            style={{
              flex: 1,
              maxHeight: 120,
              minHeight: 52,
              paddingHorizontal: 20,
              paddingTop: 15,
              paddingBottom: 15,
              borderRadius: 26,
              backgroundColor: c.card,
              borderWidth: scheme === "dark" ? 1 : 0,
              borderColor: c.border,
              ...shadow(c, scheme, 1),
              color: c.text,
              fontFamily: fonts.regular,
              fontSize: 15,
            }}
          />
          <IconButton icon={ArrowUp} variant="accent" size={52} accessibilityLabel="Send" onPress={() => submit()} disabled={!text.trim() || replying} />
        </View>
      </KeyboardAvoidingView>
    </StackScreen>
  );
}
