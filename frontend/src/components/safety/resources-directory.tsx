import { SUPPORT_RESOURCES } from "@/lib/api/reference";
import type { ResourceCategory } from "@/lib/api/types";
import { ResourceRow } from "./support-sheet";

const CATEGORY_ORDER: { id: ResourceCategory; title: string }[] = [
  { id: "emergency", title: "Emergency" },
  { id: "cybercrime", title: "Report cybercrime" },
  { id: "women", title: "Women's support" },
  { id: "mental_health", title: "Emotional support" },
  { id: "protection", title: "Image protection" },
  { id: "legal", title: "Legal aid" },
  { id: "child", title: "If you're under 18" },
];

export const FIRST_STEPS = [
  {
    title: "Save evidence before anything disappears",
    body: "Screenshot posts, profiles and messages so the username, URL, date and time are visible. Copy links. Don't delete chats, even upsetting ones.",
  },
  {
    title: "Don't pay, and don't negotiate",
    body: "If someone is threatening to share images, paying rarely ends it. Stop replying once you've saved the evidence, then block and report.",
  },
  {
    title: "Report — on the platform and to the police",
    body: "Platforms in India must act within 24 hours on intimate or morphed images. Report to the National Cyber Crime Reporting Portal or call 1930.",
  },
  {
    title: "Secure your accounts",
    body: "Change passwords, turn on two-step verification, and sign out of devices you don't recognise.",
  },
  {
    title: "Tell someone you trust",
    body: "You don't have to do this alone. A friend, family member or counsellor can help you take each step.",
  },
];

export function FirstSteps() {
  return (
    <ol className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
      {FIRST_STEPS.map((s, i) => (
        <li key={s.title} className="bg-card p-5">
          <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
          <p className="mt-3 text-sm font-medium">{s.title}</p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{s.body}</p>
        </li>
      ))}
    </ol>
  );
}

export function ResourcesDirectory() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {CATEGORY_ORDER.map((c) => {
        const items = SUPPORT_RESOURCES.filter((r) => r.category === c.id);
        if (!items.length) return null;
        return (
          <section key={c.id} className="rounded-xl border bg-card">
            <h3 className="border-b px-5 py-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">{c.title}</h3>
            <div className="divide-y">
              {items.map((r) => (
                <ResourceRow key={r.id} r={r} className="px-5 py-4" />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
