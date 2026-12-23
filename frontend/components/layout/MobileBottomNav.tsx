"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Flame, GraduationCap, LayoutGrid } from "lucide-react";

const HIDDEN_PREFIXES = ["/checkout", "/login", "/register", "/admin"];

export default function MobileBottomNav() {
  const pathname = usePathname() || "/";

  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  const items = [
    {
      href: "/",
      label: "Catalogue",
      icon: LayoutGrid,
      active: pathname === "/" || pathname.startsWith("/formations"),
    },
    {
      href: "/formation-gratuite",
      label: "Gratuit",
      icon: BookOpen,
      active: pathname.startsWith("/formation-gratuite"),
    },
    {
      href: "/challenges",
      label: "Challenges",
      icon: Flame,
      active: pathname.startsWith("/challenges"),
    },
    {
      href: "/dashboard",
      label: "Mon Espace",
      icon: GraduationCap,
      active:
        pathname.startsWith("/dashboard") ||
        pathname.startsWith("/modules") ||
        pathname.startsWith("/learn") ||
        pathname.startsWith("/certificate"),
    },
  ];

  return (
    <nav
      aria-label="Navigation principale mobile"
      className="md:hidden fixed bottom-0 inset-x-0 z-[60] border-t border-[#dfe5d8] bg-white/95 backdrop-blur-lg shadow-[0_-4px_20px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 h-16 max-w-lg mx-auto px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
                item.active
                  ? "text-[#008b58]"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  item.active ? "bg-[#00a86b]/15 text-[#008b58]" : ""
                }`}
              >
                <Icon size={18} strokeWidth={item.active ? 2.4 : 2} />
              </span>
              <span className={`text-[10px] leading-none ${item.active ? "font-extrabold" : "font-semibold"}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
