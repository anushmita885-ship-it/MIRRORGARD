import { hexToBits } from "@/lib/imaging/hash";
import { cn } from "@/lib/utils";

/**
 * "Image DNA" — the 64 bits of a perceptual hash drawn as an 8×8 grid.
 * Visually similar images produce visually similar glyphs.
 */
export function DnaGlyph({
  hash,
  className,
  compareTo,
  label = "Perceptual hash glyph",
}: {
  hash?: string;
  className?: string;
  /** Highlight bits that differ from another hash */
  compareTo?: string;
  label?: string;
}) {
  if (!hash || hash.length !== 16) {
    return <div className={cn("aspect-square rounded-sm bg-muted", className)} aria-hidden />;
  }
  const bits = hexToBits(hash);
  const other = compareTo && compareTo.length === 16 ? hexToBits(compareTo) : undefined;
  return (
    <svg viewBox="0 0 8 8" role="img" aria-label={label} className={cn("aspect-square", className)} shapeRendering="crispEdges">
      {bits.map((on, i) => {
        const diff = other ? other[i] !== on : false;
        return (
          <rect
            key={i}
            x={(i % 8) + 0.06}
            y={Math.floor(i / 8) + 0.06}
            width={0.88}
            height={0.88}
            rx={0.12}
            className={cn(
              diff ? "fill-status-danger" : on ? "fill-foreground" : "fill-foreground/8",
            )}
          />
        );
      })}
    </svg>
  );
}
