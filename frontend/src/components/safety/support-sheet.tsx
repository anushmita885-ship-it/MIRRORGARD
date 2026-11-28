"use client";

import Link from "next/link";
import { ArrowUpRight, LifeBuoy, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SUPPORT_RESOURCES } from "@/lib/api/reference";
import type { SupportResource } from "@/lib/api/types";
import { cn } from "@/lib/utils";

// Served from the bundle, not the API, so help is available even offline.
const pick = (ids: string[]) => ids.map((id) => SUPPORT_RESOURCES.find((r) => r.id === id)!).filter(Boolean);

const GROUPS: { title: string; items: SupportResource[] }[] = [
  { title: "If you're in danger", items: pick(["emergency"]) },
  { title: "Report image abuse", items: pick(["cyber-helpline", "cyber-portal"]) },
  { title: "Support for women", items: pick(["women-helpline", "ncw"]) },
  { title: "Talk to someone", items: pick(["tele-manas", "icall"]) },
];

export function ResourceRow({ r, className }: { r: SupportResource; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        <p className="text-sm font-medium">{r.name}</p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">{r.description}</p>
        {r.hours && <p className="mt-1 text-xs text-muted-foreground">{r.hours}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {r.phone && (
          <a
            href={`tel:${r.phone}`}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1 font-mono text-sm font-medium text-primary-foreground tabular hover:bg-primary/85"
          >
            <Phone className="size-3.5" />
            {r.phone}
          </a>
        )}
        {r.url && (
          <a
            href={r.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {r.url.replace(/^https?:\/\//, "")}
            <ArrowUpRight className="size-3" />
          </a>
        )}
      </div>
    </div>
  );
}

export function SupportSheet({ trigger }: { trigger?: React.ReactNode }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        {trigger ?? (
          <Button variant="ghost" className="no-print">
            <LifeBuoy className="size-4" />
            <span className="hidden sm:inline">Get support</span>
          </Button>
        )}
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b pb-4">
          <SheetTitle className="font-display text-2xl">You&apos;re not alone</SheetTitle>
          <SheetDescription>
            What happened is not your fault. These services are free and confidential.
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-6 px-4 pb-6">
          {GROUPS.map((g, i) => (
            <section key={g.title} className="space-y-3">
              <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{g.title}</h3>
              {g.items.map((r) => (
                <ResourceRow key={r.id} r={r} />
              ))}
              {i < GROUPS.length - 1 && <Separator className="mt-5" />}
            </section>
          ))}
          <Button asChild variant="outline" className="w-full">
            <Link href="/resources">All resources and guidance</Link>
          </Button>
          <p className="text-xs leading-relaxed text-muted-foreground">
            MIRRORGARD never contacts anyone on your behalf. Calling or messaging these services is always your choice.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
