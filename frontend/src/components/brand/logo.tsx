import { cn } from "@/lib/utils";

/**
 * The MIRRORGARD mark: a shield split down its axis — one half solid, one half
 * its reflection. Guarding an image, and the image's mirror.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5", className)}>
      <path
        d="M12 2.75 19.5 5.6v5.9c0 4.7-3.15 8.2-7.5 9.75C7.65 19.7 4.5 16.2 4.5 11.5V5.6L12 2.75Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 2.75 4.5 5.6v5.9c0 4.7 3.15 8.2 7.5 9.75V2.75Z" fill="currentColor" />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-foreground", className)}>
      <LogoMark />
      {!compact && <span className="text-[13px] font-semibold tracking-[0.22em]">MIRRORGARD</span>}
    </span>
  );
}
