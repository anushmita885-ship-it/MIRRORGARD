import type { AbuseType, Incident, PlatformGuide } from "@/lib/api/types";
import { formatDateLong } from "@/lib/format";

const NATURE: Partial<Record<AbuseType, string>> = {
  deepfake: "an AI-generated / synthetic image that falsely depicts me",
  manipulated: "an edited (morphed) version of my photograph",
  nonconsensual_sharing: "a private image of me shared without my consent",
  sextortion: "content used to threaten and extort me",
  impersonation: "an account impersonating me using my photographs",
  harassment: "content used to harass and threaten me",
};

/**
 * Drafts a short, factual complaint the user can edit before sending it
 * themselves. MIRRORGARD never submits on the user's behalf.
 */
export function draftComplaint({
  platform,
  incident,
  url,
  account,
  hashes,
}: {
  platform: PlatformGuide;
  incident: Pick<Incident, "abuseTypes" | "discoveredAt">;
  url: string;
  account?: string;
  hashes?: string[];
}) {
  const natures = incident.abuseTypes.map((t) => NATURE[t]).filter(Boolean);
  const nature = natures.length ? natures.join("; and ") : "content that violates my privacy";
  const discovered = formatDateLong(incident.discoveredAt);

  const lines = [
    `Subject: Request to remove non-consensual content — ${platform.name}`,
    "",
    "To the Trust & Safety / Grievance team,",
    "",
    `I am the person shown in the content at:\n${url || "[link]"}`,
    account ? `\nIt was posted by the account ${account}.` : "",
    "",
    `This is ${nature}. I did not consent to its creation, publication or distribution. I became aware of it on ${discovered}.`,
    "",
    "I request that you:",
    "1. Remove this content and any copies or re-uploads of it.",
    account ? "2. Take action against the account responsible.\n3. Preserve the related account data in case law enforcement requests it." : "2. Preserve related data in case law enforcement requests it.",
    "",
    "Under India's Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, intermediaries must act within 24 hours on complaints about content that exposes a person's private area, shows them in a sexual act, or is an artificially morphed image of them.",
  ];

  if (hashes?.length) {
    lines.push("", "I have preserved this content as evidence. File fingerprints (SHA-256):", ...hashes.map((h) => `• ${h}`));
  }

  lines.push("", "Please confirm receipt and let me know the reference number for this complaint.", "", "Thank you.");
  return lines.filter((l, i, arr) => !(l === "" && arr[i - 1] === "")).join("\n");
}
