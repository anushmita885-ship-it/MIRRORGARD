import { useState } from "react";
import { router } from "expo-router";
import { MailCheck, Mail } from "lucide-react-native";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/inputs";
import { EmptyState } from "@/components/ui/surface";
import { api } from "@/lib/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async () => {
    if (!email.includes("@")) return setError("Enter the email you signed up with.");
    setBusy(true);
    try {
      await api.auth.requestPasswordReset(email);
      setSent(true);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthShell title="Check your inbox" footer={<Button size="lg" block onPress={() => router.replace("/sign-in")}>Back to sign in</Button>}>
        <EmptyState
          icon={MailCheck}
          title="If that account exists, a reset link is on its way"
          body="For your privacy we don't confirm whether an email is registered. The link expires in 30 minutes."
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one."
      footer={
        <Button size="lg" block loading={busy} onPress={submit}>
          Send reset link
        </Button>
      }
    >
      <TextField
        label="Email"
        icon={Mail}
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        error={error}
        onSubmitEditing={submit}
      />
    </AuthShell>
  );
}
