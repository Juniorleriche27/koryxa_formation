"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  LockKeyhole,
  Smartphone,
} from "lucide-react";
import { booksAPI, type BookCatalogItem } from "@/lib/api";
import { BOOKS_FALLBACK_CATALOG, formatBookStatsLabel } from "@/lib/booksCatalog";
import { formatUsd } from "@/lib/pricing";
import KoryxaUserNav from "@/components/auth/KoryxaUserNav";
import Footer from "@/components/layout/Footer";

export default function BooksCatalogPage() {
  const [books, setBooks] = useState<BookCatalogItem[]>(BOOKS_FALLBACK_CATALOG);
  const [ownedSlugs, setOwnedSlugs] = useState<string[]>([]);

  useEffect(() => {
    booksAPI
      .listBooks()
      .then(({ data }) => {
        if (Array.isArray(data?.books) && data.books.length > 0) {
          setBooks(data.books);
        }
      })
      .catch(() => undefined);

    booksAPI
      .getMyLibrary()
      .then(({ data }) => {
        if (Array.isArray(data?.books)) {
          setOwnedSlugs(data.books.map((b) => b.slug));
        }
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2545] flex flex-col antialiased">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="kx-container flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#00A86B] hover:text-[#008B58]"
            >
              <ArrowLeft size={14} /> Catalogue
            </Link>
            <Link href="/" className="hidden sm:flex items-center gap-2">
              <span className="flex h-8 w-8 overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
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
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#008B58]">
                  Librairie &amp; Éditions
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#00A86B] hover:text-[#008B58]"
            >
              Mon Espace
            </Link>
            <KoryxaUserNav />
            <KoryxaUserNav variant="mobileHeader" />
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-12">
        {/* Hero Librairie */}
        <section className="border-b border-slate-200/80 bg-gradient-to-br from-[#0B2545] via-[#103866] to-[#008b58] text-white py-10 sm:py-14">
          <div className="kx-container">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
              <BookOpen size={13} /> Éditions KORYXA · Ouvrages pratiques
            </span>
            <h1 className="mt-3 text-3xl sm:text-4xl font-black tracking-tight leading-tight max-w-3xl">
              La Librairie KORYXA
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
              Des livres clairs, structurés et concrets pour comprendre la Data, les statistiques, l&apos;IA et les métiers numériques — livrés immédiatement en PDF téléchargeable et édition interactive.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-emerald-100">
              <span className="inline-flex items-center gap-1.5">
                <Smartphone size={14} /> Mobile Money &amp; CB
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Download size={14} /> Téléchargement immédiat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <LockKeyhole size={14} /> Accès à vie dans Mon Espace
              </span>
            </div>
          </div>
        </section>

        {/* Grille des livres */}
        <section className="kx-container py-8 sm:py-12 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2545]">
                Ouvrages disponibles ({books.length})
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Chaque ouvrage inclut des explications accessibles, des cas réels et des exercices corrigés.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] hover:text-[#008b58] transition"
            >
              Voir aussi nos 8 formations <ArrowRight size={13} />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {books.map((book) => {
              const isOwned = ownedSlugs.includes(book.slug);
              const pricing = book.pricing;
              return (
                <article
                  key={book.slug}
                  className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(11,37,69,0.06)] transition hover:-translate-y-0.5 hover:shadow-lg"
                >
                  <div>
                    {/* Couverture */}
                    <Link
                      href={`/livres/${encodeURIComponent(book.slug)}`}
                      className="relative block bg-[#FAF8F4] border-b border-slate-100 p-5 flex items-center justify-center"
                    >
                      <span className="absolute top-3 left-3 rounded-full bg-[#0B2545] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                        {book.category || "Éditions KORYXA"}
                      </span>
                      {isOwned ? (
                        <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-extrabold text-white shadow-xs">
                          <CheckCircle2 size={12} /> Débloqué
                        </span>
                      ) : pricing.is_launch_active ? (
                        <span className="absolute top-3 right-3 rounded-full bg-[#00a86b] px-2.5 py-1 text-[10px] font-extrabold text-white shadow-xs">
                          Prix lancement
                        </span>
                      ) : null}

                      <img
                        src={book.cover_url}
                        alt={`Couverture — ${book.title}`}
                        className="h-56 w-auto rounded-xl border border-slate-200/80 shadow-md object-contain transition group-hover:scale-[1.02]"
                      />
                    </Link>

                    {/* Contenu */}
                    <div className="p-5 pb-4">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#008b58]">
                        <span className="inline-flex items-center gap-1">
                          <FileText size={12} /> {book.badge || "PDF téléchargeable"}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-500">
                          {formatBookStatsLabel(book)}
                        </span>
                      </div>

                      <Link href={`/livres/${encodeURIComponent(book.slug)}`}>
                        <h3 className="mt-2 text-lg font-extrabold text-[#0B2545] leading-snug group-hover:text-[#008b58] transition-colors">
                          {book.title}
                        </h3>
                      </Link>
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed line-clamp-3">
                        {book.short_description}
                      </p>
                    </div>
                  </div>

                  {/* Prix & CTA */}
                  <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-3">
                    {isOwned ? (
                      <div className="flex items-center gap-2">
                        {book.has_interactive !== false ? (
                          <Link
                            href={`/livres/${encodeURIComponent(book.slug)}/lire`}
                            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#00a86b] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#008b58] transition"
                          >
                            <BookOpen size={14} /> Lire en ligne
                          </Link>
                        ) : (
                          <Link
                            href={`/livres/${encodeURIComponent(book.slug)}`}
                            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#00a86b] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#008b58] transition"
                          >
                            <Download size={14} /> Accéder aux PDF
                          </Link>
                        )}
                        <a
                          href={`/api/books/${encodeURIComponent(book.slug)}/pdf`}
                          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-4 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] transition"
                        >
                          <Download size={14} /> {book.downloads && book.downloads.length > 1 ? "ZIP" : "PDF"}
                        </a>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex items-baseline gap-2">
                            <span className="text-xl font-black text-[#0B2545] whitespace-nowrap">
                              {pricing.current_price.toLocaleString("fr-FR")} FCFA
                            </span>
                            {pricing.is_launch_active && pricing.regular_price > pricing.current_price && (
                              <span className="text-xs font-bold text-slate-400 line-through whitespace-nowrap">
                                {pricing.regular_price.toLocaleString("fr-FR")} F
                              </span>
                            )}
                          </div>
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-[#008b58] whitespace-nowrap">
                            ≈ {formatUsd(pricing.current_price)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Link
                            href={`/livres/${encodeURIComponent(book.slug)}`}
                            className="inline-flex h-10 items-center justify-center rounded-full border border-slate-200 px-4 text-xs font-bold text-slate-700 hover:border-[#0B2545] hover:text-[#0B2545] transition shrink-0"
                          >
                            Aperçu
                          </Link>
                          <Link
                            href={`/checkout?book=${encodeURIComponent(book.slug)}`}
                            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#00a86b] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#008b58] transition whitespace-nowrap"
                          >
                            Acheter <ArrowRight size={14} />
                          </Link>
                        </div>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Barre de réassurance */}
          <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#008b58]">
                <Award size={20} />
              </span>
              <div>
                <p className="text-sm font-extrabold text-[#0B2545]">
                  Envie d&apos;aller plus loin avec la pratique guidée ?
                </p>
                <p className="text-xs text-slate-600">
                  Nos formations interactives complètent les ouvrages avec projets réels, labo intégré et certificat vérifiable.
                </p>
              </div>
            </div>
            <Link
              href="/?tab=packs"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#0B2545] px-5 text-xs font-bold text-white hover:bg-[#00a86b] transition shrink-0"
            >
              Découvrir les Packs -50% <ArrowRight size={14} />
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
