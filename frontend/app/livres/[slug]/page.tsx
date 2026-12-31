"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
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
  getBookSalesAngle,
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
      <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-6 font-sans">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs text-sm font-bold text-[#0B2545]">
          <Loader2 size={18} className="animate-spin text-[#00A86B]" />
          Chargement de l&apos;ouvrage...
        </div>
      </div>
    );
  }

  if (notFound || !book) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <h1 className="text-xl font-black text-[#0B2545]">Livre introuvable</h1>
          <p className="mt-2 text-xs sm:text-sm text-slate-600">
            Cet ouvrage n&apos;est pas encore publié ou son lien a changé.
          </p>
          <Link
            href="/?tab=livres"
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#00a86b] px-5 text-xs font-extrabold text-white hover:bg-[#008b58] transition"
          >
            <ArrowLeft size={14} /> Retour aux livres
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
  const salesAngle = getBookSalesAngle(book.slug);

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2545] flex flex-col font-sans antialiased">
      {/* Header aligné sur l'accueil */}
      <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/95 backdrop-blur-md shadow-[0_1px_10px_rgba(11,37,69,0.04)] px-3.5 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/?tab=livres"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition hover:border-[#0B2545] hover:text-[#0B2545] shrink-0"
            >
              <ArrowLeft size={13} /> Livres
            </Link>
            <Link href="/" className="hidden sm:flex items-center gap-2 shrink-0">
              <span className="flex h-8 w-8 overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
                <Image
                  src="/assets/brand/koryxa-formation-logo.webp"
                  alt="KORYXA"
                  width={32}
                  height={32}
                  className="h-full w-full object-contain"
                />
              </span>
              <span className="text-lg font-black tracking-tight text-slate-900 leading-none">
                KORY<span className="text-[#00a86b]">XA</span>
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:border-[#00a86b] hover:text-[#008b58]"
            >
              Mon Espace
            </Link>
            <KoryxaUserNav variant="desktop" />
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-10">
        {/* Hero Produit Livre — propre et compact sur mobile */}
        <section className="border-b border-slate-200/70 bg-white py-6 sm:py-10 lg:py-12">
          <div className="mx-auto max-w-6xl px-3.5 sm:px-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-10">
              {/* Couverture */}
              <div className="lg:col-span-5 flex justify-center">
                <div className="w-full max-w-[260px] sm:max-w-[340px] lg:max-w-[390px] overflow-hidden rounded-2xl bg-[#F8FAFC] p-4 sm:p-5 shadow-[0_8px_28px_rgba(11,37,69,0.09)] border border-slate-100">
                  <img
                    src={book.cover_url}
                    alt={`Couverture du livre ${book.title} — ${book.author}`}
                    className="w-full h-auto block rounded-xl object-contain"
                  />
                </div>
              </div>

              {/* Détails & Prix */}
              <div className="lg:col-span-7 flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B2545] px-3 py-1 text-[11px] font-bold text-white">
                    <BookOpen size={12} /> {book.badge || "PDF téléchargeable"}
                  </span>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-[#008b58]">
                    {formatBookStatsLabel(book)}
                  </span>
                </div>

                <div>
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#0B2545] leading-tight">
                    {book.title}
                  </h1>
                  {salesAngle?.subtitle && (
                    <p className="mt-1.5 text-sm sm:text-base font-bold text-[#008b58] leading-snug">
                      {salesAngle.subtitle}
                    </p>
                  )}
                  <p className="mt-1 text-xs sm:text-sm font-semibold text-slate-500">
                    Par <span className="text-[#0B2545] font-bold">{book.author}</span>
                  </p>
                </div>

                <p className="text-xs sm:text-sm leading-relaxed text-slate-600 max-w-2xl">
                  {book.short_description}
                </p>

                {/* Formats inclus */}
                {book.formats && book.formats.length > 0 && (
                  <div className={`grid grid-cols-1 ${book.formats.length > 1 ? "sm:grid-cols-2" : ""} gap-3`}>
                    {book.formats.map((fmt) => (
                      <div key={fmt.id} className="rounded-2xl border border-slate-200/70 bg-[#F4F7FA] p-3.5">
                        <div className="flex items-center gap-2 text-[#0B2545] font-extrabold text-xs sm:text-[13px]">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#008b58] shadow-xs">
                            {fmt.id === "interactive" ? <MonitorPlay size={14} /> : <FileText size={14} />}
                          </span>
                          <span>{fmt.label}</span>
                        </div>
                        <p className="mt-1.5 text-[11px] sm:text-xs leading-relaxed text-slate-600">
                          {fmt.description}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Bloc Prix & Action */}
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 sm:p-5">
                  <p className="text-xs font-bold text-[#008b58]">
                    {pricing.announcement}
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-baseline gap-2.5">
                    <span className="text-2xl sm:text-3xl font-black text-[#0B2545]">
                      {pricing.current_price.toLocaleString("fr-FR")} FCFA
                    </span>
                    {pricing.is_launch_active && pricing.regular_price > pricing.current_price && (
                      <span className="text-sm sm:text-base font-bold text-slate-400 line-through">
                        {pricing.regular_price.toLocaleString("fr-FR")} FCFA
                      </span>
                    )}
                    <span className="rounded-full bg-white border border-emerald-200 px-2.5 py-0.5 text-xs font-extrabold text-[#008b58]">
                      ≈ {formatUsd(pricing.current_price)}
                    </span>
                  </div>

                  {pricing.is_launch_active && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-slate-600">
                      <Calendar size={13} className="text-[#008b58] shrink-0" />
                      <span>
                        Offre de lancement valable jusqu&apos;au {formatDateFr(pricing.launch_ends_at)}.
                      </span>
                    </p>
                  )}

                  {hasAccess ? (
                    <div className="mt-4 flex flex-col gap-3">
                      <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#008b58]">
                        <CheckCircle2 size={15} /> Ouvrage débloqué dans votre espace KORYXA
                      </div>
                      {isMultiFilePack ? (
                        <div className="space-y-3">
                          {bundleDownload && (
                            <a
                              href={`/api/books/${encodeURIComponent(book.slug)}/pdf?file=${encodeURIComponent(bundleDownload.id)}`}
                              className="inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#00a86b] px-6 text-xs sm:text-sm font-extrabold text-white shadow-xs transition hover:bg-[#008b58]"
                            >
                              <Download size={15} /> {bundleDownload.label}
                            </a>
                          )}
                          <div className="rounded-2xl border border-emerald-200/80 bg-white p-3.5 space-y-2">
                            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                              Téléchargement individuel en 1 clic (idéal sur téléphone)
                            </p>
                            <div className="grid grid-cols-1 gap-2">
                              {individualDownloads.map((item) => (
                                <a
                                  key={item.id}
                                  href={`/api/books/${encodeURIComponent(book.slug)}/pdf?file=${encodeURIComponent(item.id)}`}
                                  className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 py-2.5 text-xs font-bold text-[#0B2545] transition hover:border-[#00a86b] hover:bg-emerald-50 hover:text-[#008b58]"
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <FileText size={14} className="shrink-0 text-[#008b58]" />
                                    <span className="truncate">{item.label}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1 shrink-0 rounded-full bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-extrabold text-[#008b58]">
                                    <Download size={11} /> PDF
                                  </span>
                                </a>
                              ))}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row gap-2.5">
                          {hasInteractive && (
                            <Link
                              href={`/livres/${encodeURIComponent(book.slug)}/lire`}
                              className="inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#00a86b] px-5 text-xs sm:text-sm font-extrabold text-white shadow-xs transition hover:bg-[#008b58]"
                            >
                              <BookOpen size={15} /> Ouvrir l’édition interactive
                            </Link>
                          )}
                          <a
                            href={`/api/books/${encodeURIComponent(book.slug)}/pdf`}
                            className="inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-5 text-xs sm:text-sm font-bold text-[#0B2545] shadow-xs transition hover:border-[#00a86b] hover:text-[#008b58]"
                          >
                            <Download size={15} /> Télécharger le PDF
                          </a>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      <Link
                        href={`/checkout?book=${encodeURIComponent(book.slug)}`}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#00a86b] px-6 text-xs sm:text-sm font-extrabold text-white shadow-xs transition hover:bg-[#008b58]"
                      >
                        <span>
                          Acheter maintenant ({pricing.current_price.toLocaleString("fr-FR")} FCFA)
                        </span>
                        <ArrowRight size={15} />
                      </Link>
                      <a
                        href="#apercu-gratuit"
                        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-5 text-xs sm:text-sm font-bold text-[#0B2545] transition hover:border-[#0B2545]"
                      >
                        <Eye size={14} /> Voir le sommaire
                      </a>
                    </div>
                  )}

                  <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck size={13} className="text-[#008b58]" /> Mobile Money &amp; CB sécurisé
                    </span>
                    <span>Accès immédiat dans « Mon Espace »</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Aperçu & Sommaire */}
        <section id="apercu-gratuit" className="mx-auto max-w-6xl px-3.5 sm:px-6 py-6 sm:py-10 space-y-5">
          {salesAngle && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
              {/* Pour qui est cet ouvrage ? */}
              <div className="lg:col-span-6 rounded-2xl bg-white p-4 sm:p-6 shadow-[0_2px_14px_rgba(11,37,69,0.06)]">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#008b58]">
                  Pour qui est cet ouvrage ?
                </p>
                <h2 className="mt-0.5 text-base sm:text-lg font-extrabold text-[#0B2545]">
                  Conçu pour passer directement à l&apos;action
                </h2>
                <ul className="mt-3.5 space-y-2.5 text-xs sm:text-[13px] leading-relaxed text-slate-700">
                  {salesAngle.forWho.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#00a86b]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Réponses aux questions clés */}
              <div className="lg:col-span-6 rounded-2xl bg-white p-4 sm:p-6 shadow-[0_2px_14px_rgba(11,37,69,0.06)]">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#008b58]">
                  Questions fréquentes
                </p>
                <h2 className="mt-0.5 text-base sm:text-lg font-extrabold text-[#0B2545]">
                  Tout savoir avant de commander
                </h2>
                <div className="mt-3.5 space-y-3">
                  {salesAngle.objections.map((obj, idx) => (
                    <div key={idx} className="rounded-xl bg-[#F4F7FA] p-3">
                      <p className="text-xs font-extrabold text-[#0B2545]">{obj.q}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{obj.a}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-white p-4 sm:p-6 shadow-[0_2px_14px_rgba(11,37,69,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#008b58]">
                  Aperçu avant achat
                </p>
                <h2 className="mt-0.5 text-lg sm:text-xl font-extrabold text-[#0B2545]">
                  Sommaire et extrait de l’ouvrage
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 text-xs font-bold text-slate-700 transition hover:border-[#0B2545]"
              >
                {previewOpen ? (
                  <>
                    Masquer <ChevronUp size={14} />
                  </>
                ) : (
                  <>
                    Afficher <ChevronDown size={14} />
                  </>
                )}
              </button>
            </div>

            {previewOpen && (
              <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Extrait */}
                <div className={preview?.toc_parts?.length ? "lg:col-span-5 space-y-3" : "lg:col-span-12 space-y-3"}>
                  <div className="rounded-2xl border border-slate-200/70 bg-[#F8FAFC] p-4 sm:p-5">
                    <h3 className="text-sm sm:text-base font-extrabold text-[#0B2545]">
                      {preview?.excerpt.heading || "Extrait — Avant-propos"}
                    </h3>
                    <div className="mt-2.5 space-y-2.5 text-xs sm:text-[13px] leading-relaxed text-slate-600">
                      {(preview?.excerpt.paragraphs || [book.short_description]).map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                    </div>
                    <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-[11px] sm:text-xs font-semibold text-[#008b58]">
                      {preview?.excerpt.notice ||
                        "Aperçu limité avant achat. L’achat débloque immédiatement l’ouvrage complet dans votre espace KORYXA."}
                    </div>
                  </div>
                </div>

                {/* Sommaire */}
                {preview?.toc_parts && preview.toc_parts.length > 0 && (
                  <div className="lg:col-span-7 space-y-3">
                    <h3 className="text-sm sm:text-base font-extrabold text-[#0B2545]">
                      {isMultiFilePack
                        ? `Contenu des ${book.parts_count} livres (${book.pages_count} pages au total)`
                        : `Plan de l’ouvrage (${book.parts_count} parties · ${book.chapters_count} chapitres)`}
                    </h3>
                    <div className="space-y-2.5">
                      {preview.toc_parts.map((part) => (
                        <div
                          key={part.part}
                          className="rounded-2xl border border-slate-200/70 bg-[#F4F7FA] p-3.5 sm:p-4"
                        >
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#008b58]">
                            {part.part}
                          </p>
                          <ul className="mt-2 space-y-1 text-xs text-slate-700">
                            {part.chapters.map((ch) => (
                              <li key={ch} className="flex items-start gap-2">
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0B2545]" />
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

          {/* Passerelle naturelle vers la formation associée */}
          {relatedCourse && (
            <div className="rounded-2xl border border-emerald-200 bg-white p-4 sm:p-5 shadow-[0_2px_14px_rgba(11,37,69,0.05)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#008b58]">
                  <GraduationCap size={19} />
                </span>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#008b58]">
                    Aller plus loin avec la pratique
                  </p>
                  <h3 className="mt-0.5 text-sm sm:text-base font-extrabold text-[#0B2545]">
                    {relatedCourse.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Projets réels guidés, exercices interactifs et certification officielle ({relatedCourse.price}).
                  </p>
                </div>
              </div>
              <Link
                href={relatedCourse.href}
                className="inline-flex h-9 w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#0B2545] px-5 text-xs font-extrabold text-white hover:bg-[#00a86b] transition whitespace-nowrap"
              >
                Découvrir <ArrowRight size={13} />
              </Link>
            </div>
          )}
        </section>
      </main>

      <Footer />

      {/* Barre d'achat fixe sur mobile (conversion trafic Meta Ads smartphone) */}
      {!hasAccess && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md px-3.5 py-2.5 shadow-[0_-4px_20px_rgba(11,37,69,0.08)]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#008b58] truncate">
                {pricing.is_launch_active ? "Prix de lancement" : "Accès immédiat"}
              </p>
              <div className="flex items-baseline gap-1.5">
                <span className="text-base font-extrabold text-[#0B2545]">
                  {pricing.current_price.toLocaleString("fr-FR")} FCFA
                </span>
                {pricing.is_launch_active && pricing.regular_price > pricing.current_price && (
                  <span className="text-[11px] font-semibold text-slate-400 line-through">
                    {pricing.regular_price.toLocaleString("fr-FR")} F
                  </span>
                )}
              </div>
            </div>
            <Link
              href={`/checkout?book=${encodeURIComponent(book.slug)}`}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#00a86b] px-5 text-xs font-bold text-white shadow-sm transition hover:bg-[#008b58]"
            >
              Acheter maintenant <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
