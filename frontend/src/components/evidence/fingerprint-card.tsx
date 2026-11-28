import { HashText } from "@/components/common/copy";
import { DnaGlyph } from "@/components/media/dna-glyph";
import type { Fingerprint } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/** Image DNA summary: glyph + exact and perceptual hashes. */
export function FingerprintCard({ fingerprint, className, compareTo }: { fingerprint?: Fingerprint; className?: string; compareTo?: string }) {
  if (!fingerprint) return null;
  const perceptual = !!fingerprint.pHash;
  return (
    <div className={cn("flex gap-4 rounded-xl border p-4", className)}>
      {perceptual && <DnaGlyph hash={fingerprint.pHash} compareTo={compareTo} className="size-20 shrink-0" />}
      <dl className="min-w-0 flex-1 space-y-2 text-xs">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">SHA-256</dt>
          <dd>
            <HashText value={fingerprint.sha256} />
          </dd>
        </div>
        {perceptual && (
          <>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Perceptual (pHash)</dt>
              <dd>
                <HashText value={fingerprint.pHash} chars={16} />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Difference (dHash)</dt>
              <dd>
                <HashText value={fingerprint.dHash} chars={16} />
              </dd>
            </div>
          </>
        )}
        {fingerprint.keyframes && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Video keyframes</dt>
            <dd className="tabular">{fingerprint.keyframes.length} fingerprinted</dd>
          </div>
        )}
        {fingerprint.width && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Dimensions</dt>
            <dd className="tabular">
              {fingerprint.width} × {fingerprint.height}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}
