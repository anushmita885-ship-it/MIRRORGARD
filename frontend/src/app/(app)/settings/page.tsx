"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Download, LoaderCircle, Monitor, Moon, RotateCcw, Sun, Trash2 } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Field } from "@/components/common/field";
import { PageHeader, Section } from "@/components/common/page";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api } from "@/lib/api";
import { downloadBlob, formatDateTime } from "@/lib/format";
import { SAFETY_DEFAULTS, updateSafetySettings, useSafetySettings } from "@/lib/safety";
import { notifySessionChanged, useSession } from "@/lib/session";

function Row({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-md">
        <p className="text-sm font-medium">{title}</p>
        {description && <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function DeleteEverything() {
  const router = useRouter();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive">
          <Trash2 /> Delete everything
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete your account and all data?</DialogTitle>
          <DialogDescription>
            Every incident, file, fingerprint, ledger entry and takedown record is permanently deleted. This can&apos;t be undone. Export first if you might need anything.
          </DialogDescription>
        </DialogHeader>
        <Field label={<>Type <span className="font-mono">DELETE</span> to confirm</>} htmlFor="confirm">
          <Input id="confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
        </Field>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={confirm !== "DELETE" || busy}
            onClick={async () => {
              setBusy(true);
              await api.account.deleteAll();
              qc.clear();
              notifySessionChanged();
              router.replace("/");
            }}
          >
            {busy && <LoaderCircle className="animate-spin" />}
            Delete permanently
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function SettingsPage() {
  const session = useSession();
  const qc = useQueryClient();
  const safety = useSafetySettings();
  const { theme, setTheme } = useTheme();
  const [name, setName] = useState(session?.user.name ?? "");
  const [email, setEmail] = useState(session?.user.email ?? "");
  const [exitUrl, setExitUrl] = useState(safety.quickExitUrl);
  const [saving, setSaving] = useState(false);

  async function saveProfile() {
    setSaving(true);
    try {
      await api.auth.updateProfile({ name: name.trim(), email: email.trim() });
      notifySessionChanged();
      toast.success("Profile saved");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" />

      <div className="space-y-6">
        <Section title="Profile" description="Only you can see this.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="name" hint="A nickname is fine.">
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Email" htmlFor="email">
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
          </div>
          <Button className="mt-4" size="sm" onClick={saveProfile} disabled={saving || (name === session?.user.name && email === session?.user.email)}>
            Save profile
          </Button>
        </Section>

        <Section title="Safety on this device" description="These preferences stay on this device only.">
          <div className="divide-y">
            <Row title="Blur sensitive media" description="Suspected images stay blurred until you choose to view them.">
              <Switch checked={safety.blurByDefault} onCheckedChange={(v) => updateSafetySettings({ blurByDefault: v })} aria-label="Blur sensitive media" />
            </Row>
            <Row title="Content warnings" description="Ask before showing sensitive media.">
              <Switch checked={safety.contentWarnings} onCheckedChange={(v) => updateSafetySettings({ contentWarnings: v })} aria-label="Content warnings" />
            </Row>
            <Row title="Press Esc twice to leave" description="Instantly switches to the quick-exit page from anywhere.">
              <Switch checked={safety.doubleEscape} onCheckedChange={(v) => updateSafetySettings({ doubleEscape: v })} aria-label="Double Escape quick exit" />
            </Row>
            <div className="py-4 last:pb-0">
              <Label htmlFor="exit" className="text-sm font-medium">
                Quick-exit destination
              </Label>
              <p className="mt-0.5 text-[13px] text-muted-foreground">Choose a site that looks ordinary on this device.</p>
              <div className="mt-3 flex gap-2">
                <Input id="exit" value={exitUrl} onChange={(e) => setExitUrl(e.target.value)} />
                <Button
                  variant="outline"
                  disabled={exitUrl === safety.quickExitUrl || !/^https:\/\/\S+\.\S+/.test(exitUrl)}
                  onClick={() => {
                    updateSafetySettings({ quickExitUrl: exitUrl });
                    toast.success("Quick exit updated");
                  }}
                >
                  Save
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Reset to default"
                  onClick={() => {
                    setExitUrl(SAFETY_DEFAULTS.quickExitUrl);
                    updateSafetySettings({ quickExitUrl: SAFETY_DEFAULTS.quickExitUrl });
                  }}
                >
                  <RotateCcw />
                </Button>
              </div>
            </div>
            <Row
              title="Processing consent"
              description={safety.processingConsentAt ? `Given on ${formatDateTime(safety.processingConsentAt)}. You'll be asked again before the next upload if you withdraw it.` : "You'll be asked before your first upload."}
            >
              {safety.processingConsentAt && (
                <Button variant="outline" size="sm" onClick={() => updateSafetySettings({ processingConsentAt: undefined })}>
                  Withdraw
                </Button>
              )}
            </Row>
          </div>
        </Section>

        <Section title="Appearance">
          <ToggleGroup type="single" value={theme ?? "system"} onValueChange={(v) => v && setTheme(v)} variant="outline">
            <ToggleGroupItem value="light" className="px-3">
              <Sun /> Light
            </ToggleGroupItem>
            <ToggleGroupItem value="dark" className="px-3">
              <Moon /> Dark
            </ToggleGroupItem>
            <ToggleGroupItem value="system" className="px-3">
              <Monitor /> System
            </ToggleGroupItem>
          </ToggleGroup>
        </Section>

        <Section title="Your data">
          <div className="divide-y">
            <Row title="Export everything" description="A copy of all your records as JSON. Files can be exported from the evidence vault.">
              <Button variant="outline" onClick={async () => downloadBlob(await api.account.exportAll(), `mirrorgard-export-${new Date().toISOString().slice(0, 10)}.json`)}>
                <Download /> Export
              </Button>
            </Row>
            {api.mode === "mock" && api.account.resetDemo && (
              <Row title="Reset demo workspace" description="Replaces everything in this browser with the sample cases.">
                <Button
                  variant="outline"
                  onClick={async () => {
                    await api.account.resetDemo!();
                    await qc.invalidateQueries();
                    toast.success("Sample workspace restored");
                  }}
                >
                  <RotateCcw /> Reset
                </Button>
              </Row>
            )}
            <Row title="Delete account and data" description="Permanently removes everything. You'll be signed out.">
              <DeleteEverything />
            </Row>
          </div>
        </Section>
      </div>
    </div>
  );
}
