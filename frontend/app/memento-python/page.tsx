"use client";

import Link from "next/link";
import { ArrowLeft, BookOpen, Code2, GraduationCap } from "lucide-react";
import KoryxaUserNav from "@/components/auth/KoryxaUserNav";
import Footer from "@/components/layout/Footer";
import PythonReferenceExplorer from "@/components/python/PythonReferenceExplorer";

export default function MementoPythonPage() {
  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2545] flex flex-col antialiased">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="kx-container flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#00a86b] hover:text-[#008b58] transition"
            >
              <ArrowLeft size={14} /> Catalogue
            </Link>
            <div className="hidden sm:flex flex-col">
              <span className="font-serif text-base font-black tracking-tight text-[#0B2545] leading-none">
                KORYXA
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#008b58] leading-tight">
                Mémento Python Interactif
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/formation-gratuite"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-[#008b58] hover:bg-[#00a86b] hover:text-white transition"
            >
              <GraduationCap size={14} /> Starter Pack gratuit
            </Link>
            <KoryxaUserNav />
            <KoryxaUserNav variant="mobileHeader" />
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-12">
        {/* Hero */}
        <section className="border-b border-slate-200/80 bg-white py-8 sm:py-12">
          <div className="kx-container max-w-5xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#008b58]">
              <Code2 size={13} /> Accès libre sur la plateforme · 100 % gratuit
            </div>
            <h1 className="mt-3.5 font-serif text-2xl sm:text-4xl font-black tracking-tight text-[#0B2545] leading-tight">
              Les 160 fonctions Python indispensables pour la Data, les Statistiques, le ML &amp; l’IA
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
              Maîtrise étape par étape les 8 bibliothèques clés (<strong className="text-[#0B2545]">NumPy, Pandas, Matplotlib, Seaborn, SciPy, Statsmodels, Scikit-learn et TensorFlow</strong>) avec des explications simples en français, des exemples prêts à copier et ton suivi de progression intégré.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-bold">
              <Link
                href="/livres/statistique-appliquee-entreprise"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F4F7FA] px-3.5 py-1.5 text-[#0B2545] hover:border-[#00a86b] hover:text-[#008b58] transition"
              >
                <BookOpen size={13} className="text-[#008b58]" /> Comprendre les maths derrière SciPy &amp; Statsmodels (Livre KORYXA)
              </Link>
            </div>
          </div>
        </section>

        {/* Explorateur interactif */}
        <section className="kx-container max-w-5xl pt-7 sm:pt-10">
          <PythonReferenceExplorer />
        </section>
      </main>

      <Footer />
    </div>
  );
}
