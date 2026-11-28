"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function useCopy() {
  const [copied, setCopied] = useState(false);
  async function copy(text: string, message = "Copied") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(message);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Couldn't copy — select the text and copy it manually.");
    }
  }
  return { copied, copy };
}

export function CopyButton({ value, label = "Copy", className, message }: { value: string; label?: string; className?: string; message?: string }) {
  const { copied, copy } = useCopy();
  return (
    <Button type="button" variant="outline" size="sm" className={className} onClick={() => copy(value, message)}>
      {copied ? <Check /> : <Copy />}
      {label}
    </Button>
  );
}

/** Monospace hash, truncated in the middle, with click-to-copy. */
export function HashText({ value, className, chars = 10 }: { value?: string; className?: string; chars?: number }) {
  const { copied, copy } = useCopy();
  if (!value) return <span className="text-muted-foreground">—</span>;
  const short = value.length > chars * 2 + 1 ? `${value.slice(0, chars)}…${value.slice(-chars / 2)}` : value;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => copy(value, "Hash copied")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded font-mono text-xs text-foreground/80 tabular transition-colors hover:text-foreground",
            className,
          )}
        >
          {short}
          {copied ? <Check className="size-3" /> : <Copy className="size-3 opacity-40" />}
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-none font-mono text-[11px]">{value}</TooltipContent>
    </Tooltip>
  );
}
