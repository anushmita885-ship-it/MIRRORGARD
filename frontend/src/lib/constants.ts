import type { AbuseType, Audience, EvidenceKind } from "@/lib/api/types";

export const PLATFORM_OPTIONS = [
  "Instagram",
  "Facebook",
  "WhatsApp",
  "X (Twitter)",
  "Telegram",
  "Snapchat",
  "YouTube",
  "Reddit",
  "Google Search",
  "Dating app",
  "Website",
  "Other",
];

export const ABUSE_TYPE_OPTIONS: { value: AbuseType; hint: string }[] = [
  { value: "deepfake", hint: "An AI-generated or face-swapped image or video of me" },
  { value: "manipulated", hint: "A real photo of mine was edited or morphed" },
  { value: "nonconsensual_sharing", hint: "A private image was shared without my consent" },
  { value: "sextortion", hint: "Someone is threatening to share images unless I pay or comply" },
  { value: "impersonation", hint: "A fake profile is using my photos or name" },
  { value: "harassment", hint: "Threats or harassment involving my photos" },
  { value: "other", hint: "You can describe it in your own words in the next steps" },
];

export const EVIDENCE_KIND_OPTIONS: { value: EvidenceKind; hint: string }[] = [
  { value: "suspected", hint: "The misused, edited or AI-generated image" },
  { value: "original", hint: "Your original photo, for comparison" },
  { value: "screenshot", hint: "A screenshot of a post, profile or page" },
  { value: "message", hint: "Screenshot of a threatening or relevant message" },
  { value: "video", hint: "A video file" },
  { value: "document", hint: "Any other file" },
];

export const AUDIENCE_OPTIONS: { value: Audience; hint: string }[] = [
  { value: "private", hint: "One person or a closed group" },
  { value: "friends", hint: "Friends or close-friends list" },
  { value: "professional", hint: "Work or professional profile" },
  { value: "public", hint: "Anyone could see it" },
];
