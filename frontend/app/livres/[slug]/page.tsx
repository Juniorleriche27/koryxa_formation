"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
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
  GraduationCap,
  Loader2,
  MonitorPlay,
  ShieldCheck,
} from "lucide-react";
import { booksAPI, type BookCatalogItem, type BookPreviewData } from "@/lib/api";
import {
  formatBookStatsLabel,
  getBookRelatedCourse,
  getFallbackBookBySlug,
  getFallbackBookPreview,
} from "@/lib/booksCatalog";
import { formatUsd } from "@/lib/pricing";
import KoryxaUserNav from "@/components/auth/KoryxaUserNav";
import Footer from "@/components/layout/Footer";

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

export default function DynamicBookProductPage() {
  const params = useParams<{ slug: string }>();
  const slug = decodeURIComponent(params?.slug || "");
  const fallback = getFallbackBookBySlug(slug);

  const [book, setBook] = useState<BookCatalogItem | null>(fallback || null);
  const [loading, setLoading] = useState(!fallback);
  const [notFound, setNotFound] = useState(false);
  const [preview, setPreview] = useState<BookPreviewData | null>(() => getFallbackBookPreview(slug));
  const [hasAccess, setHasAccess] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(true);

  useEffect(() => {
    if (!slug) return;
    let active = true;

    booksAPI
      .getBook(slug)
      .then(({ data }) => {
        if (!active) return;
        if (data?.slug) {
          setBook(data);
          setNotFound(false);
        }
      })
      .catch(() => {
        if (!active) return;
        if (!fallback) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    booksAPI
      .getPreview(slug)
      .then(({ data }) => {
        if (active && data?.slug) setPreview(data);
      })
      .catch(() => undefined);

    booksAPI
      .getAccess(slug)
      .then(({ data }) => {
        if (active) setHasAccess(Boolean(data?.has_access));
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [slug, fallback]);

  if (loading && !book) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-xs text-sm font-bold text-[#0B2545]">
          <Loader2 size={18} className="animate-spin text-[#00A86B]" />
          Chargement de l&apos;ouvrage...
        </div>
      </div>
    );
  }

  if (notFound || !book) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <h1 className="text-2xl font-bold text-[#0B2545]">Livre introuvable</h1>
          <p className="mt-2 text-sm text-slate-600">
            Cet ouvrage n&apos;est pas encore publié ou son lien a changé.
          </p>
          <Link
            href="/livres"
            className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#00A86B] px-5 text-sm font-bold text-white hover:bg-[#008B58] transition"
          >
            <ArrowLeft size={15} /> Voir la Librairie KORYXA
          </Link>
        </div>
      </div>
    );
  }

  const pricing = book.pricing;
  const hasInteractive = book.has_interactive !== false;
  const downloads = book.downloads && book.downloads.length > 0 ? book.downloads : fallback?.downloads || [];
  const isMultiFilePack = downloads.length > 1;
  const bundleDownload = downloads.find((d) => d.is_bundle);
  const individualDownloads = downloads.filter((d) => !d.is_bundle);
  const relatedCourse = getBookRelatedCourse(book.slug);

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2545] flex flex-col antialiased">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="kx-container flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/livres"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#00A86B] hover:text-[#008B58]"
            >
              <ArrowLeft size={14} /> Librairie
            </Link>
            <div className="hidden sm:flex flex-col">
              <span className="text-base font-black tracking-tight text-[#0B2545] leading-none">
                KORYXA
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#008B58] leading-tight">
                Éditions &amp; Ouvrages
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

      <main className="flex-1 pb-24 md:pb-8">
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
                    <BookOpen size={13} /> Ouvrage numérique · {book.badge || "PDF téléchargeable"}
                  </span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-[#008B58]">
                    {formatBookStatsLabel(book)}
                  </span>
                </div>

                <div>
                  <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0B2545] leading-tight">
                    {book.title}
                  </h1>
                  <p className="mt-1.5 text-sm font-bold text-slate-500">
                    Auteur : <span className="text-[#0B2545]">{book.author}</span>
                  </p>
                </div>

                <p className="text-base leading-relaxed text-slate-600 max-w-2xl">
                  {book.short_description}
                </p>

                {/* Formats inclus */}
                {book.formats && book.formats.length > 0 && (
                  <div className={`grid grid-cols-1 ${book.formats.length > 1 ? "sm:grid-cols-2" : ""} gap-3.5`}>
                    {book.formats.map((fmt) => (
                      <div key={fmt.id} className="rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-4">
                        <div className="flex items-center gap-2.5 text-[#0B2545] font-bold text-sm">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#008B58] shadow-xs">
                            {fmt.id === "interactive" ? <MonitorPlay size={16} /> : <FileText size={16} />}
                          </span>
                          {fmt.label}
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-600">
                          {fmt.description}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Bloc Prix & Action */}
                <div className="rounded-2xl border-2 border-[#00A86B]/30 bg-emerald-50/40 p-5 sm:p-6">
                  <p className="text-xs font-bold text-[#008B58]">
                    {pricing.announcement}
                  </p>

                  <div className="mt-3 flex flex-wrap items-baseline gap-3">
                    <span className="text-3xl sm:text-4xl font-black text-[#0B2545]">
                      {pricing.current_price.toLocaleString("fr-FR")} FCFA
                    </span>
                    {pricing.is_launch_active && pricing.regular_price > pricing.current_price && (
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
                      {formatDateFr(pricing.launch_ends_at)}.
                    </p>
                  )}

                  {hasAccess ? (
                    <div className="mt-5 flex flex-col gap-3">
                      <div className="inline-flex items-center gap-2 text-xs font-bold text-[#008B58]">
                        <CheckCircle2 size={16} /> Ouvrage débloqué dans votre espace KORYXA
                      </div>
                      {isMultiFilePack ? (
                        <div className="space-y-3">
                          {bundleDownload && (
                            <a
                              href={`/api/books/${encodeURIComponent(book.slug)}/pdf?file=${encodeURIComponent(bundleDownload.id)}`}
                              className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#00A86B] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-[#008B58]"
                            >
                              <Download size={16} /> {bundleDownload.label}
                            </a>
                          )}
                          <div className="rounded-xl border border-emerald-200/80 bg-white p-3.5 space-y-2">
                            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                              Téléchargement individuel en 1 clic (idéal sur téléphone)
                            </p>
                            <div className="grid grid-cols-1 gap-2">
                              {individualDownloads.map((item) => (
                                <a
                                  key={item.id}
                                  href={`/api/books/${encodeURIComponent(book.slug)}/pdf?file=${encodeURIComponent(item.id)}`}
                                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F4F7FA] px-3.5 py-2.5 text-xs font-bold text-[#0B2545] transition hover:border-[#00A86B] hover:bg-emerald-50 hover:text-[#008B58]"
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <FileText size={14} className="shrink-0 text-[#008B58]" />
                                    <span className="truncate">{item.label}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1 shrink-0 rounded-full bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-extrabold text-[#008B58]">
                                    <Download size={12} /> PDF
                                  </span>
                                </a>
                              ))}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-3">
                          {hasInteractive && (
                            <Link
                              href={`/livres/${encodeURIComponent(book.slug)}/lire`}
                              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#00A86B] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#008B58]"
                            >
                              <BookOpen size={16} /> Ouvrir l’édition interactive
                            </Link>
                          )}
                          <a
                            href={`/api/books/${encodeURIComponent(book.slug)}/pdf`}
                            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-[#0B2545] shadow-xs transition hover:border-[#00A86B] hover:text-[#008B58]"
                          >
                            <Download size={16} /> Télécharger le PDF
                          </a>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <Link
                        href={`/checkout?book=${encodeURIComponent(book.slug)}`}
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
                      <ShieldCheck size={13} className="text-[#008B58]" /> Paiement Mobile Money &amp; CB sécurisé
                    </span>
                    <span>Accès immédiat dans « Mon Espace » après validation</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Aperçu limité avant achat */}
        <section id="apercu-gratuit" className="kx-container py-10 sm:py-14 space-y-6">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#008B58]">
                  Aperçu limité avant achat
                </p>
                <h2 className="mt-1 text-2xl font-bold text-[#0B2545]">
                  Sommaire et extrait de l’ouvrage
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
                <div className={preview?.toc_parts?.length ? "lg:col-span-6 space-y-4" : "lg:col-span-12 space-y-4"}>
                  <div className="rounded-2xl border border-slate-200/80 bg-[#FAF8F4] p-5 sm:p-6">
                    <h3 className="text-lg font-bold text-[#0B2545]">
                      {preview?.excerpt.heading || "Extrait — Avant-propos"}
                    </h3>
                    <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-700">
                      {(preview?.excerpt.paragraphs || [book.short_description]).map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                    </div>
                    <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs font-semibold text-[#008B58]">
                      {preview?.excerpt.notice ||
                        "Aperçu limité avant achat. L’achat débloque immédiatement l’ouvrage complet dans votre espace KORYXA."}
                    </div>
                  </div>
                </div>

                {/* Sommaire */}
                {preview?.toc_parts && preview.toc_parts.length > 0 && (
                  <div className="lg:col-span-6 space-y-4">
                    <h3 className="text-lg font-bold text-[#0B2545]">
                      {isMultiFilePack
                        ? `Contenu des ${book.parts_count} livres (${book.pages_count} pages au total)`
                        : `Plan de l’ouvrage (${book.parts_count} parties · ${book.chapters_count} chapitres)`}
                    </h3>
                    <div className="space-y-3">
                      {preview.toc_parts.map((part) => (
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
                )}
              </div>
            )}
          </div>

          {/* Passerelle naturelle vers la formation associée (montée en gamme) */}
          {relatedCourse && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#00a86b] text-white">
                  <GraduationCap size={20} />
                </span>
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#008b58]">
                    Aller plus loin avec la pratique
                  </p>
                  <h3 className="mt-0.5 text-base font-extrabold text-[#0B2545]">
                    Formation associée : {relatedCourse.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Mettez en pratique chaque concept avec des projets guidés, un labo interactif et une certification officielle ({relatedCourse.price}).
                  </p>
                </div>
              </div>
              <Link
                href={relatedCourse.href}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#0B2545] px-5 text-xs font-bold text-white hover:bg-[#00a86b] transition whitespace-nowrap"
              >
                Voir la formation <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
