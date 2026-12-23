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

const SIDEBAR_THEMES = ["work", "couple", "neighborhood", "family", "money", "digital_life"];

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
    <div className="min-h-screen bg-[#faf9f5] text-slate-950 flex flex-col antialiased">
      {/* Topbar fixe (PC & Mobile) */}
      <header className="sticky top-0 z-40 border-b border-[#dfe5d8] bg-white/95 backdrop-blur-md px-3 sm:px-6 py-2.5">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2 group" aria-label="KORYXA">
              <span className="relative flex h-8 w-8 overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
                <Image
                  src="/assets/brand/koryxa-formation-logo.webp"
                  alt="KORYXA"
                  width={32}
                  height={32}
                  className="h-full w-full object-contain"
                />
              </span>
              <div className="flex flex-col leading-none">
                <span className="text-base sm:text-lg font-black tracking-tight text-slate-900">
                  KORY<span className="text-[#00a86b]">XA</span>
                </span>
                <span className="text-[10px] font-bold text-[#008b58]">Histoires</span>
              </div>
            </Link>
          </div>

          {onSearchChange && (
            <div className="hidden md:flex flex-1 max-w-md relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchValue || ""}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Rechercher un titre, une accroche, un mot-clé..."
                className="w-full rounded-xl border border-[#dfe5d8] bg-[#faf9f5] pl-9 pr-3.5 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#00a86b] focus:bg-white transition"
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

      {/* Corps : Sidebar gauche sur PC + Contenu principal */}
      <div className="mx-auto flex w-full max-w-7xl flex-1">
        <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-[#dfe5d8] bg-white/70 p-4 sticky top-[57px] h-[calc(100vh-57px)] overflow-y-auto">
          <div className="space-y-6">
            <nav className="space-y-1" aria-label="Navigation Histoires">
              <Link
                href="/histoires"
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                  pathname === "/histoires" && !activeTheme
                    ? "bg-[#00a86b]/15 text-[#008b58]"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Compass size={16} /> Découvrir
              </Link>
              <button
                type="button"
                onClick={handleDiscover}
                disabled={discovering}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-emerald-50 hover:text-[#008b58] transition"
              >
                <Shuffle size={16} className="text-[#00a86b]" />
                {discovering ? "Sélection..." : "Me surprendre"}
              </button>
              <Link
                href="/histoires#series"
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
              >
                <Layers3 size={16} /> Séries à épisodes
              </Link>
            </nav>

            <div>
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Thèmes populaires
              </p>
              <div className="mt-2 space-y-1">
                {SIDEBAR_THEMES.map((theme) => {
                  const isActive = activeTheme === theme;
                  return onSelectTheme ? (
                    <button
                      key={theme}
                      type="button"
                      onClick={() => onSelectTheme(isActive ? "" : theme)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        isActive
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                      }`}
                    >
                      <span>{THEME_LABELS[theme]}</span>
                    </button>
                  ) : (
                    <Link
                      key={theme}
                      href={`/histoires?theme=${encodeURIComponent(theme)}`}
                      className="flex items-center rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-950 transition"
                    >
                      {THEME_LABELS[theme]}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Passerelle discrète vers KORYXA Formation */}
          <div className="mt-6 rounded-2xl border border-[#dfe5d8] bg-[#faf9f5] p-3.5">
            <p className="text-[11px] font-extrabold text-slate-900 flex items-center gap-1.5">
              <GraduationCap size={14} className="text-[#00a86b]" /> KORYXA Formation
            </p>
            <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
              Envie d&apos;apprendre Python, Excel ou la Data gratuitement ?
            </p>
            <div className="mt-2.5 flex flex-col gap-1.5">
              <Link
                href="/formation-gratuite"
                className="inline-flex items-center justify-center rounded-lg bg-[#00a86b] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#008b58] transition"
              >
                Essai gratuit (0 FCFA)
              </Link>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#008b58]"
              >
                <BookOpen size={12} /> Voir le catalogue
              </Link>
            </div>
          </div>
        </aside>

        <main className="flex-1 min-w-0 px-4 py-6 sm:px-6 sm:py-8 pb-24 md:pb-12">
          {children}
        </main>
      </div>
    </div>
  );
}
