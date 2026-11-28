"use client";

import { useRef, useState } from "react";
import { FileImage, Film, FileText, Lock, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { formatBytes } from "@/lib/imaging/media";
import { getSafetySettings, updateSafetySettings } from "@/lib/safety";
import { cn } from "@/lib/utils";

/**
 * Asks for informed consent once per device before any evidence is processed.
 * Returns a guard that runs the callback after consent is given.
 */
export function useProcessingConsent() {
  const [pending, setPending] = useState<null | (() => void)>(null);
  const guard = (fn: () => void) => {
    if (getSafetySettings().processingConsentAt) fn();
    else setPending(() => fn);
  };
  const dialog = (
    <ProcessingConsentDialog
      open={pending !== null}
      onCancel={() => setPending(null)}
      onAgree={() => {
        updateSafetySettings({ processingConsentAt: new Date().toISOString() });
        pending?.();
        setPending(null);
      }}
    />
  );
  return { guard, dialog };
}

function ProcessingConsentDialog({ open, onAgree, onCancel }: { open: boolean; onAgree: () => void; onCancel: () => void }) {
  const [checked, setChecked] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-2 flex size-9 items-center justify-center rounded-full bg-muted">
            <Lock className="size-4" />
          </div>
          <DialogTitle>Before you add files</DialogTitle>
          <DialogDescription>Here&apos;s exactly what happens to what you upload.</DialogDescription>
        </DialogHeader>
        <ul className="space-y-2.5 text-sm leading-relaxed">
          {[
            "We create fingerprints (hashes) and read file details so you can verify, compare and track images.",
            "Files are stored encrypted and are never made public.",
            "Nothing is shared with platforms, police or anyone else unless you choose to export or send it.",
            "You can delete any file, or everything, at any time.",
          ].map((t) => (
            <li key={t} className="flex gap-2.5">
              <span className="mt-2 size-1 shrink-0 rounded-full bg-foreground" />
              <span className="text-muted-foreground">{t}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-start gap-2.5 rounded-lg bg-muted/60 p-3">
          <Checkbox id="consent" checked={checked} onCheckedChange={(v) => setChecked(v === true)} className="mt-0.5" />
          <Label htmlFor="consent" className="text-sm leading-snug font-normal">
            I understand and agree to MIRRORGARD processing these files for my case.
          </Label>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button disabled={!checked} onClick={onAgree}>
            Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function FileTypeIcon({ type, className }: { type: string; className?: string }) {
  if (type.startsWith("image/")) return <FileImage className={className} />;
  if (type.startsWith("video/")) return <Film className={className} />;
  return <FileText className={className} />;
}

interface FileDropzoneProps {
  onFiles: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  title?: string;
  hint?: string;
  className?: string;
  compact?: boolean;
}

export function FileDropzone({
  onFiles,
  accept = "image/*,video/*",
  multiple = false,
  disabled,
  title = "Drop files here, or browse",
  hint = "Images or videos · processed privately",
  className,
  compact,
}: FileDropzoneProps) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const { guard, dialog } = useProcessingConsent();

  function accepted(list: FileList | null) {
    if (!list?.length) return;
    const files = Array.from(list);
    guard(() => onFiles(multiple ? files : files.slice(0, 1)));
  }

  return (
    <>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        onClick={() => !disabled && input.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            input.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!disabled) accepted(e.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed text-center transition-colors outline-none",
          "hover:border-foreground/30 hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30",
          compact ? "gap-1.5 px-4 py-6" : "gap-2 px-6 py-10",
          over && "border-foreground/40 bg-muted/60",
          disabled && "pointer-events-none opacity-50",
          className,
        )}
      >
        <div className="flex size-9 items-center justify-center rounded-full bg-muted">
          <Upload className="size-4" />
        </div>
        <p className="text-sm font-medium">{title}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        <input
          ref={input}
          type="file"
          className="hidden"
          accept={accept}
          multiple={multiple}
          onChange={(e) => {
            accepted(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {dialog}
    </>
  );
}

export function SelectedFile({ file, onRemove, className }: { file: File; onRemove?: () => void; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-lg border bg-card px-3 py-2", className)}>
      <FileTypeIcon type={file.type} className="size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">{file.name}</p>
        <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
      </div>
      {onRemove && (
        <Button type="button" variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`Remove ${file.name}`}>
          <X />
        </Button>
      )}
    </div>
  );
}
