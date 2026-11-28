"use client";

import { useState } from "react";
import { DnaGlyph } from "@/components/media/dna-glyph";
import { RevealGate, SensitiveMedia } from "@/components/media/sensitive-media";
import { RelationshipPill, SimilarityBar } from "@/components/common/status";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ComparisonResult, Fingerprint } from "@/lib/api/types";
import { RELATIONSHIP_HINT } from "@/lib/format";
import { useBlobUrl } from "@/lib/queries";

export interface CompareSide {
  /** Either a stored blob key… */
  blobKey?: string;
  /** …or a direct URL (e.g. an object URL for a file that hasn't been saved) */
  url?: string;
  label: string;
  fingerprint?: Fingerprint;
  sensitive: boolean;
}

function SideImage({ side, className }: { side: CompareSide; className?: string }) {
  if (side.url) {
    return (
      <RevealGate sensitive={side.sensitive} className={className}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={side.url} alt={side.label} className={`${className} object-contain`} />
      </RevealGate>
    );
  }
  return <SensitiveMedia blobKey={side.blobKey} alt={side.label} sensitive={side.sensitive} className={className} fit="contain" />;
}

function useSideUrl(side: CompareSide) {
  const { data } = useBlobUrl(side.url ? undefined : side.blobKey);
  return side.url ?? data;
}

function Swipe({ a, b }: { a: CompareSide; b: CompareSide }) {
  const [pos, setPos] = useState(50);
  const urlA = useSideUrl(a);
  const urlB = useSideUrl(b);
  return (
    <RevealGate sensitive={a.sensitive || b.sensitive} className="aspect-[4/3]">
      <div className="space-y-3">
        <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {urlB && <img src={urlB} alt={b.label} className="absolute inset-0 size-full object-contain" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {urlA && <img src={urlA} alt={a.label} className="absolute inset-0 size-full object-contain" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />}
          <div className="pointer-events-none absolute inset-y-0 w-px bg-background shadow-[0_0_0_1px_rgba(0,0,0,0.2)]" style={{ left: `${pos}%` }} />
          <span className="absolute top-2 left-2 rounded bg-background/90 px-1.5 py-0.5 text-[10px] font-medium">{a.label}</span>
          <span className="absolute top-2 right-2 rounded bg-background/90 px-1.5 py-0.5 text-[10px] font-medium">{b.label}</span>
        </div>
        <Slider value={[pos]} onValueChange={([v]) => setPos(v)} min={0} max={100} step={1} aria-label="Swipe between images" />
      </div>
    </RevealGate>
  );
}

export function CompareView({ a, b, comparison }: { a: CompareSide; b: CompareSide; comparison?: ComparisonResult }) {
  const [mode, setMode] = useState<"side" | "swipe" | "diff">("side");

  return (
    <div className="space-y-4">
      <ToggleGroup type="single" value={mode} onValueChange={(v) => v && setMode(v as typeof mode)} variant="outline" size="sm">
        <ToggleGroupItem value="side" className="px-3">Side by side</ToggleGroupItem>
        <ToggleGroupItem value="swipe" className="px-3">Swipe</ToggleGroupItem>
        <ToggleGroupItem value="diff" className="px-3" disabled={!comparison?.diffBlobKey}>
          Differences
        </ToggleGroupItem>
      </ToggleGroup>

      {mode === "side" && (
        <div className="grid grid-cols-2 gap-3">
          {[a, b].map((s, i) => (
            <figure key={i} className="space-y-1.5">
              <SideImage side={s} className="aspect-[4/5] w-full rounded-lg" />
              <figcaption className="truncate text-xs text-muted-foreground">{s.label}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {mode === "swipe" && <Swipe a={a} b={b} />}
      {mode === "diff" && comparison?.diffBlobKey && (
        <div className="space-y-2">
          <div className="relative overflow-hidden rounded-lg bg-black">
            <SensitiveMedia blobKey={comparison.diffBlobKey} alt="Difference map" sensitive={a.sensitive || b.sensitive} className="aspect-[4/5] w-full bg-black" fit="contain" />
            {comparison.changedRegion && comparison.alignable && (
              <div
                className="pointer-events-none absolute border-2 border-dashed border-white/80"
                style={{
                  left: `${comparison.changedRegion.x * 100}%`,
                  top: `${comparison.changedRegion.y * 100}%`,
                  width: `${comparison.changedRegion.w * 100}%`,
                  height: `${comparison.changedRegion.h * 100}%`,
                }}
              />
            )}
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Red shows where the two images differ most{comparison.alignable ? "; the dashed box marks the main changed region" : ""}.
            {!comparison.alignable && " The images have different proportions (likely cropped), so changes may be exaggerated."}
          </p>
        </div>
      )}

      {comparison && (
        <div className="@container grid gap-4 rounded-xl border p-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <RelationshipPill relationship={comparison.relationship} />
              <span className="text-xs text-muted-foreground">{RELATIONSHIP_HINT[comparison.relationship]}</span>
            </div>
            <div>
              <p className="mb-1 text-xs text-muted-foreground">Visual similarity</p>
              <SimilarityBar value={comparison.similarity} />
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs @md:grid-cols-4">
              <div>
                <dt className="text-muted-foreground">Exact file match</dt>
                <dd className="font-medium">{comparison.exactMatch ? "Yes" : "No"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">pHash distance</dt>
                <dd className="font-medium tabular">{comparison.pHashDistance}/64</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">dHash distance</dt>
                <dd className="font-medium tabular">{comparison.dHashDistance}/64</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Area changed</dt>
                <dd className="font-medium tabular">{comparison.alignable ? `${Math.round(comparison.changedArea * 100)}%` : "—"}</dd>
              </div>
            </dl>
          </div>
          {a.fingerprint?.pHash && b.fingerprint?.pHash && (
            <div className="flex items-center gap-3 border-t pt-3">
              <figure className="space-y-1 text-center">
                <DnaGlyph hash={a.fingerprint.pHash} className="size-16" />
                <figcaption className="text-[10px] text-muted-foreground">Reference</figcaption>
              </figure>
              <figure className="space-y-1 text-center">
                <DnaGlyph hash={b.fingerprint.pHash} compareTo={a.fingerprint.pHash} className="size-16" />
                <figcaption className="text-[10px] text-muted-foreground">Differing bits</figcaption>
              </figure>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
