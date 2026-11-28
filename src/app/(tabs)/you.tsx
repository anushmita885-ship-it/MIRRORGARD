import { useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import Constants from "expo-constants";
import { useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Download,
  EyeOff,
  LifeBuoy,
  LogOut,
  MessageCircleHeart,
  RefreshCw,
  Server,
  ShieldAlert,
  Smartphone,
  SquarePen,
  Trash2,
  Vibrate,
} from "lucide-react-native";
import { TabScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { Segmented, TextField } from "@/components/ui/inputs";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { ServerStatusPill } from "@/components/domain/server-status";
import { Card } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import { clearSync } from "@/lib/api/backend";
import { shareFile } from "@/lib/files";
import { updateSafetySettings, useSafetySettings } from "@/lib/safety";
import { useSession } from "@/lib/session";
import { toast } from "@/lib/toast";
import { useTheme, type ThemePreference } from "@/theme";

function confirm(title: string, message: string, action: string) {
  return new Promise<boolean>((resolve) =>
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: action, style: "destructive", onPress: () => resolve(true) },
    ]),
  );
}

export default function You() {
  const { colors: c, preference, setPreference } = useTheme();
  const session = useSession();
  const safety = useSafetySettings();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(session?.user.name ?? "");
  const [busy, setBusy] = useState<string | null>(null);

  const user = session?.user;
  const initial = (user?.name ?? "?").trim().charAt(0).toUpperCase();

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toast.error("Something went wrong", { description: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  return (
    <TabScreen title="You" subtitle="Your profile, safety and data.">
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
            <Text variant="heading" tone="accent">
              {initial}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="subheading" numberOfLines={1}>
              {user?.name}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {user?.email}
            </Text>
          </View>
          <Button
            variant="outline"
            size="sm"
            icon={SquarePen}
            onPress={() => {
              setName(user?.name ?? "");
              setEditing(true);
            }}
            accessibilityLabel="Edit name"
          />
        </View>
      </Card>

      <ListGroup title="Safety" footer="These settings belong to this phone, which matters if it's shared.">
        <ListRow icon={Vibrate} title="Shake to exit" subtitle="Shake twice to leave the app instantly" toggle={{ value: safety.shakeToExit, onChange: (v) => updateSafetySettings({ shakeToExit: v }) }} />
        <ListRow icon={EyeOff} title="Blur sensitive images" subtitle="Hidden until you choose to look" toggle={{ value: safety.blurByDefault, onChange: (v) => updateSafetySettings({ blurByDefault: v }) }} />
        <ListRow icon={Smartphone} title="Hide in app switcher" subtitle="Covers the screen when you leave the app" toggle={{ value: safety.hideInSwitcher, onChange: (v) => updateSafetySettings({ hideInSwitcher: v }) }} />
        <ListRow icon={ShieldAlert} title="More safety options" subtitle="Exit website, content warnings" onPress={() => router.push("/safety")} />
      </ListGroup>

      <View style={{ gap: 8 }}>
        <Text variant="overline" tone="subtle" style={{ marginLeft: 4 }}>
          Appearance
        </Text>
        <Segmented<ThemePreference>
          value={preference}
          onChange={setPreference}
          options={[
            { value: "light", label: "Light" },
            { value: "system", label: "Automatic" },
            { value: "dark", label: "Dark" },
          ]}
        />
      </View>

      <ListGroup title="Help">
        <ListRow icon={LifeBuoy} title="Helplines & support" subtitle="1930, cybercrime.gov.in, women's helplines" onPress={() => router.push("/support")} />
        <ListRow icon={MessageCircleHeart} iconTone="success" title="Guidance assistant" onPress={() => router.push("/assistant")} />
        <ListRow icon={BookOpen} iconTone="info" title="How MIRRORGARD works" subtitle="What it can and can't do" onPress={() => router.push("/about")} />
      </ListGroup>

      <ListGroup title="Connection">
        <ListRow icon={Server} iconTone="info" title="MIRRORGARD server" subtitle="FastAPI backend and live features" value={<ServerStatusPill />} onPress={() => router.push("/server")} />
      </ListGroup>

      <ListGroup title="Your data">
        <ListRow
          icon={Download}
          title="Export all my data"
          subtitle="A JSON file of every record you've made"
          value={busy === "export" ? "Preparing…" : undefined}
          onPress={() =>
            run("export", async () => {
              const f = await api.account.exportAll();
              await shareFile(f, "Save your MIRRORGARD data");
            })
          }
        />
        {!!api.account.resetDemo && (
          <ListRow
            icon={RefreshCw}
            title="Reset sample workspace"
            subtitle="Replaces everything with the three sample cases"
            onPress={() =>
              run("reset", async () => {
                if (!(await confirm("Reset to the sample workspace?", "Everything you've added on this phone will be replaced.", "Reset"))) return;
                await api.account.resetDemo!();
                clearSync();
                await qc.invalidateQueries();
                toast.success("Sample workspace restored");
              })
            }
          />
        )}
        <ListRow
          icon={Trash2}
          destructive
          title="Delete everything"
          subtitle="Removes your account, cases and files from this phone"
          onPress={() =>
            run("delete", async () => {
              if (!(await confirm("Delete everything?", "This permanently removes your account, cases, evidence and files from this phone. It can't be undone.", "Delete"))) return;
              await api.account.deleteAll();
              clearSync();
              qc.clear();
            })
          }
        />
      </ListGroup>

      <Button variant="outline" icon={LogOut} block loading={busy === "signout"} onPress={() => run("signout", () => api.auth.signOut())}>
        Sign out
      </Button>
      <Text variant="caption" tone="subtle" align="center">
        MIRRORGARD {Constants.expoConfig?.version ?? ""} · Your image. Your identity. Your control.
      </Text>

      <Sheet
        open={editing}
        onClose={() => setEditing(false)}
        title="Your name"
        description="Only shown to you, and on reports you export."
        footer={
          <Button
            block
            size="lg"
            loading={busy === "name"}
            disabled={!name.trim()}
            onPress={() =>
              run("name", async () => {
                await api.auth.updateProfile({ name: name.trim() });
                setEditing(false);
                toast.success("Name updated");
              })
            }
          >
            Save
          </Button>
        }
      >
        <TextField label="Name or nickname" value={name} onChangeText={setName} autoFocus />
      </Sheet>
    </TabScreen>
  );
}
