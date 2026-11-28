"use client";

import { useState } from "react";
import { LoaderCircle, Plus } from "lucide-react";
import { Field } from "@/components/common/field";
import { FileDropzone, SelectedFile } from "@/components/media/file-dropzone";
import { MinorSafeguardNotice } from "@/components/safety/minor-notice";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import type { EvidenceKind, Incident } from "@/lib/api/types";
import { EVIDENCE_KIND_OPTIONS, PLATFORM_OPTIONS } from "@/lib/constants";
import { EVIDENCE_KIND_LABEL } from "@/lib/format";
import { useApiMutation } from "@/lib/queries";

export function AddEvidenceDialog({ incident, trigger }: { incident: Incident; trigger?: React.ReactNode }) {
  const restricted = incident.involvesMinor !== "no";
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(restricted ? "link" : "file");
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<EvidenceKind>("suspected");
  const [label, setLabel] = useState("");
  const [sensitive, setSensitive] = useState(true);
  const [url, setUrl] = useState("");
  const [platform, setPlatform] = useState("");
  const [capturedAt, setCapturedAt] = useState("");
  const [note, setNote] = useState("");

  function reset() {
    setFile(null);
    setKind("suspected");
    setLabel("");
    setSensitive(true);
    setUrl("");
    setPlatform("");
    setCapturedAt("");
    setNote("");
  }

  const add = useApiMutation(
    () =>
      api.evidence.add({
        incidentId: incident.id,
        kind: tab === "link" ? "url" : kind,
        label: label.trim() || (tab === "link" ? `Link${platform ? ` on ${platform}` : ""}` : `${EVIDENCE_KIND_LABEL[kind]} — ${file?.name ?? ""}`),
        file: tab === "file" ? file ?? undefined : undefined,
        url: url.trim() || undefined,
        sourcePlatform: platform || undefined,
        capturedAt: capturedAt ? new Date(capturedAt).toISOString() : undefined,
        note: note.trim() || undefined,
        sensitive,
      }),
    { success: "Evidence added and fingerprinted" },
  );

  const valid = tab === "file" ? !!file : /^https?:\/\/\S+\.\S+/.test(url);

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
            <Plus /> Add evidence
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add evidence</DialogTitle>
          <DialogDescription>Files are hashed on arrival so you can later prove they haven&apos;t changed.</DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="w-full">
            <TabsTrigger value="file" disabled={restricted}>
              File
            </TabsTrigger>
            <TabsTrigger value="link">Link</TabsTrigger>
          </TabsList>

          <TabsContent value="file" className="mt-4 space-y-4">
            {file ? (
              <SelectedFile file={file} onRemove={() => setFile(null)} />
            ) : (
              <FileDropzone
                compact
                accept="image/*,video/*,application/pdf"
                onFiles={([f]) => {
                  setFile(f);
                  if (f.type.startsWith("video/")) setKind("video");
                }}
              />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type">
                <Select
                  value={kind}
                  onValueChange={(v) => {
                    setKind(v as EvidenceKind);
                    setSensitive(v === "suspected" || v === "video");
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EVIDENCE_KIND_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {EVIDENCE_KIND_LABEL[o.value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Found on" optional>
                <Select value={platform} onValueChange={setPlatform}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Platform" />
                  </SelectTrigger>
                  <SelectContent>
                    {PLATFORM_OPTIONS.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="Where it was found" htmlFor="ev-url" optional>
              <Input id="ev-url" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
            </Field>
          </TabsContent>

          <TabsContent value="link" className="mt-4 space-y-4">
            {restricted && <MinorSafeguardNotice />}
            <Field label="URL" htmlFor="ev-link">
              <Input id="ev-link" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
            </Field>
            <Field label="Platform" optional>
              <Select value={platform} onValueChange={setPlatform}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Platform" />
                </SelectTrigger>
                <SelectContent>
                  {PLATFORM_OPTIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </TabsContent>
        </Tabs>

        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <Field label="Label" htmlFor="ev-label" optional>
            <Input id="ev-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Post on the fake account" />
          </Field>
          <Field label="Seen on" htmlFor="ev-date" optional>
            <Input id="ev-date" type="date" value={capturedAt} onChange={(e) => setCapturedAt(e.target.value)} />
          </Field>
        </div>
        <Field label="Note" htmlFor="ev-note" optional>
          <Textarea id="ev-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="flex items-center gap-2">
          <Switch id="ev-sensitive" checked={sensitive} onCheckedChange={setSensitive} />
          <Label htmlFor="ev-sensitive" className="text-[13px] font-normal text-muted-foreground">
            Sensitive — keep blurred until I choose to view it
          </Label>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!valid || add.isPending}
            onClick={() =>
              add.mutate(undefined, {
                onSuccess: () => {
                  setOpen(false);
                  reset();
                },
              })
            }
          >
            {add.isPending && <LoaderCircle className="animate-spin" />}
            {add.isPending ? "Fingerprinting…" : "Add evidence"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
