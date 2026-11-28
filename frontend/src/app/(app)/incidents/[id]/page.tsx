"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Ellipsis, FileText, Trash2 } from "lucide-react";
import { IncidentStatusPill } from "@/components/common/status";
import { EmptyState } from "@/components/common/page";
import { AnalysisTab } from "@/components/incidents/analysis-tab";
import { ConsentTab } from "@/components/incidents/consent-tab";
import { EvidenceTab } from "@/components/incidents/evidence-tab";
import { LineageTab } from "@/components/incidents/lineage-tab";
import { OverviewTab } from "@/components/incidents/overview-tab";
import { TakedownsTab } from "@/components/incidents/takedowns-tab";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import type { IncidentStatus } from "@/lib/api/types";
import { ABUSE_TYPE_LABEL, INCIDENT_STATUS_LABEL, formatDate } from "@/lib/format";
import { useApiMutation, useIncident } from "@/lib/queries";

const TABS = [
  ["overview", "Overview"],
  ["evidence", "Evidence"],
  ["analysis", "Analysis"],
  ["lineage", "Lineage"],
  ["consent", "Consent"],
  ["takedowns", "Takedowns"],
] as const;

export default function IncidentPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = params.get("tab") ?? "overview";
  const { data: incident, isLoading, isError } = useIncident(id);

  const setStatus = useApiMutation((status: IncidentStatus) => api.incidents.update(id, { status }), {
    success: (i) => `Marked as ${INCIDENT_STATUS_LABEL[i.status].toLowerCase()}`,
  });
  const remove = useApiMutation(() => api.incidents.remove(id), { success: "Incident deleted" });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-96 max-w-full" />
        <Skeleton className="h-9 w-[30rem] max-w-full" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }
  if (isError || !incident) {
    return (
      <EmptyState
        title="Incident not found"
        description="It may have been deleted."
        action={
          <Button asChild size="sm" variant="outline">
            <Link href="/incidents">Back to incidents</Link>
          </Button>
        }
      />
    );
  }

  return (
    <>
      <Link href="/incidents" className="mb-5 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Incidents
      </Link>

      <header className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <IncidentStatusPill status={incident.status} />
            <span className="text-xs text-muted-foreground">Opened {formatDate(incident.createdAt)}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-balance">{incident.title}</h1>
          <p className="text-sm text-muted-foreground">{incident.abuseTypes.map((t) => ABUSE_TYPE_LABEL[t]).join(" · ")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button asChild variant="outline">
            <Link href={`/incidents/${id}/report`}>
              <FileText /> Evidence report
            </Link>
          </Button>
          <AlertDialog>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="More actions">
                  <Ellipsis />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel className="text-xs text-muted-foreground">Status</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={incident.status} onValueChange={(v) => setStatus.mutate(v as IncidentStatus)}>
                  {(["open", "monitoring", "resolved"] as IncidentStatus[]).map((s) => (
                    <DropdownMenuRadioItem key={s} value={s}>
                      {INCIDENT_STATUS_LABEL[s]}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <AlertDialogTrigger asChild>
                  <DropdownMenuItem variant="destructive">
                    <Trash2 /> Delete incident
                  </DropdownMenuItem>
                </AlertDialogTrigger>
              </DropdownMenuContent>
            </DropdownMenu>
            <AlertDialogContent size="sm">
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this incident?</AlertDialogTitle>
                <AlertDialogDescription>
                  All of its evidence, analysis, takedown records and timeline are permanently deleted. Export a report first if you might need it.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep it</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => remove.mutate(undefined, { onSuccess: () => router.replace("/incidents") })}>
                  Delete permanently
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </header>

      <Tabs value={tab} onValueChange={(v) => router.replace(`${pathname}?tab=${v}`, { scroll: false })}>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <TabsList variant="line" className="mb-6 w-full justify-start border-b">
            {TABS.map(([value, label]) => (
              <TabsTrigger key={value} value={value} className="flex-none px-3">
                {label}
                {value === "evidence" && <span className="ml-1 text-xs text-muted-foreground tabular">{incident.stats.evidence}</span>}
                {value === "takedowns" && incident.stats.takedowns > 0 && (
                  <span className="ml-1 text-xs text-muted-foreground tabular">{incident.stats.takedowns}</span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="overview">
          <OverviewTab incident={incident} />
        </TabsContent>
        <TabsContent value="evidence">
          <EvidenceTab incident={incident} />
        </TabsContent>
        <TabsContent value="analysis">
          <AnalysisTab incident={incident} initialItem={params.get("item") ?? undefined} />
        </TabsContent>
        <TabsContent value="lineage">
          <LineageTab incident={incident} />
        </TabsContent>
        <TabsContent value="consent">
          <ConsentTab incident={incident} />
        </TabsContent>
        <TabsContent value="takedowns">
          <TakedownsTab incident={incident} />
        </TabsContent>
      </Tabs>
    </>
  );
}
