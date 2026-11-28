/**
 * My AI consent (Identity Lock): what integrated AI platforms may do with the
 * faces in your Deepfake Shield photos. Server-only, like the shield, so this
 * talks to the backend directly rather than through hybrid.ts.
 *
 * - Policy: one per server account, versioned. Anything not allowed is denied;
 *   explicit / sexualised edits can never be allowed.
 * - Photos: finished shield jobs you choose to link. Linking reuses the shielded
 *   photo and its SHA-256; it never re-runs the shield.
 * - Platforms check consent through the server's Consent Verification API; the
 *   demo gateway is a stand-in platform on the same server.
 */
import { useQuery } from "@tanstack/react-query";
import { BackendError, backend, getServerSession, isLive, useBackendStatus, useServerSession } from "@/lib/api/backend";
import type { ConsentCategoryDto, ConsentRuleDecision, ConsentVerificationDecision, PhotoConsentStatus } from "@/lib/api/backend";
import type { Tone } from "@/theme";

export type ConsentAvailability = "no-server" | "missing" | "signed-out" | "ready";

/** Can this phone manage AI consent right now? */
export function useConsentAvailability(): ConsentAvailability {
  const status = useBackendStatus();
  const session = useServerSession();
  if (status.state !== "online") return "no-server";
  if (!isLive("GET", "/identity-consent/policy") || !isLive("POST", "/identity-consent/photos")) return "missing";
  if (!session || !getServerSession()) return "signed-out";
  return "ready";
}

export const CONSENT_KEY = ["identity-consent"] as const;

export const useConsentCategories = (enabled: boolean) =>
  useQuery({ queryKey: [...CONSENT_KEY, "categories"], queryFn: backend.identityConsent.categories, enabled, staleTime: Infinity });

/** `null` when no policy has been set up yet (the server answers 404). */
export const useConsentPolicy = (enabled: boolean) =>
  useQuery({
    queryKey: [...CONSENT_KEY, "policy"],
    queryFn: async () => {
      try {
        return await backend.identityConsent.policy();
      } catch (e) {
        if (e instanceof BackendError && e.status === 404) return null;
        throw e;
      }
    },
    enabled,
  });

export const useConsentPhotos = (enabled: boolean) =>
  useQuery({ queryKey: [...CONSENT_KEY, "photos"], queryFn: () => backend.identityConsent.photos({ limit: 100 }), enabled });

export const useConsentActivity = (enabled: boolean) =>
  useQuery({ queryKey: [...CONSENT_KEY, "activity"], queryFn: () => backend.identityConsent.activity({ limit: 20 }), enabled });

export const useConsentVersions = (enabled: boolean) =>
  useQuery({ queryKey: [...CONSENT_KEY, "versions"], queryFn: () => backend.identityConsent.versions({ limit: 10 }), enabled });

export const useGatewayTransformations = (enabled: boolean) =>
  useQuery({ queryKey: [...CONSENT_KEY, "gateway"], queryFn: backend.demoGateway.transformations, enabled, staleTime: Infinity });

/** Every category, "allowed" only where the rules allow it and the category can be allowed. */
export function completeRules(categories: ConsentCategoryDto[], rules?: Record<string, ConsentRuleDecision> | null) {
  const out: Record<string, ConsentRuleDecision> = {};
  for (const cat of categories) out[cat.key] = cat.can_allow && rules?.[cat.key] === "allowed" ? "allowed" : "denied";
  return out;
}

export const sameRules = (a: Record<string, ConsentRuleDecision>, b: Record<string, ConsentRuleDecision>) =>
  Object.keys({ ...a, ...b }).every((k) => (a[k] ?? "denied") === (b[k] ?? "denied"));

/* ── Wording ── */

export type PhotoConsentView = PhotoConsentStatus | "not_linked" | "unavailable";

export const PHOTO_CONSENT: Record<PhotoConsentView, { label: string; tone: Tone; hint: string }> = {
  active: {
    label: "Consent policy active",
    tone: "success",
    hint: "Integrated AI platforms that check this photo get your current answer.",
  },
  updated: {
    label: "Consent policy updated",
    tone: "info",
    hint: "You've changed your policy since linking this photo. Platforms get the latest version.",
  },
  revoked: {
    label: "Consent revoked",
    tone: "danger",
    hint: "You've withdrawn every permission, so platforms that check are told no.",
  },
  no_policy: {
    label: "No consent policy yet",
    tone: "warning",
    hint: "Platforms are told consent is unavailable, so they should refuse. Set your policy to answer them.",
  },
  not_linked: {
    label: "Not linked",
    tone: "neutral",
    hint: "Link this photo so integrated AI platforms can check your consent before using it.",
  },
  unavailable: {
    label: "Verification unavailable",
    tone: "neutral",
    hint: "Your MIRRORGARD server can't be reached, or doesn't have AI consent yet.",
  },
};

export const DECISION: Record<ConsentVerificationDecision, { label: string; tone: Tone }> = {
  allowed: { label: "Allowed", tone: "success" },
  denied: { label: "Blocked", tone: "danger" },
  consent_unavailable: { label: "No policy", tone: "warning" },
  record_not_found: { label: "Not found", tone: "neutral" },
  verification_unavailable: { label: "Unavailable", tone: "neutral" },
  invalid_request: { label: "Invalid", tone: "neutral" },
};

export const POLICY_CHANGE: Record<string, string> = {
  created: "Created",
  updated: "Updated",
  revoked: "Revoked",
  restored: "Restored",
};

/** "mgc_3qJkTzX…9aB" */
export const shortReference = (ref: string) => (ref.length > 16 ? `${ref.slice(0, 10)}…${ref.slice(-4)}` : ref);
