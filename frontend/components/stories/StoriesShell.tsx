"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Compass,
  GraduationCap,
  Layers3,
  Shuffle,
  Search,
} from "lucide-react";
import { useState } from "react";
import {
  THEME_LABELS,
  fetchDiscoverStory,
  getOrCreateStorySessionId,
} from "@/lib/storiesApi";
import InstallAppButton from "@/components/pwa/InstallAppButton";
import NotificationCoachButton from "@/components/pwa/NotificationCoachButton";
import KoryxaUserNav from "@/components/auth/KoryxaUserNav";
import SantaHatBadge from "@/components/ui/SantaHatBadge";

const SIDEBAR_THEMES = ["couple", "work", "family", "money", "neighborhood", "digital_life"];

export default function StoriesShell({
  children,
  activeTheme,
  onSelectTheme,
  searchValue,
  onSearchChange,
}: {
  children: React.ReactNode;
  activeTheme?: string;
  onSelectTheme?: (theme: string) => void;
  searchValue?: string;
  onSearchChange?: (q: string) => void;
}) {
  const pathname = usePathname() || "/histoires";
  const router = useRouter();
  const [discovering, setDiscovering] = useState(false);

  async function handleDiscover() {
    setDiscovering(true);
    try {
      const story = await fetchDiscoverStory(getOrCreateStorySessionId());
      if (story) {
        router.push(`/histoires/${encodeURIComponent(story.id)}?source=discover_button`);
      }
    } finally {
      setDiscovering(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2545] flex flex-col antialiased">
      {/* Topbar épurée style app native */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/70 shadow-[0_1px_10px_rgba(11,37,69,0.04)] px-3.5 sm:px-6 py-2.5">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 shrink-0" aria-label="KORYXA">
            <span className="relative inline-flex">
              <SantaHatBadge className="-top-2.5 -left-2 w-6 h-6" />
              <span className="relative flex h-9 w-9 overflow-hidden rounded-xl border border-slate-200/80 bg-white p-1 shadow-xs">
                <Image
                  src="/assets/brand/koryxa-formation-logo.webp"
                  alt="KORYXA"
                  width={36}
                  height={36}
                  className="h-full w-full object-contain"
                />
              </span>
            </span>
            <div className="flex flex-col leading-none">
              <span className="text-base font-black tracking-tight text-[#0B2545]">
                KORY<span className="text-[#00a86b]">XA</span>
              </span>
              <span className="text-[11px] font-semibold text-slate-500">Histoires</span>
            </div>
          </Link>

          {onSearchChange && (
            <div className="hidden md:flex flex-1 max-w-md relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchValue || ""}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Rechercher une histoire, un thème..."
                className="w-full rounded-full border border-slate-200 bg-[#F4F7FA] pl-10 pr-4 py-2 text-xs font-medium text-[#0B2545] placeholder:text-slate-400 focus:border-[#00a86b] focus:bg-white focus:outline-none transition"
              />
            </div>
          )}

          <div className="flex items-center gap-2">
            <NotificationCoachButton compact />
            <InstallAppButton compact />
            <KoryxaUserNav variant="desktop" />
          </div>
        </div>
      </header>

      {/* Corps : Sidebar gauche PC + Contenu principal */}
      <div className="mx-auto flex w-full max-w-7xl flex-1">
        <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-slate-200/70 bg-white p-4 sticky top-[57px] h-[calc(100vh-57px)] overflow-y-auto">
          <div className="space-y-6">
            <nav className="space-y-1" aria-label="Navigation Histoires">
              <Link
                href="/histoires"
                onClick={() => onSelectTheme?.("")}
                className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                  pathname === "/histoires" && !activeTheme
                    ? "bg-[#0B2545] text-white shadow-sm"
                    : "text-slate-700 hover:bg-[#F4F7FA]"
                }`}
              >
                <Compass size={16} /> Découvrir
              </Link>
              <button
                type="button"
                onClick={handleDiscover}
                disabled={discovering}
                className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-[#F4F7FA] transition disabled:opacity-50 text-left"
              >
                <Shuffle size={16} className="text-[#00a86b]" />
                {discovering ? "Recherche..." : "Me surprendre"}
              </button>
              <Link
                href="/histoires#series"
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-[#F4F7FA] transition"
              >
                <Layers3 size={16} className="text-indigo-600" /> Séries à épisodes
              </Link>
            </nav>

            <div>
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Thèmes
              </p>
              <div className="mt-2 space-y-1">
                {SIDEBAR_THEMES.map((t) => {
                  const selected = activeTheme === t;
                  return onSelectTheme ? (
                    <button
                      key={t}
                      type="button"
                      onClick={() => onSelectTheme(selected ? "" : t)}
                      className={`w-full text-left rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                        selected
                          ? "bg-[#00a86b] text-white shadow-xs"
                          : "text-slate-600 hover:bg-[#F4F7FA]"
                      }`}
                    >
                      {THEME_LABELS[t]}
                    </button>
                  ) : (
                    <Link
                      key={t}
                      href={`/histoires?theme=${t}`}
                      className="block rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F4F7FA]"
                    >
                      {THEME_LABELS[t]}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-[#0B2545] to-[#133b6b] p-4 text-white space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              <GraduationCap size={16} />
              <span>KORYXA Formation</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-200">
              Découvre notre formation Data &amp; Python offerte (0 FCFA).
            </p>
            <Link
              href="/formation-gratuite"
              className="block w-full rounded-xl bg-[#00a86b] py-2 text-center text-xs font-bold text-white hover:bg-[#008b58] transition"
            >
              Essai gratuit
            </Link>
            <Link
              href="/"
              className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-300 hover:text-white"
            >
              <BookOpen size={12} /> Voir les formations
            </Link>
          </div>
        </aside>

        <main className="flex-1 min-w-0 px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 md:pb-12">
          {children}
        </main>
      </div>
    </div>
  );
}
