"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, Code2, Copy, Search } from "lucide-react";
import {
  PYTHON_LIBRARIES,
  type PythonLibraryId,
  type PythonLibrarySpec,
} from "@/lib/pythonLibrariesData";

const STORAGE_KEY = "koryxa_python_mastered_fns_v1";

export default function PythonReferenceExplorer({
  libraryIds,
  compact = false,
}: {
  libraryIds?: PythonLibraryId[];
  compact?: boolean;
}) {
  const libraries: PythonLibrarySpec[] = useMemo(() => {
    if (!libraryIds || libraryIds.length === 0) return PYTHON_LIBRARIES;
    const set = new Set(libraryIds);
    return PYTHON_LIBRARIES.filter((lib) => set.has(lib.id));
  }, [libraryIds]);

  const [activeLibId, setActiveLibId] = useState<PythonLibraryId | "all">(
    libraries.length === 1 ? libraries[0].id : libraries[0]?.id || "numpy",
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

  const progressPct = totalFnCount > 0 ? Math.round((masteredCount / totalFnCount) * 100) : 0;

  const cleanQ = query.trim().toLowerCase();
  const visibleLibraries = useMemo(() => {
    const base =
      cleanQ || activeLibId === "all"
        ? libraries
        : libraries.filter((lib) => lib.id === activeLibId);
    if (!cleanQ) return base;
    return base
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
  }, [libraries, activeLibId, cleanQ]);

  return (
    <div className="space-y-5">
      {/* Barre de progression & Recherche */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#008b58]">
              Ta progression personnelle (sauvegardée dans le navigateur)
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-[#0B2545]">
              {masteredCount} / {totalFnCount} fonctions maîtrisées ({progressPct} %)
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Chercher une fonction (ex. groupby, ttest)..."
              className="w-full rounded-full border border-slate-200 bg-[#F4F7FA] pl-10 pr-4 py-2 text-xs font-medium text-[#0B2545] placeholder:text-slate-400 focus:border-[#00a86b] focus:bg-white focus:outline-none transition"
            />
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#0B2545] to-[#00a86b] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Onglets bibliothèques */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {libraries.map((lib) => {
            const libDone = lib.functions.filter((f) => mastered.has(f.id)).length;
            const active = !cleanQ && activeLibId === lib.id;
            return (
              <button
                key={lib.id}
                type="button"
                onClick={() => {
                  setQuery("");
                  setActiveLibId(lib.id);
                }}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? "bg-[#0B2545] text-white shadow-xs"
                    : "border border-slate-200 bg-[#F4F7FA] text-slate-700 hover:border-[#00a86b] hover:text-[#008b58]"
                }`}
              >
                <span>{lib.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    active ? "bg-white/20 text-emerald-200" : "bg-white text-slate-500"
                  }`}
                >
                  {libDone}/{lib.functions.length}
                </span>
              </button>
            );
          })}
          {libraries.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveLibId("all");
              }}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                !cleanQ && activeLibId === "all"
                  ? "bg-[#00a86b] text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-[#00a86b]"
              }`}
            >
              Tout voir ({totalFnCount})
            </button>
          )}
        </div>
      </div>

      {/* Cartes par bibliothèque */}
      {visibleLibraries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center">
          <p className="text-sm font-bold text-[#0B2545]">Aucune fonction trouvée pour « {query} ».</p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-3 rounded-full bg-[#0B2545] px-4 py-1.5 text-xs font-bold text-white"
          >
            Réinitialiser la recherche
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleLibraries.map((lib) => (
            <section
              key={lib.id}
              className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs"
            >
              {/* En-tête de la bibliothèque */}
              <div
                className={`bg-gradient-to-r ${lib.accentGradient} px-5 py-4 sm:px-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-serif text-xl sm:text-2xl font-black text-white">
                      {lib.name}
                    </h2>
                    <code className="rounded-lg bg-black/25 px-2.5 py-0.5 text-[11px] font-mono text-emerald-200">
                      {lib.importLine}
                    </code>
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-white/90">{lib.tagline}</p>
                </div>

                {!compact && lib.recommendedCourse && (
                  <Link
                    href={lib.recommendedCourse.href}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#0B2545] shadow-sm hover:bg-emerald-50 transition w-fit"
                  >
                    <span>{lib.recommendedCourse.label}</span>
                    <ArrowRight size={13} className="text-[#00a86b]" />
                  </Link>
                )}
              </div>

              {/* Grille des 20 fonctions */}
              <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                {lib.functions.map((fn, idx) => {
                  const isDone = mastered.has(fn.id);
                  return (
                    <div
                      key={fn.id}
                      className={`rounded-2xl border p-3.5 sm:p-4 transition flex flex-col justify-between gap-2.5 ${
                        isDone
                          ? "border-emerald-300 bg-emerald-50/40"
                          : "border-slate-200/80 bg-[#F4F7FA]/60 hover:border-[#00a86b]/50 hover:bg-white"
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[10px] font-extrabold text-slate-400 tabular-nums">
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

                        <p className="mt-2 text-xs text-slate-700 leading-relaxed">{fn.summary}</p>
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
            </section>
          ))}
        </div>
      )}

      {!compact && (
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00a86b]/15 text-[#008b58]">
              <Code2 size={20} />
            </span>
            <div>
              <p className="text-sm font-extrabold text-[#0B2545]">
                Prêt(e) à pratiquer ces fonctions directement dans ton navigateur ?
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Démarre gratuitement notre Starter Pack Data &amp; Python (10 modules interactifs) ou explore nos formations certifiantes.
              </p>
            </div>
          </div>
          <Link
            href="/formation-gratuite"
            className="shrink-0 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-[#00a86b] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#008b58] transition"
          >
            Pratiquer gratuitement <ArrowRight size={14} />
          </Link>
        </div>
      )}
    </div>
  );
}
