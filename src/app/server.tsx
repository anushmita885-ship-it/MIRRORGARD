import { useState } from "react";
import { View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, CircleCheck, Cpu, FolderSync, Lock, LogIn, LogOut, Plug, RefreshCw, Unplug, UserPlus } from "lucide-react-native";
import { ServerStatusPill } from "@/components/domain/server-status";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/inputs";
import { KeyValue, ListGroup, ListRow } from "@/components/ui/list";
import { Callout, Card, Divider, Pill, SectionHeader } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import {
  API_PREFIX,
  CONTRACT_ENDPOINTS,
  ENV_BACKEND_URL,
  checkBackend,
  getServerSession,
  isLive,
  normaliseBaseUrl,
  resetBackendUrl,
  setBackendUrl,
  testBackendUrl,
  updateBackendPrefs,
  useBackendPrefs,
  useBackendStatus,
  useBackendUrl,
  useServerSession,
} from "@/lib/api/backend";
import { createServerAccount, signInToServer, signOutOfServer, syncWithServer, useServerSyncStatus } from "@/lib/api/hybrid";
import { formatRelative } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { useSession } from "@/lib/session";
import { toast } from "@/lib/toast";

function ServerAccount() {
  const qc = useQueryClient();
  const session = useSession();
  const stored = useServerSession();
  const sync = useServerSyncStatus();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"signin" | "create" | "sync" | null>(null);
  const [error, setError] = useState<string>();

  const valid = !!stored && !!getServerSession();
  const canSignIn = isLive("POST", "/auth/login");
  const canRegister = isLive("POST", "/auth/register");

  const run = async (kind: "signin" | "create", fn: (pw: string) => Promise<unknown>) => {
    if (!password) return setError("Enter your password.");
    setError(undefined);
    setBusy(kind);
    try {
      await fn(password);
      setPassword("");
      haptic.success();
      toast.success(kind === "create" ? "Server account created" : "Signed in to your server");
      await qc.invalidateQueries();
    } catch (e) {
      haptic.warning();
      const err = e as Error & { detail?: string };
      setError(err.detail ? `${err.message} ${err.detail}` : err.message);
    } finally {
      setBusy(null);
    }
  };

  const syncNow = async () => {
    setBusy("sync");
    try {
      const changed = await syncWithServer({ force: true });
      await qc.invalidateQueries();
      toast.success(changed ? `${changed} case${changed === 1 ? "" : "s"} updated from your server` : "Cases are up to date");
    } finally {
      setBusy(null);
    }
  };

  if (!session) {
    return (
      <Card>
        <Text variant="subheading">Server account</Text>
        <Text variant="callout" tone="muted" style={{ marginTop: 6 }}>
          Sign in to the app to use your server account.
        </Text>
      </Card>
    );
  }

  return (
    <Card>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text variant="subheading">Server account</Text>
          {valid ? (
            <Pill tone="success" dot size="sm">
              Signed in
            </Pill>
          ) : (
            <Pill tone={stored ? "warning" : "neutral"} dot size="sm">
              {stored ? "Expired" : "Not signed in"}
            </Pill>
          )}
        </View>
        <KeyValue label="Email" value={stored?.user.email ?? session.user.email} />
        {valid ? (
          <>
            <KeyValue label="Sign-in expires" value={formatRelative(stored?.expires_at)} />
            <KeyValue
              label="Cases synced"
              value={sync.running ? "Syncing…" : sync.lastSyncedAt ? formatRelative(sync.lastSyncedAt) : "Not yet"}
            />
            {!!sync.error && (
              <Text variant="callout" tone="danger" style={{ marginTop: 6 }}>
                {sync.error}
              </Text>
            )}
            <View style={{ flexDirection: "row", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
              <Button size="sm" variant="secondary" icon={RefreshCw} loading={busy === "sync" || sync.running} onPress={syncNow}>
                Sync now
              </Button>
              <Button size="sm" variant="ghost" icon={LogOut} onPress={() => signOutOfServer()}>
                Sign out of server
              </Button>
            </View>
          </>
        ) : (
          <View style={{ gap: 12, marginTop: 8 }}>
            <Text variant="callout" tone="muted">
              {stored
                ? "Your server sign-in has expired. Enter your password to keep syncing."
                : "Sign in with this account's email to sync your cases and use the server's checks."}
            </Text>
            <TextField
              label="Server password"
              icon={Lock}
              password
              value={password}
              onChangeText={setPassword}
              autoComplete="current-password"
              textContentType="password"
              error={error}
            />
            <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
              <Button size="sm" icon={LogIn} loading={busy === "signin"} disabled={!canSignIn} onPress={() => run("signin", signInToServer)}>
                Sign in
              </Button>
              {!stored && canRegister && (
                <Button size="sm" variant="outline" icon={UserPlus} loading={busy === "create"} onPress={() => run("create", createServerAccount)}>
                  Create server account
                </Button>
              )}
            </View>
          </View>
        )}
      </View>
    </Card>
  );
}

export default function ServerConnection() {
  const status = useBackendStatus();
  const url = useBackendUrl();
  const prefs = useBackendPrefs();
  const [draft, setDraft] = useState(url);
  const [testing, setTesting] = useState(false);

  const modules = [...new Set(CONTRACT_ENDPOINTS.map((e) => e.module))];
  const liveCount = CONTRACT_ENDPOINTS.filter((e) => isLive(e.method, e.path)).length;

  const test = async () => {
    const target = normaliseBaseUrl(draft);
    if (!target) return;
    setTesting(true);
    try {
      const h = await testBackendUrl(target);
      haptic.success();
      toast.success("Server reachable", { description: h?.message ?? `status: ${h?.status}` });
    } catch (e) {
      haptic.warning();
      toast.error("Couldn't reach that address", { description: (e as Error).message });
    } finally {
      setTesting(false);
    }
  };

  const save = () => {
    setBackendUrl(draft);
    setDraft(normaliseBaseUrl(draft));
    toast.info("Saved. Checking the connection…");
  };

  return (
    <StackScreen title="MIRRORGARD server" refreshable>
      <PageIntro
        title="Server connection"
        body="The app works fully on this phone. When it can reach your MIRRORGARD server, each feature switches over as soon as the server offers it."
      />

      <Card>
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text variant="subheading">Status</Text>
            <ServerStatusPill />
          </View>
          {status.state === "off" ? (
            <Text variant="callout" tone="muted" style={{ marginTop: 6 }}>
              No server set up. Everything runs on this phone.
            </Text>
          ) : (
            <>
              <KeyValue label="Address" value={`${status.url}${API_PREFIX}`} mono />
              {status.state === "online" && (
                <>
                  <KeyValue label="Health" value={status.message ?? "ok"} />
                  <KeyValue label="Live endpoints" value={`${liveCount} of ${CONTRACT_ENDPOINTS.length}`} />
                  <KeyValue label="Checked" value={formatRelative(status.checkedAt)} />
                </>
              )}
              {status.state === "offline" && (
                <Text variant="callout" tone="danger" style={{ marginTop: 6 }}>
                  {status.error}
                  {status.detail ? ` (${status.detail})` : ""}
                </Text>
              )}
            </>
          )}
          <View style={{ flexDirection: "row", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
            <Button size="sm" variant="secondary" icon={RefreshCw} loading={status.state === "checking"} disabled={status.state === "off"} onPress={() => checkBackend()}>
              Check again
            </Button>
            {status.state !== "off" && (
              <Button size="sm" variant="outline" icon={BookOpen} onPress={() => WebBrowser.openBrowserAsync(`${url}${API_PREFIX}/docs`)}>
                API docs
              </Button>
            )}
          </View>
        </View>
      </Card>

      {status.state === "online" && isLive("POST", "/auth/login") && <ServerAccount />}

      <View style={{ gap: 12 }}>
        <TextField
          label="Server address"
          value={draft}
          onChangeText={setDraft}
          placeholder="http://192.168.1.42:8000"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          hint={`The app adds ${API_PREFIX} for you.`}
        />
        <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
          <Button size="sm" variant="outline" icon={Plug} loading={testing} disabled={!draft.trim()} onPress={test}>
            Test
          </Button>
          <Button size="sm" icon={CircleCheck} disabled={normaliseBaseUrl(draft) === url} onPress={save}>
            Save
          </Button>
          {!!url && (
            <Button
              size="sm"
              variant="ghost"
              icon={Unplug}
              onPress={() => {
                setBackendUrl("");
                setDraft("");
              }}
            >
              Disconnect
            </Button>
          )}
          {!!ENV_BACKEND_URL && url !== ENV_BACKEND_URL && (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => {
                resetBackendUrl();
                setDraft(ENV_BACKEND_URL);
              }}
            >
              Use .env address
            </Button>
          )}
        </View>
        <Callout tone="info" title="Testing on a phone?">
          localhost on a phone means the phone itself. Use your computer&apos;s local network IP (for example http://192.168.1.42:8000), run the server with --host 0.0.0.0, and allow port 8000 through the firewall.
        </Callout>
      </View>

      <ListGroup
        title="What the app may send"
        footer="Photos are only uploaded when server analysis is on, or when you agree to a reverse image search. Everything stays on this phone too, as your own copy."
      >
        <ListRow
          icon={FolderSync}
          title="Sync cases with the server"
          subtitle="New cases and changes go both ways. Takedowns and consent entries too, once the server supports them."
          toggle={{ value: prefs.syncRecords, onChange: (v) => updateBackendPrefs({ syncRecords: v }) }}
        />
        <ListRow
          icon={Cpu}
          title="Server analysis"
          subtitle="Uploads images you check to your server, where they're kept privately, for its AI-generation, face and forensic checks"
          toggle={{ value: prefs.serverAnalysis, onChange: (v) => updateBackendPrefs({ serverAnalysis: v }) }}
        />
      </ListGroup>

      <View style={{ gap: 12 }}>
        <SectionHeader title="API contract" />
        <Text variant="caption" tone="muted">
          {status.state === "online" && !status.schema
            ? "The server's OpenAPI schema couldn't be read, so only /health is known to be live."
            : "Endpoints in the backend's API_CONTRACT.md, and whether your server has them yet."}
        </Text>
        <Card padding={0}>
          {modules.map((mod, mi) => (
            <View key={mod}>
              {mi > 0 && <Divider />}
              <View style={{ padding: 14, gap: 10 }}>
                <Text variant="label" tone="subtle">
                  {mod.toUpperCase()}
                </Text>
                {CONTRACT_ENDPOINTS.filter((e) => e.module === mod).map((e) => {
                  const live = isLive(e.method, e.path);
                  return (
                    <View key={e.method + e.path} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <Text variant="mono" tone="muted" style={{ width: 48, fontSize: 11 }}>
                        {e.method}
                      </Text>
                      <View style={{ flex: 1 }}>
                        <Text variant="mono" style={{ fontSize: 12 }} numberOfLines={1}>
                          {e.path}
                        </Text>
                        <Text variant="caption" tone="subtle" style={{ fontSize: 11, lineHeight: 14 }} numberOfLines={1}>
                          {e.usedFor}
                        </Text>
                      </View>
                      <Pill tone={live ? "success" : "neutral"} size="sm">
                        {live ? "Live" : "Planned"}
                      </Pill>
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
        </Card>
      </View>
    </StackScreen>
  );
}
