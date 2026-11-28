"use client";

import { useState } from "react";
import Link from "next/link";
import { ScrollText } from "lucide-react";
import { ConsentEntryList, RecordConsentDialog, VerifyLedgerButton } from "@/components/consent/consent-entries";
import { EmptyState, PageHeader } from "@/components/common/page";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useConsent, useIncidents, useMedia } from "@/lib/queries";

export default function LedgerPage() {
  const { data: media } = useMedia();
  const { data: incidents } = useIncidents();
  const [mediaId, setMediaId] = useState("all");
  const { data: entries, isLoading } = useConsent(mediaId === "all" ? undefined : { mediaId });
  const titles = Object.fromEntries((incidents ?? []).map((i) => [i.id, i.title]));

  return (
    <>
      <PageHeader
        title="Consent ledger"
        description="Your timestamped record of where each image was shared, what you allowed, and when misuse was reported."
        actions={
          <>
            <VerifyLedgerButton />
            {!!media?.length && <RecordConsentDialog media={media} />}
          </>
        }
      />

      <div className="mb-6 grid gap-4 rounded-xl border bg-surface p-5 text-[13px] leading-relaxed sm:grid-cols-3">
        <div>
          <p className="font-medium">Append-only</p>
          <p className="mt-1 text-muted-foreground">New entries are added; old ones are never silently edited.</p>
        </div>
        <div>
          <p className="font-medium">Hash-chained</p>
          <p className="mt-1 text-muted-foreground">Each entry includes the SHA-256 of the one before it, so any change breaks the chain.</p>
        </div>
        <div>
          <p className="font-medium">Your declaration</p>
          <p className="mt-1 text-muted-foreground">A record of what you stated — not, by itself, legal proof of consent or ownership.</p>
        </div>
      </div>

      {!!media?.length && (
        <Select value={mediaId} onValueChange={setMediaId}>
          <SelectTrigger className="mb-4 w-60">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All media</SelectItem>
            {media.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {isLoading ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : entries?.length ? (
        <ConsentEntryList entries={entries} media={media} incidentTitles={titles} />
      ) : (
        <EmptyState
          icon={<ScrollText />}
          title="No entries yet"
          description="Registering media creates its first ledger entry automatically."
          action={
            <Button asChild size="sm" variant="outline">
              <Link href="/media">Register media</Link>
            </Button>
          }
        />
      )}
    </>
  );
}
