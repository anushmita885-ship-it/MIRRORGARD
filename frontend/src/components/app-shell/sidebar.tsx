"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { api } from "@/lib/api";
import { useDashboard } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { NAV } from "./nav";

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { data: summary } = useDashboard();

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4" aria-label="Main">
      {NAV.map((group, gi) => (
        <div key={gi} className="space-y-0.5">
          {group.title && (
            <p className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground/80 uppercase">{group.title}</p>
          )}
          {group.items.map((item) => {
            const active = isActive(item.href);
            const count = item.badge && summary ? summary[item.badge] : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors",
                  active
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                )}
              >
                <item.icon className={cn("size-4 shrink-0", active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground")} />
                <span className="flex-1 truncate">{item.label}</span>
                {count ? (
                  <span className="min-w-5 rounded-full bg-foreground/8 px-1.5 text-center text-[11px] font-medium text-foreground tabular">
                    {count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r bg-sidebar lg:flex print:hidden">
      <div className="flex h-14 items-center border-b px-5">
        <Link href="/dashboard" aria-label="MIRRORGARD home">
          <Logo />
        </Link>
      </div>
      <SidebarNav />
      <div className="space-y-2 border-t p-3">
        <Link
          href="/settings"
          className={cn(
            "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors",
            pathname.startsWith("/settings")
              ? "bg-sidebar-accent font-medium text-foreground"
              : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
          )}
        >
          <Settings className="size-4" />
          Settings
        </Link>
        {api.mode === "mock" && (
          <p className="px-2.5 text-[11px] leading-snug text-muted-foreground">
            Demo mode — data stays in this browser.
          </p>
        )}
      </div>
    </aside>
  );
}
