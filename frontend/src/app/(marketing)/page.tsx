import Link from "next/link";
import {
  ArrowRight,
  Check,
  FolderLock,
  Images,
  Lock,
  MessageCircleHeart,
  Minus,
  Radar,
  Repeat2,
  ScanSearch,
  ScrollText,
  Send,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { HeroVisual } from "@/components/marketing/hero-visual";
import { Button } from "@/components/ui/button";

export const instant = true;

const STEPS = [
  {
    n: "01",
    title: "Register your media",
    body: "Add the photos and videos you want to protect. Keep an encrypted copy — or only their fingerprints.",
  },
  {
    n: "02",
    title: "Fingerprint & lineage",
    body: "Image DNA links your original to edited, cropped or re-uploaded versions, so you can see how an image travelled.",
  },
  {
    n: "03",
    title: "Integrity analysis",
    body: "Explainable indicators from metadata, forensics and comparison — never a black-box “deepfake” verdict.",
  },
  {
    n: "04",
    title: "Exposure & response",
    body: "Find possible copies, prepare platform reports, track removals and export a verifiable evidence report.",
  },
];

const FEATURES = [
  { icon: Images, title: "Protected media", body: "Register originals before anything happens, with the context you shared them in." },
  { icon: ScanSearch, title: "Integrity lab", body: "Metadata, error-level maps and original-vs-suspect comparison, explained in plain language." },
  { icon: Workflow, title: "Image DNA & lineage", body: "SHA-256 for exact copies, perceptual hashes for look-alikes, mapped as a lineage graph." },
  { icon: ScrollText, title: "Consent ledger", body: "A tamper-evident, timestamped record of where you shared an image and what you allowed." },
  { icon: Radar, title: "Exposure discovery", body: "Authorised search for possible copies of your registered media, reviewed by you." },
  { icon: Send, title: "Takedown assistant", body: "Platform-specific steps, ready-to-send complaints, reference numbers and follow-ups." },
  { icon: Repeat2, title: "Reupload tracker", body: "Check a new image against everything you've documented and link it to the right case." },
  { icon: FolderLock, title: "Evidence vault", body: "Encrypted storage with hashes, timestamps and an audit trail. Export only what you choose." },
  { icon: ShieldCheck, title: "Prevention", body: "Guided access to StopNCII and Take It Down, with the variants worth protecting." },
  { icon: MessageCircleHeart, title: "Response assistant", body: "Calm, step-by-step guidance for sextortion, deepfakes and fake profiles." },
];

const WILL = [
  "Show explainable indicators, and say how sure they are",
  "Help you use StopNCII and each platform's own reporting tools",
  "Keep evidence verifiable with hashes, timestamps and an audit trail",
  "Leave every decision — and every export — to you",
];

const WONT = [
  "Claim a guaranteed deepfake verdict",
  "Block an image across the entire internet",
  "Contact anyone or share evidence without your explicit action",
  "Identify or track suspected perpetrators",
  "Scrape social media",
];

const PRIVACY = [
  { title: "Encrypted by default", body: "Files and records are encrypted at rest." },
  { title: "Fingerprint-only option", body: "Protect an intimate image without ever storing it." },
  { title: "Nothing is public", body: "No profiles, no feeds, no indexing." },
  { title: "You decide what leaves", body: "Reports and exports are built only from what you select." },
  { title: "Delete anything, anytime", body: "One item or your whole account — permanently." },
  { title: "Safeguards for minors", body: "Under-18 cases are routed to Take It Down and Childline, without uploading images." },
];

export default function LandingPage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-16 pb-20 sm:px-6 md:pt-24 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-28">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs text-muted-foreground">
              <Lock className="size-3" />
              Privacy-first · Victim-controlled
            </p>
            <h1 className="font-display mt-6 text-[3.25rem] leading-[0.98] text-balance sm:text-7xl">
              Your image. Your identity. <em className="text-muted-foreground">Your control.</em>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
              MIRRORGARD helps women respond to deepfakes, non-consensual sharing and sextortion — documenting evidence,
              tracing copies and organising takedowns in one private place.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="h-10 px-4">
                <Link href="/sign-up">
                  Start privately <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="h-10 px-4">
                <Link href="/help">I need help right now</Link>
              </Button>
            </div>
            <p className="mt-5 text-xs text-muted-foreground">No real name needed · Delete everything at any time</p>
          </div>
          <HeroVisual />
        </div>
      </section>

      {/* Problem */}
      <section className="border-y bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-display max-w-2xl text-3xl leading-tight text-balance sm:text-4xl">
            When an image is misused, the response is scattered.
          </h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-3">
            {[
              ["Evidence lives everywhere", "Screenshots in one app, links in another, nothing verifiable when you finally report."],
              ["Every platform is different", "Different forms, categories and timelines — while the content keeps spreading."],
              ["Copies come back", "A removed image reappears, resized or re-edited, and you start again from zero."],
            ].map(([t, b]) => (
              <div key={t} className="border-t border-foreground/15 pt-4">
                <p className="text-sm font-medium">{t}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-16">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">How it works</p>
          <h2 className="font-display mt-3 max-w-xl text-3xl leading-tight text-balance sm:text-4xl">
            One organised workflow, from first discovery to removal.
          </h2>
          <ol className="mt-12 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <li key={s.n} className="bg-background p-6">
                <span className="font-mono text-xs text-muted-foreground">{s.n}</span>
                <h3 className="mt-6 text-base font-medium">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-16 border-t">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Everything connected</p>
              <h2 className="font-display mt-3 max-w-xl text-3xl leading-tight text-balance sm:text-4xl">
                Tools you&apos;d otherwise juggle across ten different services.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              We didn&apos;t invent deepfake detection or image hashing. We connected them into one victim-centred workflow.
            </p>
          </div>
          <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex gap-4">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-card">
                  <f.icon className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-medium">{f.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Honesty */}
      <section className="border-t bg-surface">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.3fr]">
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Honest by design</p>
            <h2 className="font-display mt-3 text-3xl leading-tight text-balance sm:text-4xl">
              Clear about what we can — and can&apos;t — do.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Detection is uncertain and coverage of the internet is incomplete. Every match is reviewed by you before anything happens.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border bg-background p-6">
              <p className="text-sm font-medium">MIRRORGARD will</p>
              <ul className="mt-4 space-y-3">
                {WILL.map((w) => (
                  <li key={w} className="flex gap-2.5 text-sm leading-snug">
                    <Check className="mt-0.5 size-4 shrink-0" />
                    {w}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border bg-background p-6">
              <p className="text-sm font-medium">MIRRORGARD won&apos;t</p>
              <ul className="mt-4 space-y-3">
                {WONT.map((w) => (
                  <li key={w} className="flex gap-2.5 text-sm leading-snug text-muted-foreground">
                    <Minus className="mt-0.5 size-4 shrink-0" />
                    {w}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section id="privacy" className="scroll-mt-16 border-t">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Privacy & safety</p>
          <h2 className="font-display mt-3 max-w-xl text-3xl leading-tight text-balance sm:text-4xl">
            Built for the most sensitive files you&apos;ll ever handle.
          </h2>
          <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {PRIVACY.map((p) => (
              <div key={p.title} className="bg-background p-6">
                <p className="text-sm font-medium">{p.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-8 rounded-2xl bg-primary p-8 text-primary-foreground sm:p-12 lg:flex-row lg:items-center">
            <div>
              <h2 className="font-display text-3xl leading-tight text-balance sm:text-4xl">
                You don&apos;t have to handle this alone.
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-primary-foreground/70">
                Start a private case in minutes. If you&apos;re in danger, call <span className="font-mono">112</span>. To report
                cybercrime, call <span className="font-mono">1930</span>.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" variant="secondary" className="h-10 px-4">
                <Link href="/sign-up">
                  Start privately <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="h-10 px-4 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
                <Link href="/help">Get help without an account</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
