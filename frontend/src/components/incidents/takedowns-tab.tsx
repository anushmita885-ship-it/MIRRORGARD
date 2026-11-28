"use client";

import { Plus, Send } from "lucide-react";
import { EmptyState } from "@/components/common/page";
import { NewTakedownSheet } from "@/components/takedowns/new-takedown-sheet";
import { TakedownList } from "@/components/takedowns/takedown-list";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Incident } from "@/lib/api/types";
import { useTakedowns } from "@/lib/queries";

export function TakedownsTab({ incident }: { incident: Incident }) {
  const { data, isLoading } = useTakedowns({ incidentId: incident.id });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
          One request per place the content appears. Record reference numbers so you can follow up and escalate.
        </p>
        <NewTakedownSheet incidentId={incident.id} />
      </div>
      {isLoading ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : data?.length ? (
        <TakedownList takedowns={data} />
      ) : (
        <EmptyState
          icon={<Send />}
          title="No takedown requests yet"
          description="Pick the platform and we'll show you exactly how to report it, with a complaint ready to copy."
          action={
            <NewTakedownSheet
              incidentId={incident.id}
              trigger={
                <Button size="sm">
                  <Plus /> New takedown
                </Button>
              }
            />
          }
        />
      )}
    </div>
  );
}
