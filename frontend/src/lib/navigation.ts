import { Blend, BookOpen, Bookmark, FileChartColumn, Home, Send, Settings, ShoppingBag } from "lucide-react";

export const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/reports", label: "Audience Reports", icon: FileChartColumn },
  { href: "/overlap", label: "Audience Overlap", icon: Blend },
  { href: "/activation", label: "Activation", icon: Send },
  { href: "/brands", label: "Brands", icon: ShoppingBag },
  { href: "/saved-views", label: "Saved Views", icon: Bookmark },
  { href: "/glossary", label: "Metric Glossary", icon: BookOpen },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
