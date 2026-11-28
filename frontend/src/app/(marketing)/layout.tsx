import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { HeaderAuthLinks } from "@/components/marketing/header-links";
import { QuickExitButton } from "@/components/safety/quick-exit";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-40 border-b border-transparent bg-background/80 backdrop-blur-md supports-backdrop-filter:bg-background/70">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link href="/" aria-label="MIRRORGARD home">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-5 text-[13px] text-muted-foreground md:flex">
            <a href="#how" className="transition-colors hover:text-foreground">How it works</a>
            <a href="#features" className="transition-colors hover:text-foreground">Features</a>
            <a href="#privacy" className="transition-colors hover:text-foreground">Privacy</a>
            <Link href="/help" className="transition-colors hover:text-foreground">Get help now</Link>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <HeaderAuthLinks />
            <QuickExitButton compact />
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="space-y-3">
            <Logo />
            <p className="max-w-xs text-[13px] leading-relaxed text-muted-foreground">
              Your image. Your identity. Your control. A hackathon prototype — not a substitute for emergency services.
            </p>
          </div>
          <div className="space-y-2 text-[13px]">
            <p className="font-medium">Need help now?</p>
            <p className="text-muted-foreground">Emergency <span className="font-mono text-foreground">112</span></p>
            <p className="text-muted-foreground">Cyber crime helpline <span className="font-mono text-foreground">1930</span></p>
            <p className="text-muted-foreground">Women helpline <span className="font-mono text-foreground">181</span></p>
          </div>
          <div className="space-y-2 text-[13px]">
            <p className="font-medium">Safety</p>
            <p className="text-muted-foreground">Press <kbd className="rounded border px-1 font-mono text-[11px]">Esc</kbd> twice to leave this site instantly.</p>
            <Link href="/help" className="block text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Help without an account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
