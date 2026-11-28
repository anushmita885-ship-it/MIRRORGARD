import { HeartHandshake } from "lucide-react";
import { cn } from "@/lib/utils";

/** Shown whenever a case may involve someone under 18. */
export function MinorSafeguardNotice({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-xl border border-status-info/30 bg-status-info/5 p-5", className)}>
      <div className="flex gap-3">
        <HeartHandshake className="mt-0.5 size-5 shrink-0 text-status-info" />
        <div className="space-y-2 text-sm leading-relaxed">
          <p className="font-medium">There are dedicated, faster routes for under-18s</p>
          <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
            <li>
              <span className="text-foreground">Please don&apos;t upload the images here.</span> Save links, usernames and
              screenshots of conversations instead — this case will only accept links and notes.
            </li>
            <li>
              Use <span className="text-foreground">Take It Down</span> (takeitdown.ncmec.org) to stop the images spreading on
              participating platforms.
            </li>
            <li>
              Report on <span className="text-foreground">cybercrime.gov.in</span> or call <span className="font-mono text-foreground">1930</span>.
              <span className="text-foreground"> Childline 1098</span> can support the young person directly.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
