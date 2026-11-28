import { PageHeader } from "@/components/common/page";
import { FirstSteps, ResourcesDirectory } from "@/components/safety/resources-directory";

const SAFETY_TIPS = [
  ["Quick exit", "The Quick exit button — or pressing Esc twice — hides this page and opens a neutral website. It replaces this tab's history entry so Back doesn't return here."],
  ["Browser history", "Quick exit can't erase your browsing history. On a shared device, use a private / incognito window, or clear history afterwards."],
  ["Shared devices", "Sign out when you're done. Consider a separate email address that only you can access."],
  ["If someone monitors your phone", "Use a device they can't access, such as a trusted friend's or a library computer, when you can."],
];

export default function ResourcesPage() {
  return (
    <>
      <PageHeader
        title="Help & resources"
        description="Free, confidential support in India — and the first steps that matter most. Contacting any service is always your choice."
      />

      <h2 className="mb-3 text-sm font-medium">First steps</h2>
      <FirstSteps />

      <h2 className="mt-10 mb-3 text-sm font-medium">Support services</h2>
      <ResourcesDirectory />

      <h2 className="mt-10 mb-3 text-sm font-medium">Staying safe while using MIRRORGARD</h2>
      <div className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2">
        {SAFETY_TIPS.map(([t, d]) => (
          <div key={t} className="bg-card p-5">
            <p className="text-sm font-medium">{t}</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{d}</p>
          </div>
        ))}
      </div>

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
        Phone numbers and links are provided for convenience and can change. If a number doesn&apos;t connect, the National Cyber Crime Reporting Portal (cybercrime.gov.in) lists current contacts.
      </p>
    </>
  );
}
