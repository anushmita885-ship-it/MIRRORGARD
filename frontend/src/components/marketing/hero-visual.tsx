import { Check, Eye } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";

/** Abstract thumbnail — never a real photo on the marketing page. */
function Thumb({ tone, blurred }: { tone: string; blurred?: boolean }) {
  return (
    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-md bg-muted">
      <div className={`absolute inset-0 ${tone}`} />
      <div className="absolute bottom-0 left-1/2 h-[42%] w-[78%] -translate-x-1/2 rounded-t-full bg-foreground/15" />
      <div className="absolute top-[22%] left-1/2 size-[38%] -translate-x-1/2 rounded-full bg-foreground/20" />
      {blurred && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/40 backdrop-blur-md">
          <span className="flex size-6 items-center justify-center rounded-full bg-background shadow-sm ring-1 ring-foreground/10">
            <Eye className="size-3" />
          </span>
        </div>
      )}
    </div>
  );
}

function Node({
  label,
  meta,
  tone,
  blurred,
  className,
}: {
  label: string;
  meta: string;
  tone: string;
  blurred?: boolean;
  className?: string;
}) {
  return (
    <div className={`w-32 rounded-lg border bg-card p-2 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:w-36 ${className ?? ""}`}>
      <Thumb tone={tone} blurred={blurred} />
      <p className="mt-2 truncate text-[11px] font-medium">{label}</p>
      <p className="truncate text-[10px] text-muted-foreground">{meta}</p>
    </div>
  );
}

export function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-xl" aria-hidden>
      <div className="bg-dots absolute -inset-6 rounded-3xl opacity-60 [mask-image:radial-gradient(closest-side,black,transparent)]" />
      <div className="relative rounded-2xl border bg-background/90 p-4 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.25)] backdrop-blur sm:p-6">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium">
            <LogoMark className="size-4" />
            Image lineage
          </div>
          <span className="rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground">Possible relationships</span>
        </div>

        <div className="relative flex items-center justify-between gap-3">
          <Node label="Your original" meta="Registered · Instagram" tone="bg-gradient-to-br from-stone-200 to-stone-300 dark:from-stone-700 dark:to-stone-800" />
          <div className="relative flex flex-1 flex-col items-center">
            <div className="h-px w-full bg-foreground/25" />
            <span className="absolute -top-3 rounded-full border bg-background px-2 py-0.5 text-[10px] whitespace-nowrap">65% · edited</span>
          </div>
          <Node label="Edited variant" meta="Telegram channel" tone="bg-gradient-to-br from-rose-200 to-stone-300 dark:from-rose-900 dark:to-stone-800" blurred />
        </div>

        <div className="mt-3 flex justify-end pr-14 sm:pr-16">
          <div className="h-6 w-px bg-foreground/25" />
        </div>
        <div className="flex items-start justify-between gap-3">
          <div className="w-32 space-y-2 sm:w-36">
            <div className="flex items-center gap-2 rounded-lg border bg-card px-2.5 py-1.5 text-[11px]">
              <span className="size-1.5 rounded-full bg-status-success" />
              Instagram · Removed
            </div>
            <div className="flex items-center gap-2 rounded-lg border bg-card px-2.5 py-1.5 text-[11px]">
              <span className="size-1.5 rounded-full bg-status-pending" />
              Telegram · Pending
            </div>
            <div className="flex items-center gap-2 rounded-lg border bg-card px-2.5 py-1.5 font-mono text-[10px] text-muted-foreground">
              <Check className="size-3 text-foreground" />
              sha256 e3b0c4…b855
            </div>
          </div>
          <Node label="Re-upload" meta="96% match · flagged" tone="bg-gradient-to-br from-rose-200 to-stone-300 dark:from-rose-900 dark:to-stone-800" blurred />
        </div>
      </div>
    </div>
  );
}
