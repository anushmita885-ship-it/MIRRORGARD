/**
 * Web has no keychain, so the server token lives in the same browser storage
 * as everything else (see storage.web.ts). Native builds use secure-storage.ts.
 */
import { kv } from "@/lib/storage";

export const secureKv = kv;
