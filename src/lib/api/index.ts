import type { MirrorgardApi } from "./contract";
import { createHybridApi } from "./hybrid";

export type { MirrorgardApi } from "./contract";
export * from "./types";

/**
 * The single API object the UI talks to. Everything runs on the device; the
 * FastAPI backend (API_CONTRACT.md) is used feature-by-feature as soon as its
 * endpoints are live. Configure it with EXPO_PUBLIC_API_BASE_URL or in the app.
 */
export const api: MirrorgardApi = createHybridApi();
