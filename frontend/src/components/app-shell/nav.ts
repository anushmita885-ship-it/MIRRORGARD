import {
  FolderLock,
  FolderOpen,
  Images,
  LayoutDashboard,
  LifeBuoy,
  MessageCircleHeart,
  Radar,
  Repeat2,
  ScanSearch,
  ScrollText,
  Send,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: "openIncidents" | "pendingTakedowns" | "needsReview";
}

export const NAV: { title?: string; items: NavItem[] }[] = [
  { items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }] },
  {
    title: "Respond",
    items: [
      { href: "/incidents", label: "Incidents", icon: FolderOpen, badge: "openIncidents" },
      { href: "/takedowns", label: "Takedowns", icon: Send, badge: "pendingTakedowns" },
      { href: "/vault", label: "Evidence vault", icon: FolderLock },
    ],
  },
  {
    title: "Detect",
    items: [
      { href: "/lab", label: "Integrity lab", icon: ScanSearch },
      { href: "/discovery", label: "Exposure discovery", icon: Radar, badge: "needsReview" },
      { href: "/recurrence", label: "Reupload check", icon: Repeat2 },
    ],
  },
  {
    title: "Protect",
    items: [
      { href: "/media", label: "Protected media", icon: Images },
      { href: "/ledger", label: "Consent ledger", icon: ScrollText },
      { href: "/protect", label: "Prevention", icon: ShieldCheck },
    ],
  },
  {
    title: "Support",
    items: [
      { href: "/assistant", label: "Response assistant", icon: MessageCircleHeart },
      { href: "/resources", label: "Help & resources", icon: LifeBuoy },
    ],
  },
];
