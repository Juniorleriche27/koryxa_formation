"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, Code2, Copy, Search } from "lucide-react";
import Footer from "@/components/layout/Footer";
import type { MementoSection } from "@/lib/mementoDataAnalyst";

export default function MementoExplorer({
  storageKey,
  headerBadge,
  heroBadge,
  heroTitleLine1,
  heroTitleLine2,
  heroSubtitle,
  searchPlaceholder,
  sections,
  ctaTitle,
  ctaSubtitle,
  ctaPrimary,
  ctaSecondary,
}: {
  storageKey: string;
  headerBadge: string;
  heroBadge: string;
  heroTitleLine1: string;
  heroTitleLine2: string;
  heroSubtitle: string;
  searchPlaceholder: string;
  sections: MementoSection[];
  ctaTitle: string;
  ctaSubtitle: string;
  ctaPrimary: { label: string; href: string };
  ctaSecondary?: { label: string; href: string };
}) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id || "");
  const [query, setQuery] = useState("");
  const [mastered, setMastered] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setMastered(new Set(parsed.map(String)));
      }
    } catch {
      // ignore
    }
  }, [storageKey]);

  function toggleMastered(itemId: string) {
    setMastered((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  }

  async function handleCopy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1800);
    } catch {
      // ignore
    }
  }

  const totalCount = useMemo(
    () => sections.reduce((acc, s) => acc + s.items.length, 0),
    [sections],
  );
  const masteredCount = useMemo(() => {
    let n = 0;
    for (const s of sections) {
      for (const it of s.items) {
        if (mastered.has(it.id)) n += 1;
      }
    }
    return n;
  }, [sections, mastered]);

  const cleanQ = query.trim().toLowerCase();
  const activeIndex = Math.max(
    0,
    sections.findIndex((s) => s.id === activeId),
  );
  const activeSection = sections[activeIndex] || sections[0];

  const displayedSections = useMemo(() => {
    if (!cleanQ) return activeSection ? [activeSection] : [];
    return sections
      .map((s) => ({
        ...s,
        items: s.items.filter(
          (it) =>
            it.name.toLowerCase().includes(cleanQ) ||
            it.summary.toLowerCase().includes(cleanQ) ||
            it.example.toLowerCase().includes(cleanQ) ||
            s.name.toLowerCase().includes(cleanQ),
        ),
      }))
      .filter((s) => s.items.length > 0);
  }, [sections, activeSection, cleanQ]);

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2545] flex flex-col antialiased">
      {/* Header épuré */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="kx-container flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 transition hover:opacity-90">
            <span className="flex h-8 w-8 overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
              <Image
                src="/assets/brand/koryxa-formation-logo.webp"
                alt="KORYXA"
                width={32}
                height={32}
                className="h-full w-full object-contain"
              />
            </span>
            <div className="flex flex-col leading-none">
              <span className="text-base font-black tracking-tight text-[#0B2545]">
                KORY<span className="text-[#00a86b]">XA</span>
              </span>
              <span className="text-[10px] font-semibold text-slate-500">Pôle Formation</span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-[#008b58]">
              <Code2 size={13} /> {headerBadge}
            </span>
            <Link
              href="/mementos"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-[#008b58] transition"
            >
              <ArrowLeft size={14} /> Tous les mémentos
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-14">
        {/* Hero centré épuré */}
        <section className="border-b border-slate-200/80 bg-white pt-10 pb-12 sm:pt-14 sm:pb-14">
          <div className="kx-container max-w-4xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-4 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#008b58]">
              {heroBadge}
            </span>

            <h1 className="mt-5 text-3xl sm:text-5xl font-black tracking-tight text-[#0B2545] leading-[1.12]">
              {heroTitleLine1}
              <br />
              {heroTitleLine2}
            </h1>

            <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl mx-auto">
              {heroSubtitle}
            </p>

            {/* Pilules numérotées centrées */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5 max-w-3xl mx-auto">
              {sections.map((sec, idx) => {
                const isActive = !cleanQ && sec.id === activeSection?.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setActiveId(sec.id);
                    }}
                    className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs sm:text-sm font-bold transition-all ${
                      isActive
                        ? "bg-[#00a86b] text-white shadow-[0_6px_18px_rgba(0,168,107,0.32)]"
                        : "bg-slate-100/90 text-slate-700 hover:bg-slate-200/70 hover:text-[#0B2545]"
                    }`}
                  >
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-extrabold ${
                        isActive ? "bg-white/20 text-white" : "bg-white text-slate-500"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span>{sec.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Contenu principal */}
        <div className="kx-container max-w-4xl pt-8 sm:pt-10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full rounded-full border border-slate-200/90 bg-white pl-10 pr-4 py-2.5 text-xs font-medium text-[#0B2545] placeholder:text-slate-400 shadow-2xs focus:border-[#00a86b] focus:outline-none transition"
              />
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-2xs w-fit">
              <CheckCircle2 size={14} className="text-[#00a86b]" />
              <span>
                {masteredCount} / {totalCount} maîtrisées
              </span>
            </div>
          </div>

          {displayedSections.length === 0 ? (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center shadow-xs">
              <p className="text-sm font-bold text-[#0B2545]">Aucun résultat pour « {query} ».</p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-3 rounded-full bg-[#0B2545] px-5 py-2 text-xs font-bold text-white"
              >
                Réinitialiser
              </button>
            </div>
          ) : (
            displayedSections.map((sec) => {
              const secIdx = sections.findIndex((s) => s.id === sec.id) + 1;
              const secDone = sec.items.filter((i) => mastered.has(i.id)).length;
              return (
                <section
                  key={sec.id}
                  className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-8 shadow-xs space-y-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-[11px] font-bold text-[#008b58]">
                          Étape {secIdx} / {sections.length} · {sec.name}
                        </span>
                        <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                          {sec.badgeCode}
                        </span>
                      </div>
                      <h2 className="mt-2.5 text-2xl sm:text-3xl font-black tracking-tight text-[#0B2545]">
                        {secIdx}. {sec.name}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600">{sec.tagline}</p>
                    </div>

                    <div className="flex flex-col sm:items-end gap-2 shrink-0">
                      <span className="text-xs font-semibold text-slate-400">
                        {secDone} / {sec.items.length} notions cochées
                      </span>
                      {sec.recommendedLink && (
                        <Link
                          href={sec.recommendedLink.href}
                          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F4F7FA] px-4 py-1.5 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] hover:text-[#008b58] transition"
                        >
                          <span>{sec.recommendedLink.label}</span>
                          <ArrowRight size={13} />
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {sec.items.map((item, idx) => {
                      const isDone = mastered.has(item.id);
                      return (
                        <div
                          key={item.id}
                          className={`rounded-2xl border p-4 transition flex flex-col justify-between gap-3 ${
                            isDone
                              ? "border-emerald-300 bg-emerald-50/40"
                              : "border-slate-200/80 bg-[#F8FAFC] hover:border-[#00a86b]/50 hover:bg-white"
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                                  {String(idx + 1).padStart(2, "0")}
                                </span>
                                <span className="font-extrabold text-sm text-[#0B2545] leading-snug">
                                  {item.name}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => toggleMastered(item.id)}
                                className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                                  isDone
                                    ? "bg-[#00a86b] text-white"
                                    : "border border-slate-200 bg-white text-slate-600 hover:border-[#00a86b] hover:text-[#008b58]"
                                }`}
                              >
                                <CheckCircle2 size={11} />
                                {isDone ? "Maîtrisé" : "Je maîtrise"}
                              </button>
                            </div>

                            <p className="mt-2 text-xs text-slate-600 leading-relaxed">{item.summary}</p>
                          </div>

                          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-900 px-3 py-2 text-[11px] font-mono text-slate-100">
                            <code className="overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                              {item.example}
                            </code>
                            <button
                              type="button"
                              onClick={() => handleCopy(item.id, item.example)}
                              title="Copier"
                              className="shrink-0 inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[10px] font-sans font-bold text-emerald-300 hover:bg-white/20 transition"
                            >
                              {copiedId === item.id ? <Check size={11} /> : <Copy size={11} />}
                              {copiedId === item.id ? "Copié" : "Copier"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {!cleanQ && sections.length > 1 && (
                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      {activeIndex > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveId(sections[activeIndex - 1].id);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:border-[#00a86b] hover:text-[#008b58] transition"
                        >
                          ← {sections[activeIndex - 1].name}
                        </button>
                      ) : (
                        <span />
                      )}
                      {activeIndex < sections.length - 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveId(sections[activeIndex + 1].id);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#00a86b] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#008b58] transition"
                        >
                          Suivant : {sections[activeIndex + 1].name} <ArrowRight size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </section>
              );
            })
          )}

          {/* Passerelle vers la formation / le livre */}
          <div className="rounded-3xl border border-emerald-200/80 bg-white p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#008b58]">
                <BookOpen size={19} />
              </span>
              <div>
                <p className="text-sm font-extrabold text-[#0B2545]">{ctaTitle}</p>
                <p className="mt-0.5 text-xs text-slate-600">{ctaSubtitle}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Link
                href={ctaPrimary.href}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-[#00a86b] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#008b58] transition"
              >
                {ctaPrimary.label} <ArrowRight size={13} />
              </Link>
              {ctaSecondary && (
                <Link
                  href={ctaSecondary.href}
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-[#F4F7FA] px-4 py-2 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] transition"
                >
                  {ctaSecondary.label}
                </Link>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
