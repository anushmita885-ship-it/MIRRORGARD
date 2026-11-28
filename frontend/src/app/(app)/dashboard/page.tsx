"use client";

import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  FolderPlus,
  Images,
  MessageCircleHeart,
  Radar,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";
import { EmptyState, PageHeader, Section, Stat } from "@/components/common/page";
import { IncidentRow } from "@/components/incidents/incident-card";
import { Timeline } from "@/components/incidents/timeline";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PLATFORM_GUIDES } from "@/lib/api/reference";
import { formatRelative } from "@/lib/format";
import { useDashboard, useIncidents } from "@/lib/queries";
import { useSession } from "@/lib/session";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

const platformName = (id: string) => PLATFORM_GUIDES.find((p) => p.id === id)?.name ?? id;

export default function DashboardPage() {
  const session = useSession();
  const { data: summary, isLoading } = useDashboard();
  const { data: incidents } = useIncidents();
  const active = incidents?.filter((i) => i.status !== "resolved") ?? [];
  const titles = Object.fromEntries((incidents ?? []).map((i) => [i.id, i.title]));
  const firstName = session?.user.name.split(" ")[0];

  const attention = [
    ...(summary?.followUpsDue ?? []).map((t) => ({
      key: t.id,
      text: `${platformName(t.platformId)} takedown — follow-up ${t.followUpAt && new Date(t.followUpAt) < new Date() ? "overdue" : "due " + formatRelative(t.followUpAt)}`,
      href: `/incidents/${t.incidentId}?tab=takedowns`,
    })),
    ...(summary?.needsReview
      ? [{ key: "review", text: `${summary.needsReview} possible match${summary.needsReview === 1 ? "" : "es"} waiting for your review`, href: "/discovery" }]
      : []),
  ];

  return (
    <>
      <PageHeader
        eyebrow={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
        title={`${greeting()}${firstName ? `, ${firstName}` : ""}`}
        description="Here's where things stand. Take it one step at a time."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/lab">
                <ScanSearch /> Check an image
              </Link>
            </Button>
            <Button asChild>
              <Link href="/incidents/new">
                <FolderPlus /> New incident
              </Link>
            </Button>
          </>
        }
      />

      {attention.length > 0 && (
        <div className="mb-6 rounded-xl border bg-surface">
          <div className="flex items-center gap-2 border-b px-5 py-2.5 text-xs font-medium text-muted-foreground">
            <BellRing className="size-3.5" /> Needs your attention
          </div>
          <ul className="divide-y">
            {attention.map((a) => (
              <li key={a.key}>
                <Link href={a.href} className="group flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-muted/40">
                  <span className="flex items-center gap-2.5">
                    <span className="size-1.5 rounded-full bg-status-pending" />
                    {a.text}
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {isLoading || !summary ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-xl" />)
        ) : (
          <>
            <Stat label="Open incidents" value={summary.openIncidents} />
            <Stat label="Takedowns in progress" value={summary.pendingTakedowns} />
            <Stat label="Content removed" value={summary.removedTakedowns} />
            <Stat label="Protected media" value={summary.protectedMedia} />
          </>
        )}
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Section
          title="Active incidents"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/incidents">View all</Link>
            </Button>
          }
          className="[&>div:last-child]:p-0"
        >
          {!incidents ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : active.length ? (
            <div className="divide-y">
              {active.map((i) => (
                <IncidentRow key={i.id} incident={i} />
              ))}
            </div>
          ) : (
            <div className="p-5">
              <EmptyState
                icon={<FolderPlus />}
                title="No open incidents"
                description="When something happens, start an incident to keep evidence, reports and follow-ups together."
                action={
                  <Button asChild size="sm">
                    <Link href="/incidents/new">New incident</Link>
                  </Button>
                }
              />
            </div>
          )}
        </Section>

        <Section title="Recent activity">
          {!summary ? (
            <div className="space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : summary.recentActivity.length ? (
            <Timeline events={summary.recentActivity} compact linkIncidents incidentTitles={titles} />
          ) : (
            <p className="text-sm text-muted-foreground">Nothing yet.</p>
          )}
        </Section>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/media", icon: Images, title: "Register media", body: "Fingerprint photos before anything happens." },
          { href: "/discovery", icon: Radar, title: "Run an exposure scan", body: "Look for copies of your registered media." },
          { href: "/protect", icon: ShieldCheck, title: "Prevent re-uploads", body: "Use StopNCII with participating platforms." },
          { href: "/assistant", icon: MessageCircleHeart, title: "Talk it through", body: "Step-by-step guidance from the assistant." },
        ].map((q) => (
          <Link key={q.href} href={q.href} className="group rounded-xl border bg-card p-4 transition-colors hover:bg-muted/40">
            <q.icon className="size-4 text-muted-foreground transition-colors group-hover:text-foreground" />
            <p className="mt-3 text-sm font-medium">{q.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{q.body}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
