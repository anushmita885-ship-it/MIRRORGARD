"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { Field } from "@/components/common/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { notifySessionChanged } from "@/lib/session";

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sampleData, setSampleData] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Add a name — it can be a nickname.";
    if (!email.includes("@")) next.email = "Enter a valid email address.";
    if (password.length < 8) next.password = "Use at least 8 characters.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await api.auth.signUp({ name, email, password, sampleData: api.mode === "mock" && sampleData });
      notifySessionChanged();
      router.replace("/dashboard");
    } catch (err) {
      setErrors({ form: (err as Error).message });
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="font-display text-4xl">Start privately</h1>
      <p className="mt-2 text-sm text-muted-foreground">Your workspace is visible only to you.</p>

      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <Field label="What should we call you?" htmlFor="name" hint="Any name you're comfortable with — it doesn't need to be your real one." error={errors.name}>
          <Input id="name" autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Email" htmlFor="email" hint="Consider an address that only you can access." error={errors.email}>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters." error={errors.password}>
          <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>

        {api.mode === "mock" && (
          <div className="flex items-start gap-2.5 rounded-lg border bg-surface p-3">
            <Checkbox id="sample" checked={sampleData} onCheckedChange={(v) => setSampleData(v === true)} className="mt-0.5" />
            <Label htmlFor="sample" className="block text-sm leading-snug font-normal">
              Start with a sample workspace
              <span className="mt-0.5 block text-xs text-muted-foreground">Fictional cases with neutral illustrations — useful for demos.</span>
            </Label>
          </div>
        )}

        {errors.form && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
            {errors.form}
          </p>
        )}
        <Button type="submit" className="h-9 w-full" disabled={busy}>
          {busy && <LoaderCircle className="animate-spin" />}
          Create workspace
        </Button>
        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          Nothing you add is shared with anyone unless you choose to export or send it.
        </p>
      </form>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already have a workspace?{" "}
        <Link href="/sign-in" className="font-medium text-foreground underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
