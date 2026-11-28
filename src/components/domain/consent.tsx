import { View } from "react-native";
import { Field, OptionCard, TextField } from "@/components/ui/inputs";
import { Card, Pill } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import type { ConsentDeclaration, ConsentEntry, ConsentEntryType } from "@/lib/api/types";
import { AUDIENCE_OPTIONS } from "@/lib/constants";
import { AUDIENCE_LABEL, CONSENT_TYPE_LABEL, formatDateTime } from "@/lib/format";
import type { Tone } from "@/theme";

export const EMPTY_DECLARATION: ConsentDeclaration = { sharedWhere: "", audience: "private", intendedContext: "", permittedUse: "" };

const TYPE_TONE: Record<ConsentEntryType, Tone> = { declaration: "success", update: "info", misuse_reported: "danger", withdrawn: "warning" };

export function ConsentFields({ value, onChange }: { value: ConsentDeclaration; onChange: (v: ConsentDeclaration) => void }) {
  const set = (patch: Partial<ConsentDeclaration>) => onChange({ ...value, ...patch });
  return (
    <View style={{ gap: 16 }}>
      <TextField label="Where did you share it?" value={value.sharedWhere} onChangeText={(t) => set({ sharedWhere: t })} placeholder="e.g. Instagram close friends, sent to one person" />
      <Field label="Who could see it?">
        <View style={{ gap: 8 }}>
          {AUDIENCE_OPTIONS.map((o) => (
            <OptionCard key={o.value} title={AUDIENCE_LABEL[o.value]} hint={o.hint} selected={value.audience === o.value} onPress={() => set({ audience: o.value })} />
          ))}
        </View>
      </Field>
      <TextField label="What was it for?" value={value.intendedContext} onChangeText={(t) => set({ intendedContext: t })} placeholder="e.g. My graduation photos for family" />
      <TextField
        label="What did you allow?"
        value={value.permittedUse}
        onChangeText={(t) => set({ permittedUse: t })}
        placeholder="e.g. Viewing only. No editing, reposting or sharing"
        multiline
      />
    </View>
  );
}

export function ConsentEntryCard({ entry, mediaTitle }: { entry: ConsentEntry; mediaTitle?: string }) {
  const d = entry.declaration;
  return (
    <Card>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <Pill tone={TYPE_TONE[entry.type]} size="sm" dot>
            {CONSENT_TYPE_LABEL[entry.type]}
          </Pill>
          <Text variant="caption" tone="subtle">
            {formatDateTime(entry.at)}
          </Text>
        </View>
        {!!mediaTitle && <Text variant="bodyStrong">{mediaTitle}</Text>}
        {!!entry.note && <Text variant="callout">{entry.note}</Text>}
        <View style={{ gap: 6 }}>
          {[
            ["Shared", [d.sharedWhere, AUDIENCE_LABEL[d.audience]].filter(Boolean).join(" · ")],
            ["For", d.intendedContext],
            ["Allowed", d.permittedUse],
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <View key={k} style={{ flexDirection: "row", gap: 10 }}>
                <Text variant="caption" tone="subtle" style={{ width: 58 }}>
                  {k}
                </Text>
                <Text variant="caption" tone="muted" style={{ flex: 1 }}>
                  {v}
                </Text>
              </View>
            ))}
        </View>
        <Text variant="mono" tone="subtle" numberOfLines={1} ellipsizeMode="middle" style={{ fontSize: 10 }}>
          #{entry.hash}
        </Text>
      </View>
    </Card>
  );
}
