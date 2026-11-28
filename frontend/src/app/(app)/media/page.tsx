"use client";

import Link from "next/link";
import { Film, Fingerprint, Images, Plus } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/common/page";
import { DnaGlyph } from "@/components/media/dna-glyph";
import { RegisterMediaDialog } from "@/components/media/register-media-dialog";
import { SensitiveMedia } from "@/components/media/sensitive-media";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProtectedMedia } from "@/lib/api/types";
import { AUDIENCE_LABEL, formatDate } from "@/lib/format";
import { useMedia } from "@/lib/queries";

function MediaCard({ m }: { m: ProtectedMedia }) {
  return (
    <Link href={`/media/${m.id}`} className="group overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-[0_2px_12px_-4px_rgba(0,0,0,0.12)]">
      <div className="relative aspect-[4/3]">
        {m.storedCopy && m.blobKey ? (
          <SensitiveMedia blobKey={m.blobKey} alt={m.title} className="size-full" />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 bg-muted/50">
            <DnaGlyph hash={m.fingerprint.pHash} className="size-16" />
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Fingerprint className="size-3" /> Fingerprint only
            </span>
          </div>
        )}
        {m.kind === "video" && (
          <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded bg-background/90 px-1.5 py-0.5 text-[10px] font-medium">
            <Film className="size-3" /> Video
          </span>
        )}
        {m.discovery.openMatches > 0 && (
          <span className="absolute top-2 right-2 rounded-full bg-foreground px-2 py-0.5 text-[10px] font-medium text-background">
            {m.discovery.openMatches} to review
          </span>
        )}
      </div>
      <div className="space-y-1 border-t p-3">
        <p className="truncate text-[13px] font-medium">{m.title}</p>
        <p className="truncate text-xs text-muted-foreground">
          {m.consent.sharedWhere} · {AUDIENCE_LABEL[m.consent.audience]}
        </p>
        <div className="flex items-center justify-between pt-1 text-[11px] text-muted-foreground">
          <span>Registered {formatDate(m.addedAt)}</span>
          {m.protection.stopNcii === "submitted" && <span className="font-medium text-foreground">StopNCII ✓</span>}
        </div>
      </div>
    </Link>
  );
}

export default function MediaPage() {
  const { data, isLoading } = useMedia();
  return (
    <>
      <PageHeader
        title="Protected media"
        description="Register your originals before anything happens. Their fingerprints let MIRRORGARD recognise edited, cropped and re-uploaded versions — and anchor your consent record."
        actions={<RegisterMediaDialog />}
      />
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/5] rounded-xl" />
          ))}
        </div>
      ) : data?.length ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {data.map((m) => (
            <MediaCard key={m.id} m={m} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Images />}
          title="Nothing registered yet"
          description="Start with photos you've shared publicly or with a limited audience. For intimate images, choose ‘fingerprints only’ so the file is never stored."
          action={
            <RegisterMediaDialog
              trigger={
                <Button size="sm">
                  <Plus /> Register media
                </Button>
              }
            />
          }
        />
      )}
    </>
  );
}
