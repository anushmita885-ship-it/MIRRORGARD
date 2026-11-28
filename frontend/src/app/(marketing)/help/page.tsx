import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FirstSteps, ResourcesDirectory } from "@/components/safety/resources-directory";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Get help now" };
export const instant = true;

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="max-w-2xl">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">No account needed</p>
        <h1 className="font-display mt-3 text-4xl leading-tight text-balance sm:text-5xl">
          What happened is not your fault.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          If you are in immediate danger, call <span className="font-mono text-foreground">112</span>. Otherwise, these first
          steps help most — and you can take them at your own pace.
        </p>
      </div>

      <div className="mt-10">
        <FirstSteps />
      </div>

      <h2 className="mt-16 text-lg font-semibold tracking-tight">Free, confidential support in India</h2>
      <p className="mt-1 text-sm text-muted-foreground">Calling or contacting any of these is always your choice.</p>
      <div className="mt-6">
        <ResourcesDirectory />
      </div>

      <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-xl border bg-surface p-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium">Ready to organise your evidence?</p>
          <p className="mt-1 text-sm text-muted-foreground">Create a private workspace — you can use any name.</p>
        </div>
        <Button asChild>
          <Link href="/sign-up">
            Start privately <ArrowRight />
          </Link>
        </Button>
      </div>
    </div>
  );
}
