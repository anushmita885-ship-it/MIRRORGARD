import { useState } from "react";
import { View } from "react-native";
import { EyeOff, Globe, LogOut, MessageSquareWarning, Smartphone, Vibrate } from "lucide-react-native";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/inputs";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Card } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { formatDateTime } from "@/lib/format";
import { SAFETY_DEFAULTS, updateSafetySettings, useSafetySettings } from "@/lib/safety";
import { toast } from "@/lib/toast";
import { useColors } from "@/theme";

const TIPS = [
  "Use an email address the person harming you doesn't know.",
  "Turn on a screen lock, and an app lock if your phone has one.",
  "Swipe MIRRORGARD away from recent apps after using a shared phone.",
  "If you're worried someone checks your phone, keep the app in a folder with other apps.",
];

export default function SafetySettings() {
  const c = useColors();
  const s = useSafetySettings();
  const [url, setUrl] = useState(s.quickExitUrl);

  return (
    <StackScreen title="Safety options">
      <PageIntro title="Stay safe on this phone" body="These settings belong to this device, not your account, which matters if the phone is shared." />

      <ListGroup title="Leaving quickly">
        <ListRow icon={Vibrate} title="Shake to exit" subtitle="Shake the phone twice, firmly" toggle={{ value: s.shakeToExit, onChange: (v) => updateSafetySettings({ shakeToExit: v }) }} />
        <ListRow icon={Smartphone} title="Hide in app switcher" subtitle="Covers the screen when you leave the app" toggle={{ value: s.hideInSwitcher, onChange: (v) => updateSafetySettings({ hideInSwitcher: v }) }} />
      </ListGroup>

      <Card>
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            <LogOut size={18} color={c.accentText} />
            <Text variant="subheading">Exit opens this website</Text>
          </View>
          <Text variant="callout" tone="muted">
            Pick something ordinary, like the weather or a news site.
          </Text>
          <TextField icon={Globe} value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" autoCorrect={false} />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button
              size="sm"
              disabled={!/^https?:\/\/\S+/i.test(url.trim()) || url.trim() === s.quickExitUrl}
              onPress={() => {
                updateSafetySettings({ quickExitUrl: url.trim() });
                toast.success("Exit website saved");
              }}
            >
              Save
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onPress={() => {
                setUrl(SAFETY_DEFAULTS.quickExitUrl);
                updateSafetySettings({ quickExitUrl: SAFETY_DEFAULTS.quickExitUrl });
              }}
            >
              Reset
            </Button>
          </View>
        </View>
      </Card>

      <ListGroup title="Seeing sensitive content">
        <ListRow icon={EyeOff} title="Blur sensitive images" toggle={{ value: s.blurByDefault, onChange: (v) => updateSafetySettings({ blurByDefault: v }) }} />
        <ListRow
          icon={MessageSquareWarning}
          title="Warn before showing"
          subtitle="Ask before revealing a blurred image"
          toggle={{ value: s.contentWarnings, onChange: (v) => updateSafetySettings({ contentWarnings: v }) }}
        />
      </ListGroup>

      <ListGroup title="Processing your files" footer="You'll be asked again the next time you add a file.">
        <ListRow
          title={s.processingConsentAt ? "You agreed to on-device processing" : "Not agreed yet"}
          subtitle={s.processingConsentAt ? formatDateTime(s.processingConsentAt) : "We'll ask the first time you add a file"}
          value={
            s.processingConsentAt ? (
              <Button size="sm" variant="ghost" onPress={() => updateSafetySettings({ processingConsentAt: undefined })}>
                Ask again
              </Button>
            ) : undefined
          }
        />
      </ListGroup>

      <Card tone="muted">
        <View style={{ gap: 10 }}>
          <Text variant="subheading">If you share this phone</Text>
          {TIPS.map((t) => (
            <View key={t} style={{ flexDirection: "row", gap: 10 }}>
              <Text variant="callout" tone="accent">
                •
              </Text>
              <Text variant="callout" tone="muted" style={{ flex: 1 }}>
                {t}
              </Text>
            </View>
          ))}
        </View>
      </Card>
    </StackScreen>
  );
}
