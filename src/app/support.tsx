import { Linking, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { Globe, Phone, Siren } from "lucide-react-native";
import { Orb } from "@/components/brand/orb";
import { StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { Card, SectionHeader } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { SUPPORT_RESOURCES } from "@/lib/api/reference";
import type { ResourceCategory } from "@/lib/api/types";

const GROUPS: { category: ResourceCategory; title: string }[] = [
  { category: "cybercrime", title: "Report cyber crime" },
  { category: "women", title: "Women's helplines" },
  { category: "mental_health", title: "Someone to talk to" },
  { category: "legal", title: "Legal help" },
  { category: "child", title: "If you're under 18" },
  { category: "protection", title: "Stop images spreading" },
];

const call = (n: string) => Linking.openURL(`tel:${n}`);

/** Bundled with the app, so it works offline and before signing in. */
export default function Support() {
  return (
    <StackScreen modal title="Support">
      <Card padding={22}>
        <View style={{ alignItems: "center", gap: 6 }}>
          <Orb size={150} />
          <Text variant="title" align="center">
            You&apos;re not alone
          </Text>
          <Text variant="body" tone="muted" align="center">
            What happened is not your fault. These services are free, confidential and used to helping with exactly this.
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 18 }}>
          <Button icon={Siren} style={{ flex: 1 }} block onPress={() => call("112")}>
            Emergency 112
          </Button>
          <Button variant="secondary" icon={Phone} style={{ flex: 1 }} block onPress={() => call("1930")}>
            Cyber 1930
          </Button>
        </View>
      </Card>

      <Card tone="muted">
        <Text variant="callout" tone="muted">
          Feeling overwhelmed? Try this: breathe in for 4, hold for 4, out for 6. Name five things you can see. You can come back to this whenever you&apos;re ready.
        </Text>
      </Card>

      {GROUPS.map((g) => {
        const items = SUPPORT_RESOURCES.filter((r) => r.category === g.category);
        if (!items.length) return null;
        return (
          <View key={g.category} style={{ gap: 10 }}>
            <SectionHeader title={g.title} />
            {items.map((r) => (
              <Card key={r.id}>
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
                    <Text variant="bodyStrong" style={{ flex: 1 }}>
                      {r.name}
                    </Text>
                    {!!r.hours && (
                      <Text variant="caption" tone="subtle">
                        {r.hours}
                      </Text>
                    )}
                  </View>
                  <Text variant="callout" tone="muted">
                    {r.description}
                  </Text>
                  <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 2 }}>
                    {!!r.phone && (
                      <Button size="sm" icon={Phone} onPress={() => call(r.phone!)}>
                        {`Call ${r.phone}`}
                      </Button>
                    )}
                    {!!r.url && (
                      <Button size="sm" variant="outline" icon={Globe} onPress={() => WebBrowser.openBrowserAsync(r.url!)}>
                        {r.url.replace(/^https?:\/\//, "")}
                      </Button>
                    )}
                  </View>
                </View>
              </Card>
            ))}
          </View>
        );
      })}
      <Text variant="caption" tone="subtle" align="center">
        These services are in India. They can change their details, so check before relying on them.
      </Text>
    </StackScreen>
  );
}
