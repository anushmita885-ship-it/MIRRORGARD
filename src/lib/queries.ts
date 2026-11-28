import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { api } from "@/lib/api";
import type { DiscoveryStatus, EvidenceKind, ID } from "@/lib/api/types";

/** Query hooks — one per read in the API contract. */

export const useDashboard = () => useQuery({ queryKey: ["dashboard"], queryFn: api.dashboard.summary });

export const useIncidents = () => useQuery({ queryKey: ["incidents"], queryFn: api.incidents.list });
export const useIncident = (id: ID) => useQuery({ queryKey: ["incidents", id], queryFn: () => api.incidents.get(id), enabled: !!id });
export const useTimeline = (id: ID) =>
  useQuery({ queryKey: ["incidents", id, "timeline"], queryFn: () => api.incidents.timeline(id) });
export const useLineage = (id: ID) =>
  useQuery({ queryKey: ["incidents", id, "lineage"], queryFn: () => api.incidents.lineage(id) });
export const useReport = (id: ID) =>
  useQuery({ queryKey: ["incidents", id, "report"], queryFn: () => api.incidents.report(id) });

export const useEvidence = (filter?: { incidentId?: ID; kind?: EvidenceKind }) =>
  useQuery({ queryKey: ["evidence", filter ?? {}], queryFn: () => api.evidence.list(filter) });
export const useEvidenceItem = (id: ID) => useQuery({ queryKey: ["evidence", "item", id], queryFn: () => api.evidence.get(id), enabled: !!id });
export const useAudit = (filter?: { evidenceId?: ID; incidentId?: ID }) =>
  useQuery({ queryKey: ["audit", filter ?? {}], queryFn: () => api.evidence.audit(filter) });

export const useMedia = () => useQuery({ queryKey: ["media"], queryFn: api.media.list });
export const useMediaItem = (id: ID) => useQuery({ queryKey: ["media", id], queryFn: () => api.media.get(id), enabled: !!id });

export const useConsent = (filter?: { mediaId?: ID; incidentId?: ID }) =>
  useQuery({ queryKey: ["consent", filter ?? {}], queryFn: () => api.consent.list(filter) });

export const useTakedowns = (filter?: { incidentId?: ID }) =>
  useQuery({ queryKey: ["takedowns", filter ?? {}], queryFn: () => api.takedowns.list(filter) });
export const usePlatforms = () =>
  useQuery({ queryKey: ["platforms"], queryFn: api.takedowns.platforms, staleTime: Infinity });

export const useScans = (poll = false) =>
  useQuery({ queryKey: ["discovery", "scans"], queryFn: api.discovery.scans, refetchInterval: poll ? 1200 : false });
export const useDiscoveryResults = (filter?: { scanId?: ID; mediaId?: ID; status?: DiscoveryStatus }) =>
  useQuery({ queryKey: ["discovery", "results", filter ?? {}], queryFn: () => api.discovery.results(filter) });

export const useRecurrenceChecks = () => useQuery({ queryKey: ["recurrence", "checks"], queryFn: api.recurrence.checks });
export const useIdentifiers = () => useQuery({ queryKey: ["recurrence", "identifiers"], queryFn: api.recurrence.identifiers });

export const usePartners = () =>
  useQuery({ queryKey: ["protection", "partners"], queryFn: api.protection.partners, staleTime: Infinity });
export const useProtectionCases = () => useQuery({ queryKey: ["protection", "cases"], queryFn: api.protection.cases });

export const useResources = () => useQuery({ queryKey: ["resources"], queryFn: api.resources.list, staleTime: Infinity });

export const useAssistantHistory = () => useQuery({ queryKey: ["assistant"], queryFn: api.assistant.history });

export const useBlobUrl = (key?: string) =>
  useQuery({
    queryKey: ["file", key],
    queryFn: () => api.files.url(key!),
    enabled: !!key,
    staleTime: Infinity,
    gcTime: Infinity,
  });

/**
 * Mutation wrapper. Data in MIRRORGARD is small and highly connected (a
 * takedown changes the timeline, dashboard and incident stats), so every
 * successful write refreshes all active queries.
 */
export function useApiMutation<TArgs, TResult>(
  fn: (args: TArgs) => Promise<TResult>,
  options: { success?: string | ((r: TResult) => string); error?: string; mutationKey?: readonly unknown[] } = {},
) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: options.mutationKey,
    mutationFn: fn,
    onSuccess: async (result) => {
      await qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "file" });
      if (options.success) toast.success(typeof options.success === "function" ? options.success(result) : options.success);
    },
    onError: (e: Error) => {
      toast.error(options.error ?? "Something went wrong", { description: e.message });
    },
  });
}

/* ── Guidance assistant ──
 * Questions can be sent from Home ("Discover") or from the chat itself. The
 * "replying…" state lives in the shared mutation cache, so the chat shows it
 * no matter which screen asked.
 */
const ASK_KEY = ["assistant", "send"] as const;

export const useAskAssistant = () => useApiMutation((text: string) => api.assistant.send(text), { mutationKey: ASK_KEY });

export const useAssistantReplying = () => useIsMutating({ mutationKey: ASK_KEY }) > 0;
