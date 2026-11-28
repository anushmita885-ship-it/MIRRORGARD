"use client";

import Link from "next/link";
import { ScrollText } from "lucide-react";
import { ConsentEntryList, RecordConsentDialog } from "@/components/consent/consent-entries";
import { EmptyState } from "@/components/common/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Incident } from "@/lib/api/types";
import { useConsent, useIncidents, useMedia } from "@/lib/queries";

export function ConsentTab({ incident }: { incident: Incident }) {
  const { data: media } = useMedia();
  const { data: entries, isLoading } = useConsent();
  const { data: incidents } = useIncidents();
  const linked = media?.filter((m) => incident.linkedMediaIds.includes(m.id)) ?? [];
  const relevant = (entries ?? []).filter((e) => e.incidentId === incident.id || incident.linkedMediaIds.includes(e.mediaId));
  const titles = Object.fromEntries((incidents ?? []).map((i) => [i.id, i.title]));

  if (!linked.length) {
    return (
      <EmptyState
        icon={<ScrollText />}
        title="No registered media linked to this incident"
        description="The consent ledger records where your original was shared and what you allowed. Register the original, then link it here."
        action={
          <Button asChild size="sm" variant="outline">
            <Link href="/media">Go to protected media</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
          Your own timestamped record of how {linked.length === 1 ? "this image was" : "these images were"} meant to be used — and when misuse was reported. It
          documents your declarations; it isn&apos;t independent legal proof of consent or ownership.
        </p>
        <RecordConsentDialog media={linked} incidentId={incident.id} />
      </div>
      {isLoading ? <Skeleton className="h-40 rounded-xl" /> : <ConsentEntryList entries={relevant} media={media} incidentTitles={titles} />}
    </div>
  );
}
