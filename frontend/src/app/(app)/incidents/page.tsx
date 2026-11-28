"use client";

import { useState } from "react";
import Link from "next/link";
import { FolderOpen, FolderPlus } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/common/page";
import { IncidentRow } from "@/components/incidents/incident-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { IncidentStatus } from "@/lib/api/types";
import { useIncidents } from "@/lib/queries";

type Filter = "all" | IncidentStatus;

export default function IncidentsPage() {
  const { data, isLoading } = useIncidents();
  const [filter, setFilter] = useState<Filter>("all");
  const list = (data ?? []).filter((i) => filter === "all" || i.status === filter);
  const count = (s: Filter) => (data ?? []).filter((i) => s === "all" || i.status === s).length;

  return (
    <>
      <PageHeader
        title="Incidents"
        description="Each incident keeps its evidence, analysis, takedowns and timeline together, so nothing gets lost."
        actions={
          <Button asChild>
            <Link href="/incidents/new">
              <FolderPlus /> New incident
            </Link>
          </Button>
        }
      />

      <ToggleGroup
        type="single"
        value={filter}
        onValueChange={(v) => v && setFilter(v as Filter)}
        variant="outline"
        size="sm"
        className="mb-4"
      >
        {(["all", "open", "monitoring", "resolved"] as Filter[]).map((f) => (
          <ToggleGroupItem key={f} value={f} className="px-3 capitalize">
            {f} <span className="ml-1 text-muted-foreground tabular">{count(f)}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : list.length ? (
        <div className="divide-y overflow-hidden rounded-xl border bg-card">
          {list.map((i) => (
            <IncidentRow key={i.id} incident={i} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FolderOpen />}
          title={filter === "all" ? "No incidents yet" : `No ${filter} incidents`}
          description="Start an incident when you find something. You can add evidence now or later."
          action={
            <Button asChild size="sm">
              <Link href="/incidents/new">New incident</Link>
            </Button>
          }
        />
      )}
    </>
  );
}
