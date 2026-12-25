"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, CheckCircle2, Code2, Copy, Search } from "lucide-react";
import {
  PYTHON_LIBRARIES,
  type PythonLibraryId,
  type PythonLibrarySpec,
} from "@/lib/pythonLibrariesData";

const STORAGE_KEY = "koryxa_python_mastered_fns_v1";

export default function PythonReferenceExplorer({
  libraryIds,
  compact = false,
  showHero = false,
}: {
  libraryIds?: PythonLibraryId[];
  compact?: boolean;
  showHero?: boolean;
}) {
  const libraries: PythonLibrarySpec[] = useMemo(() => {
    if (!libraryIds || libraryIds.length === 0) return PYTHON_LIBRARIES;
    const set = new Set(libraryIds);
    return PYTHON_LIBRARIES.filter((lib) => set.has(lib.id));
  }, [libraryIds]);

  const [activeLibId, setActiveLibId] = useState<PythonLibraryId>(
    libraries[0]?.id || "numpy",
  );
  const [query, setQuery] = useState("");
  const [mastered, setMastered] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setMastered(new Set(parsed.map(String)));
      }
    } catch {
      // ignore
    }
  }, []);

  function toggleMastered(fnId: string) {
    setMastered((prev) => {
      const next = new Set(prev);
      if (next.has(fnId)) next.delete(fnId);
      else next.add(fnId);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  }

  async function handleCopyCode(id: string, code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // ignore
    }
  }

  const totalFnCount = useMemo(
    () => libraries.reduce((acc, lib) => acc + lib.functions.length, 0),
    [libraries],
  );
  const masteredCount = useMemo(() => {
    let count = 0;
    for (const lib of libraries) {
      for (const fn of lib.functions) {
        if (mastered.has(fn.id)) count += 1;
      }
    }
    return count;
  }, [libraries, mastered]);

  const cleanQ = query.trim().toLowerCase();
  const activeIndex = Math.max(
    0,
    libraries.findIndex((l) => l.id === activeLibId),
  );
  const activeLib = libraries[activeIndex] || libraries[0];

  const displayedLibraries = useMemo(() => {
    if (!cleanQ) return activeLib ? [activeLib] : [];
    return libraries
      .map((lib) => ({
        ...lib,
        functions: lib.functions.filter(
          (fn) =>
            fn.name.toLowerCase().includes(cleanQ) ||
            fn.summary.toLowerCase().includes(cleanQ) ||
            fn.example.toLowerCase().includes(cleanQ) ||
            lib.name.toLowerCase().includes(cleanQ),
        ),
      }))
      .filter((lib) => lib.functions.length > 0);
  }, [libraries, activeLib, cleanQ]);

  const pillsNav = (
    <div className="flex flex-wrap items-center justify-center gap-2.5 max-w-3xl mx-auto">
      {libraries.map((lib, index) => {
        const isActive = !cleanQ && lib.id === activeLib?.id;
        return (
          <button
            key={lib.id}
            type="button"
            onClick={() => {
              setQuery("");
              setActiveLibId(lib.id);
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
              {index + 1}
            </span>
            <span>{lib.name}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div>
      {/* Hero centré épuré (identique à /formation-gratuite) */}
      {showHero ? (
        <section className="border-b border-slate-200/80 bg-white pt-10 pb-12 sm:pt-14 sm:pb-14">
          <div className="kx-container max-w-4xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-4 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#008b58]">
              Mémento Python complet en {libraries.length} bibliothèques · {totalFnCount} fonctions · 0 FCFA
            </span>

            <h1 className="mt-5 text-3xl sm:text-5xl font-black tracking-tight text-[#0B2545] leading-[1.12]">
              Les 160 fonctions Python :
              <br />
              Data, Statistiques, ML &amp; IA
            </h1>

            <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl mx-auto">
              Pas de PDF statique à oublier dans un dossier. Explore les 8 bibliothèques indispensables, copie les exemples prêts à l’emploi et coche chaque fonction maîtrisée directement sur KORYXA.
            </p>

            <div className="mt-8">{pillsNav}</div>
          </div>
        </section>
      ) : (
        <div className="mb-6">{pillsNav}</div>
      )}

      {/* Carte principale blanche épurée (identique à la carte Module de /formation-gratuite) */}
      <div className={showHero ? "kx-container max-w-4xl pt-8 sm:pt-10 space-y-6" : "space-y-6"}>
        {/* Barre compacte Recherche + Progression */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher parmi les 160 fonctions (ex. groupby, ttest)..."
              className="w-full rounded-full border border-slate-200/90 bg-white pl-10 pr-4 py-2.5 text-xs font-medium text-[#0B2545] placeholder:text-slate-400 shadow-2xs focus:border-[#00a86b] focus:outline-none transition"
            />
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-2xs w-fit">
            <CheckCircle2 size={14} className="text-[#00a86b]" />
            <span>
              {masteredCount} / {totalFnCount} maîtrisées
            </span>
          </div>
        </div>

        {displayedLibraries.length === 0 ? (
          <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center shadow-xs">
            <p className="text-sm font-bold text-[#0B2545]">Aucune fonction trouvée pour « {query} ».</p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mt-3 rounded-full bg-[#0B2545] px-5 py-2 text-xs font-bold text-white"
            >
              Réinitialiser
            </button>
          </div>
        ) : (
          displayedLibraries.map((lib) => {
            const libIdx = libraries.findIndex((l) => l.id === lib.id) + 1;
            const libDone = lib.functions.filter((f) => mastered.has(f.id)).length;
            return (
              <section
                key={lib.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-8 shadow-xs space-y-6"
              >
                {/* En-tête doux style /formation-gratuite */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-[11px] font-bold text-[#008b58]">
                        Bibliothèque {libIdx} / {libraries.length} · {lib.name}
                      </span>
                      <code className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-[11px] font-mono font-bold text-slate-700">
                        {lib.importLine}
                      </code>
                    </div>
                    <h2 className="mt-2.5 text-2xl sm:text-3xl font-black tracking-tight text-[#0B2545]">
                      {libIdx}. {lib.name}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">{lib.tagline}</p>
                  </div>

                  <div className="flex flex-col sm:items-end gap-2 shrink-0">
                    <span className="text-xs font-semibold text-slate-400">
                      {libDone} / {lib.functions.length} fonctions cochées
                    </span>
                    {!compact && lib.recommendedCourse && (
                      <Link
                        href={lib.recommendedCourse.href}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F4F7FA] px-4 py-1.5 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] hover:text-[#008b58] transition"
                      >
                        <span>{lib.recommendedCourse.label}</span>
                        <ArrowRight size={13} />
                      </Link>
                    )}
                  </div>
                </div>

                {/* Liste aérée des 20 fonctions en 2 colonnes */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {lib.functions.map((fn, idx) => {
                    const isDone = mastered.has(fn.id);
                    return (
                      <div
                        key={fn.id}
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
                              <code className="truncate rounded-md bg-[#0B2545] px-2 py-0.5 text-xs font-bold text-emerald-300">
                                {fn.name}
                              </code>
                            </div>

                            <button
                              type="button"
                              onClick={() => toggleMastered(fn.id)}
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

                          <p className="mt-2 text-xs text-slate-600 leading-relaxed">{fn.summary}</p>
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-900 px-3 py-2 text-[11px] font-mono text-slate-100">
                          <code className="overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            {fn.example}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(fn.id, fn.example)}
                            title="Copier l'exemple"
                            className="shrink-0 inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[10px] font-sans font-bold text-emerald-300 hover:bg-white/20 transition"
                          >
                            {copiedId === fn.id ? <Check size={11} /> : <Copy size={11} />}
                            {copiedId === fn.id ? "Copié" : "Copier"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Navigation Précédente / Suivante en bas de carte */}
                {!cleanQ && libraries.length > 1 && (
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    {activeIndex > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveLibId(libraries[activeIndex - 1].id);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:border-[#00a86b] hover:text-[#008b58] transition"
                      >
                        ← {libraries[activeIndex - 1].name}
                      </button>
                    ) : (
                      <span />
                    )}
                    {activeIndex < libraries.length - 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveLibId(libraries[activeIndex + 1].id);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#00a86b] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#008b58] transition"
                      >
                        Suivant : {libraries[activeIndex + 1].name} <ArrowRight size={13} />
                      </button>
                    )}
                  </div>
                )}
              </section>
            );
          })
        )}

        {!compact && (
          <div className="rounded-3xl border border-emerald-200/80 bg-white p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#008b58]">
                <BookOpen size={19} />
              </span>
              <div>
                <p className="text-sm font-extrabold text-[#0B2545]">
                  Envie de pratiquer Python dans ton navigateur ?
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Lance le Starter Pack gratuit (10 modules interactifs) ou découvre notre livre sur la statistique appliquée à l’entreprise.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Link
                href="/formation-gratuite"
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-[#00a86b] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#008b58] transition"
              >
                <Code2 size={14} /> Starter Pack gratuit
              </Link>
              <Link
                href="/livres/statistique-appliquee-entreprise"
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-[#F4F7FA] px-4 py-2 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] transition"
              >
                Livre Statistique →
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
