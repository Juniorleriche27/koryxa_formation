"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Film, GraduationCap, LayoutGrid } from "lucide-react";

const HIDDEN_PREFIXES = ["/checkout", "/login", "/register", "/admin", "/livres/", "/formations/"];

export default function MobileBottomNav() {
  const pathname = usePathname() || "/";

  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  const items = [
    {
      href: "/",
      label: "Formations",
      icon: LayoutGrid,
      active: pathname === "/" || pathname.startsWith("/formations"),
    },
    {
      href: "/histoires",
      label: "Histoires",
      icon: Film,
      active: pathname.startsWith("/histoires"),
    },
    {
      href: "/formation-gratuite",
      label: "Gratuit",
      icon: BookOpen,
      active: pathname.startsWith("/formation-gratuite"),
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
      className="md:hidden fixed bottom-0 inset-x-0 z-[60] bg-[#0B2545] text-white shadow-[0_-8px_28px_rgba(11,37,69,0.22)] pb-[env(safe-area-inset-bottom)] rounded-t-2xl"
    >
      <div className="grid grid-cols-4 h-16 max-w-lg mx-auto px-2">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 transition-colors ${
                item.active
                  ? "text-[#34d399]"
                  : "text-slate-300/80 hover:text-white"
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-all ${
                  item.active ? "bg-[#00a86b]/25 text-[#34d399]" : ""
                }`}
              >
                <Icon size={19} strokeWidth={item.active ? 2.4 : 1.9} />
              </span>
              <span className={`text-[10px] leading-none tracking-tight ${item.active ? "font-bold text-white" : "font-medium"}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
