import { useRef, useState } from "react";
import { Pressable, View, type TextInputInstance } from "react-native";
import { Link, router } from "expo-router";
import { Lock, Mail } from "lucide-react-native";
import { AccountLocation, AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/inputs";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import { haptic } from "@/lib/haptics";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  const submit = async () => {
    if (!email.includes("@")) return setError("Enter the email you signed up with.");
    if (!password) return setError("Enter your password.");
    setError(undefined);
    setBusy(true);
    try {
      await api.auth.signIn(email, password);
      haptic.success();
      router.replace("/");
    } catch (e) {
      setError((e as Error).message);
      haptic.warning();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to open your private space."
      footer={
        <View style={{ gap: 14 }}>
          <Button size="lg" block loading={busy} onPress={submit}>
            Sign in
          </Button>
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 6 }}>
            <Text variant="callout" tone="muted">
              New here?
            </Text>
            <Pressable onPress={() => router.replace("/sign-up")} accessibilityRole="link" hitSlop={8}>
              <Text variant="callout" tone="accent" weight="semibold">
                Create an account
              </Text>
            </Pressable>
          </View>
          <AccountLocation />
        </View>
      }
    >
      <TextField
        label="Email"
        icon={Mail}
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="Password"
        icon={Lock}
        password
        value={password}
        onChangeText={setPassword}
        placeholder="Your password"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
        error={error}
      />
      <Link href="/forgot-password" asChild>
        <Pressable accessibilityRole="link" hitSlop={8} style={{ alignSelf: "flex-end" }}>
          <Text variant="callout" tone="accent" weight="semibold">
            Forgot password?
          </Text>
        </Pressable>
      </Link>
    </AuthShell>
  );
}
