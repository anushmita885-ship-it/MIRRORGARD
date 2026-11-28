"use client";

import { useState, type ReactNode } from "react";
import { Eye, EyeOff, ImageOff } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { useBlobUrl } from "@/lib/queries";
import { setWarnedThisSession, useSafetySettings, warnedThisSession } from "@/lib/safety";
import { cn } from "@/lib/utils";

function ContentWarningDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onConfirm: () => void;
}) {
  const [dontAsk, setDontAsk] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>View this content?</AlertDialogTitle>
          <AlertDialogDescription>
            It may be upsetting to see. Take a breath — you can hide it again at any time.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex items-center gap-2">
          <Checkbox id="dont-ask" checked={dontAsk} onCheckedChange={(v) => setDontAsk(v === true)} />
          <Label htmlFor="dont-ask" className="text-sm font-normal text-muted-foreground">
            Don&apos;t ask again this session
          </Label>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Not now</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (dontAsk) setWarnedThisSession();
              onConfirm();
            }}
          >
            View
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Reveal state for sensitive content: honours "blur by default" and the
 * content-warning preference, and records reveals in the evidence audit trail.
 */
export function useReveal({ sensitive, evidenceId }: { sensitive: boolean; evidenceId?: string }) {
  const { blurByDefault, contentWarnings } = useSafetySettings();
  const [revealed, setRevealed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const hidden = sensitive && blurByDefault && !revealed;
  const reveal = () => {
    setRevealed(true);
    if (evidenceId) void api.evidence.logView(evidenceId);
  };
  const request = () => {
    if (contentWarnings && !warnedThisSession()) setConfirming(true);
    else reveal();
  };

  return {
    hidden,
    canHide: sensitive && blurByDefault && revealed,
    request,
    hide: () => setRevealed(false),
    dialog: <ContentWarningDialog open={confirming} onOpenChange={setConfirming} onConfirm={reveal} />,
  };
}

interface SensitiveMediaProps {
  blobKey?: string;
  alt: string;
  sensitive?: boolean;
  /** Evidence id — reveals are recorded in its audit trail */
  evidenceId?: string;
  className?: string;
  fit?: "cover" | "contain";
  /** Hide the reveal label on small tiles */
  compact?: boolean;
  /** Static thumbnails (inside another button/link) stay blurred and render no controls */
  interactive?: boolean;
}

/** Displays stored media; sensitive items stay blurred until the user chooses to reveal them. */
export function SensitiveMedia({ blobKey, alt, sensitive = false, evidenceId, className, fit = "cover", compact = false, interactive = true }: SensitiveMediaProps) {
  const { data: url, isLoading, isError } = useBlobUrl(blobKey);
  const { hidden, canHide, request, hide, dialog } = useReveal({ sensitive, evidenceId });

  return (
    <div className={cn("group/media relative overflow-hidden bg-muted", className)}>
      {!blobKey || isError ? (
        <div className="flex size-full items-center justify-center text-muted-foreground">
          <ImageOff className="size-5" />
        </div>
      ) : isLoading || !url ? (
        <Skeleton className="size-full rounded-none" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- local blob / data URLs
        <img
          src={url}
          alt={hidden ? `${alt} (hidden)` : alt}
          draggable={false}
          className={cn(
            "size-full transition-[filter,transform] duration-300",
            fit === "cover" ? "object-cover" : "object-contain",
            hidden && "scale-110 blur-2xl saturate-50",
          )}
        />
      )}

      {hidden && url && !interactive && (
        <span className="absolute inset-0 flex items-center justify-center bg-background/30" aria-hidden>
          <EyeOff className="size-3.5 text-foreground/70" />
        </span>
      )}

      {hidden && url && interactive && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            request();
          }}
          className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-background/30 text-foreground backdrop-blur-sm transition-colors hover:bg-background/20 focus-visible:outline-2 focus-visible:outline-ring"
          aria-label={`Reveal ${alt}`}
        >
          <span className="flex size-8 items-center justify-center rounded-full bg-background/90 shadow-sm ring-1 ring-foreground/10">
            <Eye className="size-4" />
          </span>
          {!compact && <span className="text-xs font-medium">Sensitive · tap to view</span>}
        </button>
      )}

      {canHide && interactive && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            hide();
          }}
          className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-background/90 opacity-0 shadow-sm ring-1 ring-foreground/10 transition-opacity group-hover/media:opacity-100 focus-visible:opacity-100"
          aria-label="Hide again"
        >
          <EyeOff className="size-3.5" />
        </button>
      )}
      {dialog}
    </div>
  );
}

/** Renders children only after an explicit reveal (for composites like swipe comparisons). */
export function RevealGate({
  sensitive,
  children,
  label = "Contains sensitive content",
  className,
}: {
  sensitive: boolean;
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  const { hidden, canHide, request, hide, dialog } = useReveal({ sensitive });
  if (hidden) {
    return (
      <div className={cn("flex flex-col items-center justify-center gap-3 rounded-lg bg-muted/60 p-8 text-center", className)}>
        <Eye className="size-5 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{label}</p>
        <Button size="sm" variant="outline" onClick={request}>
          View
        </Button>
        {dialog}
      </div>
    );
  }
  return (
    <div className="relative">
      {children}
      {canHide && (
        <Button size="xs" variant="outline" onClick={hide} className="absolute top-2 right-2 bg-background/90">
          <EyeOff /> Hide
        </Button>
      )}
    </div>
  );
}
