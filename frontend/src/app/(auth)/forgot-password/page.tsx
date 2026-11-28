"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, LoaderCircle, MailCheck } from "lucide-react";
import { Field } from "@/components/common/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) return setError("Enter the email you signed up with.");
    setBusy(true);
    try {
      await api.auth.requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div>
        <div className="flex size-10 items-center justify-center rounded-full bg-muted">
          <MailCheck className="size-5" />
        </div>
        <h1 className="font-display mt-6 text-4xl">Check your inbox</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          If an account exists for <span className="text-foreground">{email}</span>, we&apos;ve sent a link to reset your
          password. The email won&apos;t mention MIRRORGARD in its subject line.
        </p>
        <Button asChild variant="outline" className="mt-8 w-full">
          <Link href="/sign-in">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <Link href="/sign-in" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Back
      </Link>
      <h1 className="font-display mt-4 text-4xl">Reset password</h1>
      <p className="mt-2 text-sm text-muted-foreground">We&apos;ll email you a secure link.</p>
      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <Field label="Email" htmlFor="email" error={error}>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </Field>
        <Button type="submit" className="h-9 w-full" disabled={busy}>
          {busy && <LoaderCircle className="animate-spin" />}
          Send reset link
        </Button>
      </form>
    </div>
  );
}
