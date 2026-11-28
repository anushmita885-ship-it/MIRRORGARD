"use client";

import { useEffect } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { getSafetySettings, quickExit } from "@/lib/safety";

/** Global double-Esc listener. Mounted once in <Providers>. */
export function QuickExitShortcut() {
  useEffect(() => {
    let last = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !getSafetySettings().doubleEscape) return;
      const t = Date.now();
      if (t - last < 600) quickExit();
      last = t;
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, []);
  return null;
}

export function QuickExitButton({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          size={compact ? "icon" : "default"}
          onClick={quickExit}
          className={cn("no-print border-foreground/15 font-medium", className)}
          aria-label="Quick exit — leave this site now"
        >
          <LogOut className="size-4" />
          {!compact && <span>Quick exit</span>}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">Leaves instantly · or press Esc twice</TooltipContent>
    </Tooltip>
  );
}
