import type { MirrorgardApi } from "./contract";
import { createHttpApi } from "./http";
import { createMockApi } from "./mock";

export type { MirrorgardApi } from "./contract";
export * from "./types";

/**
 * Switch with NEXT_PUBLIC_API_MODE:
 *   mock (default) — everything runs in the browser, no backend needed
 *   http           — talks to FastAPI at NEXT_PUBLIC_API_BASE_URL
 */
const mode = process.env.NEXT_PUBLIC_API_MODE === "http" ? "http" : "mock";

export const api: MirrorgardApi =
  mode === "http"
    ? createHttpApi(process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000")
    : createMockApi();
