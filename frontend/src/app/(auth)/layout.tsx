import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { QuickExitButton } from "@/components/safety/quick-exit";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-14 items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="MIRRORGARD home">
          <Logo />
        </Link>
        <QuickExitButton />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">{children}</div>
      </main>
      <footer className="px-4 pb-6 text-center text-xs text-muted-foreground">
        In danger? Call <span className="font-mono text-foreground">112</span> · Cyber crime helpline{" "}
        <span className="font-mono text-foreground">1930</span> ·{" "}
        <Link href="/help" className="underline underline-offset-4 hover:text-foreground">
          Help without an account
        </Link>
      </footer>
    </div>
  );
}
