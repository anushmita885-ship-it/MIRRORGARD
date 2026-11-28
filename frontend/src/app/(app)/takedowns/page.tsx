"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, ChevronDown, Send } from "lucide-react";
import { EmptyState, PageHeader, Stat } from "@/components/common/page";
import { NewTakedownSheet } from "@/components/takedowns/new-takedown-sheet";
import { TakedownList } from "@/components/takedowns/takedown-list";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { TakedownStatus } from "@/lib/api/types";
import { useIncidents, usePlatforms, useTakedowns } from "@/lib/queries";

const FILTERS: Record<string, TakedownStatus[] | null> = {
  all: null,
  active: ["submitted", "pending", "escalated"],
  removed: ["removed"],
  rejected: ["rejected"],
  draft: ["draft"],
};

export default function TakedownsPage() {
  const { data: takedowns, isLoading } = useTakedowns();
  const { data: incidents } = useIncidents();
  const { data: platforms } = usePlatforms();
  const [filter, setFilter] = useState("all");

  const titles = useMemo(() => Object.fromEntries((incidents ?? []).map((i) => [i.id, i.title])), [incidents]);
  const list = (takedowns ?? []).filter((t) => !FILTERS[filter] || FILTERS[filter]!.includes(t.status));
  const count = (k: string) => (takedowns ?? []).filter((t) => !FILTERS[k] || FILTERS[k]!.includes(t.status)).length;
  const due = (takedowns ?? []).filter((t) => t.followUpAt && new Date(t.followUpAt) <= new Date() && FILTERS.active!.includes(t.status)).length;

  return (
    <>
      <PageHeader
        title="Takedown assistant"
        description="Platform-specific steps, ready-to-send complaints and a record of every request — so you always know what to chase next."
        actions={<NewTakedownSheet />}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="In progress" value={count("active")} />
        <Stat label="Removed" value={count("removed")} />
        <Stat label="Rejected" value={count("rejected")} hint={count("rejected") ? "Can be escalated" : undefined} />
        <Stat label="Follow-ups due" value={due} />
      </div>

      <ToggleGroup type="single" value={filter} onValueChange={(v) => v && setFilter(v)} variant="outline" size="sm" className="mb-4 flex-wrap">
        {[
          ["all", "All"],
          ["active", "In progress"],
          ["removed", "Removed"],
          ["rejected", "Rejected"],
          ["draft", "Drafts"],
        ].map(([v, l]) => (
          <ToggleGroupItem key={v} value={v} className="px-3">
            {l} <span className="ml-1 text-muted-foreground tabular">{count(v)}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {isLoading ? (
        <Skeleton className="h-60 rounded-xl" />
      ) : list.length ? (
        <TakedownList takedowns={list} incidentTitles={titles} />
      ) : (
        <EmptyState icon={<Send />} title="No requests here" description="Start a takedown from an incident, or with the button above." />
      )}

      <section className="mt-12">
        <h2 className="text-sm font-medium">Platform guides</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground">How to report on each platform, and where to escalate.</p>
        <div className="mt-4 divide-y overflow-hidden rounded-xl border bg-card">
          {platforms?.map((p) => (
            <Collapsible key={p.id} className="group/guide">
              <CollapsibleTrigger className="flex w-full items-center justify-between px-5 py-3 text-left text-sm hover:bg-muted/40">
                <span className="flex items-center gap-2">
                  {p.name}
                  {p.stopNcii && <span className="rounded-full border px-1.5 py-px text-[10px] text-muted-foreground">StopNCII partner</span>}
                </span>
                <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]/guide:rotate-180" />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="space-y-3 border-t bg-surface px-5 py-4 text-[13px] leading-relaxed">
                  <ol className="list-decimal space-y-1.5 pl-4 text-muted-foreground">
                    {p.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">Escalation: </span>
                    {p.escalation}
                  </p>
                  {p.formUrl && (
                    <a href={p.formUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium underline-offset-4 hover:underline">
                      Help centre <ArrowUpRight className="size-3" />
                    </a>
                  )}
                </div>
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
      </section>
    </>
  );
}
