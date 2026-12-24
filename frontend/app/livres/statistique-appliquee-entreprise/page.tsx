"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileText,
  MonitorPlay,
  ShieldCheck,
} from "lucide-react";
import { booksAPI, type BookCatalogItem, type BookPreviewData } from "@/lib/api";
import { formatUsd } from "@/lib/pricing";
import KoryxaUserNav from "@/components/auth/KoryxaUserNav";
import Footer from "@/components/layout/Footer";

const BOOK_SLUG = "statistique-appliquee-entreprise";

const FALLBACK_BOOK: BookCatalogItem = {
  slug: BOOK_SLUG,
  title: "La statistique appliquée à l’entreprise",
  author: "KORYXA",
  short_description:
    "20 chapitres expliqués simplement, des applications concrètes et des exercices corrigés pour comprendre et utiliser la statistique dans l’entreprise.",
  cover_url: "/assets/books/statistique-entreprise-cover.png",
  pages_count: 80,
  chapters_count: 20,
  parts_count: 5,
  formats: [
    {
      id: "pdf",
      label: "PDF téléchargeable",
      description:
        "80 pages mises en page, 20 chapitres, graphiques vectoriels, exercices et corrigés.",
    },
    {
      id: "interactive",
      label: "Édition interactive dans la plateforme",
      description:
        "Lecture web confortable, 4 simulateurs interactifs, étapes progressives et corrigés masquables.",
    },
  ],
  pricing: {
    current_price: 2000,
    launch_price: 2000,
    regular_price: 7500,
    currency: "XOF",
    is_launch_active: true,
    pricing_tier: "launch",
    launch_starts_at: "2026-12-24T00:00:00+00:00",
    launch_ends_at: "2027-01-07T23:59:59+00:00",
    announcement: "Prix de lancement : 2 000 FCFA pendant deux semaines. Ensuite : 7 500 FCFA.",
  },
};

function formatDateFr(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export default function BookProductPage() {
  const [book, setBook] = useState<BookCatalogItem>(FALLBACK_BOOK);
  const [preview, setPreview] = useState<BookPreviewData | null>(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(true);

  useEffect(() => {
    booksAPI
      .getBook(BOOK_SLUG)
      .then(({ data }) => {
        if (data?.slug) setBook(data);
      })
      .catch(() => undefined);

    booksAPI
      .getPreview(BOOK_SLUG)
      .then(({ data }) => {
        if (data?.slug) setPreview(data);
      })
      .catch(() => undefined);

    booksAPI
      .getAccess(BOOK_SLUG)
      .then(({ data }) => {
        setHasAccess(Boolean(data?.has_access));
      })
      .catch(() => undefined);
  }, []);

  const pricing = book.pricing;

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
            <div className="hidden sm:flex flex-col">
              <span className="font-serif text-base font-black tracking-tight text-[#0B2545] leading-none">
                KORYXA
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#008B58] leading-tight">
                Éditions & Ouvrages
              </span>
            </div>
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

      <main className="flex-1">
        {/* Hero Produit Livre */}
        <section className="border-b border-slate-200/80 bg-white py-10 sm:py-14">
          <div className="kx-container">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
              {/* Couverture */}
              <div className="lg:col-span-5 flex justify-center">
                <div className="w-full max-w-[440px] overflow-hidden rounded-2xl border border-slate-200/90 bg-[#FAF8F4] shadow-lg">
                  <img
                    src={book.cover_url}
                    alt={`Couverture du livre ${book.title} — ${book.author}`}
                    className="w-full h-auto block object-cover"
                  />
                </div>
              </div>

              {/* Détails & Prix */}
              <div className="lg:col-span-7 flex flex-col gap-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B2545] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                    <BookOpen size={13} /> Ouvrage numérique · PDF + Édition interactive
                  </span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-[#008B58]">
                    {book.chapters_count} chapitres · {book.parts_count} parties · {book.pages_count} pages
                  </span>
                </div>

                <div>
                  <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#0B2545] leading-tight">
                    {book.title}
                  </h1>
                  <p className="mt-1.5 text-sm font-bold text-slate-500">
                    Auteur : <span className="text-[#0B2545]">{book.author}</span>
                  </p>
                </div>

                <p className="text-base leading-relaxed text-slate-600 max-w-2xl">
                  {book.short_description}
                </p>

                {/* Deux formats inclus */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-4">
                    <div className="flex items-center gap-2.5 text-[#0B2545] font-bold text-sm">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#008B58] shadow-xs">
                        <FileText size={16} />
                      </span>
                      PDF téléchargeable
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      {book.formats[0]?.description}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-4">
                    <div className="flex items-center gap-2.5 text-[#0B2545] font-bold text-sm">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#008B58] shadow-xs">
                        <MonitorPlay size={16} />
                      </span>
                      Édition interactive dans la plateforme
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      {book.formats[1]?.description}
                    </p>
                  </div>
                </div>

                {/* Bloc Prix & Action */}
                <div className="rounded-2xl border-2 border-[#00A86B]/30 bg-emerald-50/40 p-5 sm:p-6">
                  <p className="text-xs font-bold text-[#008B58]">
                    {pricing.announcement}
                  </p>

                  <div className="mt-3 flex flex-wrap items-baseline gap-3">
                    <span className="text-3xl sm:text-4xl font-black text-[#0B2545]">
                      {pricing.current_price.toLocaleString("fr-FR")} FCFA
                    </span>
                    {pricing.is_launch_active && (
                      <span className="text-lg font-bold text-slate-400 line-through">
                        {pricing.regular_price.toLocaleString("fr-FR")} FCFA
                      </span>
                    )}
                    <span className="text-sm font-bold text-[#008B58]">
                      ≈ {formatUsd(pricing.current_price)} USD
                    </span>
                  </div>

                  {pricing.is_launch_active && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                      <Calendar size={13} className="text-[#008B58]" />
                      Offre de lancement valable du {formatDateFr(pricing.launch_starts_at)} au{" "}
                      {formatDateFr(pricing.launch_ends_at)} (les 2 formats inclus).
                    </p>
                  )}

                  {hasAccess ? (
                    <div className="mt-5 flex flex-col gap-3">
                      <div className="inline-flex items-center gap-2 text-xs font-bold text-[#008B58]">
                        <CheckCircle2 size={16} /> Livre débloqué dans votre espace KORYXA
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <Link
                          href={`/livres/${BOOK_SLUG}/lire`}
                          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#00A86B] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#008B58]"
                        >
                          <BookOpen size={16} /> Ouvrir l’édition interactive
                        </Link>
                        <a
                          href={`/api/books/${BOOK_SLUG}/pdf`}
                          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-[#0B2545] shadow-xs transition hover:border-[#00A86B] hover:text-[#008B58]"
                        >
                          <Download size={16} /> Télécharger le PDF
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <Link
                        href={`/checkout?book=${encodeURIComponent(BOOK_SLUG)}`}
                        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#00A86B] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-[#008B58]"
                      >
                        <span>
                          Acheter le livre ({pricing.current_price.toLocaleString("fr-FR")} FCFA)
                        </span>
                        <ArrowRight size={16} />
                      </Link>
                      <a
                        href="#apercu-gratuit"
                        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-[#0B2545] transition hover:border-[#00A86B] hover:text-[#008B58]"
                      >
                        <Eye size={16} /> Lire un aperçu gratuit
                      </a>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-semibold text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck size={13} className="text-[#008B58]" /> Paiement Mobile Money & CB sécurisé
                    </span>
                    <span>Accès immédiat dans « Mon Espace » après validation</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Aperçu limité avant achat */}
        <section id="apercu-gratuit" className="kx-container py-10 sm:py-14">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#008B58]">
                  Aperçu limité avant achat
                </p>
                <h2 className="mt-1 font-serif text-2xl font-bold text-[#0B2545]">
                  Sommaire complet et extrait du Chapitre 1
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-[#00A86B]"
              >
                {previewOpen ? (
                  <>
                    Masquer l’aperçu <ChevronUp size={15} />
                  </>
                ) : (
                  <>
                    Afficher l’aperçu <ChevronDown size={15} />
                  </>
                )}
              </button>
            </div>

            {previewOpen && (
              <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
                {/* Extrait */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="rounded-2xl border border-slate-200/80 bg-[#FAF8F4] p-5 sm:p-6">
                    <h3 className="font-serif text-lg font-bold text-[#0B2545]">
                      {preview?.excerpt.heading || "Extrait — Avant-propos & Chapitre 1"}
                    </h3>
                    <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-700">
                      {(
                        preview?.excerpt.paragraphs || [
                          "Beaucoup d’étudiants et de professionnels connaissent des formules de statistique sans toujours savoir à quoi elles servent dans la réalité. Ce livre part des situations concrètes de l’entreprise : ventes, retards de livraison, satisfaction client, stocks et qualité.",
                          "Chapitre 1 — À quoi sert la statistique dans une entreprise ? Chaque jour, une entreprise produit des chiffres : nombre d’articles vendus, délais de livraison, taux de retour, montants de commandes. La statistique permet de les organiser, de les résumer fidèlement et d’en tirer des décisions mesurées.",
                        ]
                      ).map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                    </div>
                    <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs font-semibold text-[#008B58]">
                      {preview?.excerpt.notice ||
                        "Aperçu limité avant achat. L’achat débloque le livre complet (PDF téléchargeable + édition interactive)."}
                    </div>
                  </div>
                </div>

                {/* Sommaire 5 parties / 20 chapitres */}
                <div className="lg:col-span-6 space-y-4">
                  <h3 className="font-serif text-lg font-bold text-[#0B2545]">
                    Plan de l’ouvrage (5 parties · 20 chapitres + Glossaire & 3 Annexes)
                  </h3>
                  <div className="space-y-3">
                    {(preview?.toc_parts || []).map((part) => (
                      <div
                        key={part.part}
                        className="rounded-xl border border-slate-200/80 bg-[#F4F7FA] p-4"
                      >
                        <p className="text-xs font-extrabold uppercase tracking-wider text-[#008B58]">
                          {part.part}
                        </p>
                        <ul className="mt-2 space-y-1 text-xs text-slate-700">
                          {part.chapters.map((ch) => (
                            <li key={ch} className="flex items-start gap-2">
                              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0B2545]" />
                              <span>{ch}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
