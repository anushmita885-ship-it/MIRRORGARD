"use client";

import { useState } from "react";
import { Fingerprint, Lock, LoaderCircle, Plus } from "lucide-react";
import { Field } from "@/components/common/field";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api";
import type { Audience } from "@/lib/api/types";
import { AUDIENCE_OPTIONS } from "@/lib/constants";
import { AUDIENCE_LABEL } from "@/lib/format";
import { useApiMutation } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { FileDropzone, SelectedFile } from "./file-dropzone";

export function RegisterMediaDialog({ trigger }: { trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [sharedWhere, setSharedWhere] = useState("");
  const [audience, setAudience] = useState<Audience>("friends");
  const [intendedContext, setIntendedContext] = useState("");
  const [permittedUse, setPermittedUse] = useState("");
  const [storeCopy, setStoreCopy] = useState(true);

  function reset() {
    setFile(null);
    setTitle("");
    setSharedWhere("");
    setAudience("friends");
    setIntendedContext("");
    setPermittedUse("");
    setStoreCopy(true);
  }

  const register = useApiMutation(
    () =>
      api.media.register({
        file: file!,
        title: title.trim() || file!.name.replace(/\.[^.]+$/, ""),
        consent: {
          sharedWhere: sharedWhere.trim() || "Not shared yet",
          audience,
          intendedContext: intendedContext.trim() || "—",
          permittedUse: permittedUse.trim() || "No reuse without my permission.",
        },
        storeCopy,
      }),
    { success: (m) => `“${m.title}” is registered and fingerprinted` },
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus /> Register media
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Register media</DialogTitle>
          <DialogDescription>Fingerprint a photo or video so edited and re-uploaded versions can be recognised later.</DialogDescription>
        </DialogHeader>

        {file ? <SelectedFile file={file} onRemove={() => setFile(null)} /> : <FileDropzone compact onFiles={([f]) => setFile(f)} />}

        <Field label="Name" htmlFor="m-title" optional>
          <Input id="m-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Graduation portrait" />
        </Field>

        <div className="space-y-3 rounded-xl border p-4">
          <div>
            <p className="text-[13px] font-medium">Consent context</p>
            <p className="text-xs text-muted-foreground">Recorded in your consent ledger with a timestamp.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_9.5rem]">
            <Field label="Where you shared it" htmlFor="m-where">
              <Input id="m-where" value={sharedWhere} onChange={(e) => setSharedWhere(e.target.value)} placeholder="e.g. Instagram — private account" />
            </Field>
            <Field label="Audience">
              <Select value={audience} onValueChange={(v) => setAudience(v as Audience)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AUDIENCE_OPTIONS.map((a) => (
                    <SelectItem key={a.value} value={a.value}>
                      {AUDIENCE_LABEL[a.value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Why you shared it" htmlFor="m-ctx">
            <Input id="m-ctx" value={intendedContext} onChange={(e) => setIntendedContext(e.target.value)} placeholder="e.g. Birthday post for friends" />
          </Field>
          <Field label="What you allow" htmlFor="m-use">
            <Input id="m-use" value={permittedUse} onChange={(e) => setPermittedUse(e.target.value)} placeholder="e.g. Viewing only. No downloading, editing or reposting." />
          </Field>
        </div>

        <div className="space-y-2">
          <p className="text-[13px] font-medium">Storage</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              { v: true, icon: Lock, t: "Keep an encrypted copy", d: "Lets you preview it and compare visually." },
              { v: false, icon: Fingerprint, t: "Fingerprints only", d: "The file never leaves your device. Recommended for intimate images." },
            ].map((o) => (
              <button
                key={String(o.v)}
                type="button"
                onClick={() => setStoreCopy(o.v)}
                aria-pressed={storeCopy === o.v}
                className={cn("rounded-lg border p-3 text-left transition-colors", storeCopy === o.v ? "border-foreground bg-muted/50" : "hover:bg-muted/40")}
              >
                <o.icon className="size-4" />
                <p className="mt-2 text-[13px] font-medium">{o.t}</p>
                <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{o.d}</p>
              </button>
            ))}
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button disabled={!file || register.isPending} onClick={() => register.mutate(undefined, { onSuccess: () => setOpen(false) })}>
            {register.isPending && <LoaderCircle className="animate-spin" />}
            {register.isPending ? "Fingerprinting…" : "Register"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
