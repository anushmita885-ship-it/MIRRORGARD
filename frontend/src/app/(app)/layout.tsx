import { Suspense } from "react";
import { AppGate, ShellSkeleton } from "@/components/app-shell/app-shell";

/**
 * The signed-in workspace renders in the browser: in demo mode its data lives in
 * IndexedDB/localStorage, and against FastAPI it's behind a client-held token.
 * Its static shell is the skeleton below, so instant-navigation validation is
 * opted out here (marketing and auth routes are still validated).
 */
export const instant = false;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AppGate>{children}</AppGate>
    </Suspense>
  );
}
