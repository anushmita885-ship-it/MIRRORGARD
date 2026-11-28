"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Send } from "lucide-react";
import { KeyValue, Section } from "@/components/common/page";
import { MinorSafeguardNotice } from "@/components/safety/minor-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import type { Incident } from "@/lib/api/types";
import { ABUSE_TYPE_LABEL, formatDate } from "@/lib/format";
import { useApiMutation, useMedia, useTimeline } from "@/lib/queries";
import { Timeline } from "./timeline";

export function OverviewTab({ incident }: { incident: Incident }) {
  const { data: timeline } = useTimeline(incident.id);
  const { data: media } = useMedia();
  const [editing, setEditing] = useState(false);
  const [account, setAccount] = useState(incident.account);
  const [note, setNote] = useState("");

  const saveAccount = useApiMutation(() => api.incidents.update(incident.id, { account }), { success: "Your account was saved" });
  const addNote = useApiMutation(() => api.incidents.addNote(incident.id, note.trim()), { success: "Note added" });

  const linked = media?.filter((m) => incident.linkedMediaIds.includes(m.id)) ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
      <div className="space-y-6">
        {incident.involvesMinor !== "no" && <MinorSafeguardNotice />}

        <Section
          title="Your account of what happened"
          description="Kept with the evidence. Included in reports only if you choose."
          actions={
            !editing && (
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                <Pencil /> Edit
              </Button>
            )
          }
        >
          {editing ? (
            <div className="space-y-3">
              <Textarea rows={8} value={account} onChange={(e) => setAccount(e.target.value)} autoFocus />
              <div className="flex justify-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setAccount(incident.account);
                    setEditing(false);
                  }}
                >
                  Cancel
                </Button>
                <Button size="sm" onClick={() => saveAccount.mutate(undefined, { onSuccess: () => setEditing(false) })} disabled={saveAccount.isPending}>
                  Save
                </Button>
              </div>
            </div>
          ) : incident.account ? (
            <p className="text-sm leading-relaxed whitespace-pre-line">{incident.account}</p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Not written yet. Describing what happened, in your own words, helps platforms and police understand your case.
            </p>
          )}
        </Section>

        <Section title="Timeline">
          <form
            className="mb-6 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (note.trim()) addNote.mutate(undefined, { onSuccess: () => setNote("") });
            }}
          >
            <Input placeholder="Add a note — e.g. called the 1930 helpline" value={note} onChange={(e) => setNote(e.target.value)} aria-label="New note" />
            <Button type="submit" variant="outline" disabled={!note.trim() || addNote.isPending} aria-label="Add note">
              <Send />
            </Button>
          </form>
          {timeline ? (
            <Timeline events={timeline} />
          ) : (
            <div className="space-y-4">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          )}
        </Section>
      </div>

      <div className="space-y-6">
        <Section title="Details">
          <KeyValue
            items={[
              { label: "Type", value: incident.abuseTypes.map((t) => ABUSE_TYPE_LABEL[t]).join(", ") },
              { label: "Found out", value: formatDate(incident.discoveredAt) },
              { label: "Platforms", value: incident.platforms.join(", ") || "—" },
              { label: "Opened", value: formatDate(incident.createdAt) },
              { label: "Under 18 involved", value: { no: "No", yes: "Yes", unsure: "Not sure" }[incident.involvesMinor] },
            ]}
          />
        </Section>

        <Section title="Linked media">
          {linked.length ? (
            <ul className="space-y-2">
              {linked.map((m) => (
                <li key={m.id}>
                  <Link href={`/media/${m.id}`} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm hover:bg-muted/40">
                    <span className="truncate">{m.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{m.consent.sharedWhere}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              No registered media linked. <Link href="/media" className="text-foreground underline-offset-4 hover:underline">Register an original</Link> to compare and track it.
            </p>
          )}
        </Section>

        <Section title="Progress">
          <KeyValue
            items={[
              { label: "Evidence items", value: incident.stats.evidence },
              { label: "Takedown requests", value: incident.stats.takedowns },
              { label: "Awaiting response", value: incident.stats.pendingTakedowns },
              { label: "Removed", value: incident.stats.removedTakedowns },
            ]}
          />
        </Section>
      </div>
    </div>
  );
}
