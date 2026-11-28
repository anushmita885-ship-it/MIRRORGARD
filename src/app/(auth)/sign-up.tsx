import { useRef, useState } from "react";
import { Pressable, View, type TextInputInstance } from "react-native";
import { router } from "expo-router";
import { Lock, Mail, UserRound } from "lucide-react-native";
import { AccountLocation, AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/inputs";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import { haptic } from "@/lib/haptics";

export default function SignUp() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sample, setSample] = useState(true);
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const submit = async () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = "A first name or nickname is enough.";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "Enter a valid email.";
    if (password.length < 8) next.password = "Use at least 8 characters.";
    setErrors(next);
    if (Object.keys(next).length) return haptic.warning();
    setBusy(true);
    try {
      await api.auth.signUp({ name, email, password, sampleData: sample });
      haptic.success();
      router.replace("/");
    } catch (e) {
      setErrors({ form: (e as Error).message });
      haptic.warning();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your private space"
      subtitle="Only you can see what you add. You can delete everything at any time."
      footer={
        <View style={{ gap: 14 }}>
          {!!errors.form && (
            <Text variant="callout" tone="danger" align="center">
              {errors.form}
            </Text>
          )}
          <Button size="lg" block loading={busy} onPress={submit}>
            Create account
          </Button>
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 6 }}>
            <Text variant="callout" tone="muted">
              Already have one?
            </Text>
            <Pressable onPress={() => router.replace("/sign-in")} accessibilityRole="link" hitSlop={8}>
              <Text variant="callout" tone="accent" weight="semibold">
                Sign in
              </Text>
            </Pressable>
          </View>
          <AccountLocation />
        </View>
      }
    >
      <TextField
        label="What should we call you?"
        icon={UserRound}
        value={name}
        onChangeText={setName}
        placeholder="First name or nickname"
        autoComplete="name-given"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        error={errors.name}
      />
      <TextField
        ref={emailRef}
        label="Email"
        icon={Mail}
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        error={errors.email}
        hint="Tip: use an address the person harming you doesn't know."
      />
      <TextField
        ref={passwordRef}
        label="Password"
        icon={Lock}
        password
        value={password}
        onChangeText={setPassword}
        placeholder="At least 8 characters"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        error={errors.password}
      />
      <ListGroup>
        <ListRow
          title="Start with a sample workspace"
          subtitle="Three fictional cases with neutral illustrations, so you can explore safely."
          toggle={{ value: sample, onChange: setSample }}
        />
      </ListGroup>
    </AuthShell>
  );
}
