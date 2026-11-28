"use client";

import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Menu, Settings } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { QuickExitButton } from "@/components/safety/quick-exit";
import { SupportSheet } from "@/components/safety/support-sheet";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import type { User } from "@/lib/api/types";
import { notifySessionChanged, useSession } from "@/lib/session";
import { Sidebar, SidebarNav } from "./sidebar";
import { ThemeToggle } from "./theme-toggle";

function UserMenu({ user }: { user: User }) {
  const router = useRouter();
  const qc = useQueryClient();
  const initial = user.name.trim().charAt(0).toUpperCase() || "?";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Account menu">
          <span className="flex size-7 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background">
            {initial}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings /> Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={async () => {
            await api.auth.signOut();
            qc.clear();
            notifySessionChanged();
            router.replace("/sign-in");
          }}
        >
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation">
          <Menu className="size-4" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 gap-0 bg-sidebar p-0">
        <SheetTitle className="flex h-14 items-center border-b px-5">
          <Logo />
        </SheetTitle>
        <SidebarNav onNavigate={() => setOpen(false)} />
        <div className="border-t p-3">
          <Link href="/settings" onClick={() => setOpen(false)} className="flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] text-muted-foreground hover:text-foreground">
            <Settings className="size-4" /> Settings
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function ShellSkeleton() {
  return (
    <div className="flex min-h-svh">
      <div className="hidden w-60 shrink-0 border-r bg-sidebar lg:block" />
      <div className="flex-1">
        <div className="h-14 border-b" />
        <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 lg:px-8">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-80" />
          <div className="grid gap-3 pt-4 sm:grid-cols-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Renders the signed-in app. Workspace data lives in the browser (demo mode)
 * or behind an auth token, so this boundary only renders client-side.
 */
export function AppGate({ children }: { children: React.ReactNode }) {
  use(browser("Signed-in workspace is rendered in the browser"));
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (session === null) router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
  }, [session, router, pathname]);

  if (!session) return <ShellSkeleton />;

  return (
    <div className="flex min-h-svh">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-1.5 border-b bg-background/85 px-3 backdrop-blur-md sm:px-4 lg:px-8">
          <MobileNav />
          <Link href="/dashboard" className="lg:hidden" aria-label="MIRRORGARD home">
            <Logo compact />
          </Link>
          <div className="flex-1" />
          <SupportSheet />
          <ThemeToggle />
          <UserMenu user={session.user} />
          <QuickExitButton className="ml-1.5 hidden sm:inline-flex" />
          <QuickExitButton compact className="ml-1 sm:hidden" />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8 print:max-w-none print:p-0">{children}</main>
      </div>
    </div>
  );
}
