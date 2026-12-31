"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  GraduationCap,
  Loader2,
  MonitorPlay,
  ShieldCheck,
  Zap,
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

function parsePartHeading(raw: string, fallbackIndex: number): { num: string; title: string; meta: string | null } {
  const num = String(fallbackIndex + 1).padStart(2, "0");
  // Format "LIVRE 1 · TITRE (40 PAGES)" ou "PARTIE I : TITRE"
  const pageMatch = raw.match(/\(([^)]+)\)\s*$/);
  const meta = pageMatch ? pageMatch[1].toLowerCase() : null;
  let cleaned = pageMatch ? raw.slice(0, pageMatch.index).trim() : raw.trim();
  cleaned = cleaned.replace(/^(LIVRE\s+\d+\s*[·:\-–]\s*|PARTIE\s+[IVX0-9]+\s*[·:\-–]\s*)/i, "").trim();
  // Convert ALL CAPS titles into clean readable sentence case while preserving acronyms
  if (cleaned === cleaned.toUpperCase() && cleaned.length > 4) {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
  }
  return { num, title: cleaned || raw, meta };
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
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [primaryCtaVisible, setPrimaryCtaVisible] = useState(true);
  const [bottomCtaVisible, setBottomCtaVisible] = useState(false);
  const primaryCtaRef = useRef<HTMLDivElement | null>(null);
  const bottomCtaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === primaryCtaRef.current) {
            setPrimaryCtaVisible(entry.isIntersecting);
          } else if (entry.target === bottomCtaRef.current) {
            setBottomCtaVisible(entry.isIntersecting);
          }
        }
      },
      { threshold: 0.15 }
    );
    if (primaryCtaRef.current) obs.observe(primaryCtaRef.current);
    if (bottomCtaRef.current) obs.observe(bottomCtaRef.current);
    return () => obs.disconnect();
  }, [hasAccess, loading]);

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
      <div className="min-h-screen bg-white flex items-center justify-center p-6 font-sans">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs text-sm font-semibold text-[#0B2545]">
          <Loader2 size={18} className="animate-spin text-[#00A86B]" />
          Chargement de l&apos;ouvrage...
        </div>
      </div>
    );
  }

  if (notFound || !book) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <h1 className="text-xl font-extrabold text-[#0B2545]">Livre introuvable</h1>
          <p className="mt-2 text-xs sm:text-sm text-slate-600">
            Cet ouvrage n&apos;est pas encore publié ou son lien a changé.
          </p>
          <Link
            href="/?tab=livres"
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#0B2545] px-5 text-xs font-bold text-white hover:bg-[#00a86b] transition"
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
  const discountPct =
    pricing.is_launch_active && pricing.regular_price > pricing.current_price
      ? Math.round(((pricing.regular_price - pricing.current_price) / pricing.regular_price) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-white text-[#0B2545] flex flex-col font-sans antialiased">
      {/* Header épuré */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 backdrop-blur-md px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/?tab=livres"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:border-[#0B2545] hover:text-[#0B2545] shrink-0"
            >
              <ArrowLeft size={13} /> Livres
            </Link>
            <Link href="/" className="hidden sm:flex items-center gap-2 shrink-0">
              <span className="flex h-7 w-7 overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5">
                <Image
                  src="/assets/brand/koryxa-formation-logo.webp"
                  alt="KORYXA"
                  width={28}
                  height={28}
                  className="h-full w-full object-contain"
                />
              </span>
              <span className="text-base font-extrabold tracking-tight text-slate-900 leading-none">
                KORY<span className="text-[#00a86b]">XA</span>
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:border-[#00a86b] hover:text-[#008b58]"
            >
              Mon Espace
            </Link>
            <KoryxaUserNav variant="desktop" />
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* SECTION 1 — HERO ÉDITORIAL MODERNE & ÉPURÉ */}
        <section className="bg-white pt-4 pb-8 sm:pt-10 sm:pb-14 lg:pt-12 lg:pb-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 gap-6 sm:gap-10 lg:grid-cols-12 lg:items-center">
              {/* Colonne Visuel — Galerie épurée */}
              <div className="lg:col-span-5 flex flex-col items-center">
                <div className="w-full max-w-[190px] sm:max-w-[330px] lg:max-w-[400px] rounded-3xl bg-[#F5F4F0] p-3.5 sm:p-6 shadow-[0_14px_40px_rgba(11,37,69,0.08)]">
                  <img
                    src={book.cover_url}
                    alt={`Couverture du livre ${book.title}`}
                    className="w-full h-auto block rounded-2xl object-contain"
                  />
                </div>
                <div className="mt-3 sm:mt-4 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] sm:text-xs font-semibold text-slate-500">
                  <span>{formatBookStatsLabel(book)}</span>
                  <span aria-hidden="true" className="text-slate-300">•</span>
                  <span>{isMultiFilePack ? "5 PDF + archive .ZIP" : "PDF + 4 simulateurs"}</span>
                </div>
              </div>

              {/* Colonne Offre & Conversion */}
              <div className="lg:col-span-7 flex flex-col gap-4 sm:gap-5">
                {/* Eyebrow unique et propre */}
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#008b58]">
                  {isMultiFilePack
                    ? "Coffret 4 volumes · Téléchargement immédiat"
                    : "Ouvrage pratique · PDF + édition interactive"}
                </p>

                {/* Titre & promesse claire */}
                <div className="space-y-2">
                  <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0B2545] leading-[1.12]">
                    {book.title}
                  </h1>
                  {salesAngle?.subtitle && (
                    <p className="text-sm sm:text-lg font-medium text-slate-600 leading-relaxed">
                      {salesAngle.subtitle}.
                    </p>
                  )}
                </div>

                {/* 3 bénéfices concrets scannables en 2 secondes */}
                {salesAngle?.highlights && salesAngle.highlights.length > 0 ? (
                  <ul className="space-y-2 text-xs sm:text-sm text-slate-700">
                    {salesAngle.highlights.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[#008b58]">
                          <Check size={12} strokeWidth={3} />
                        </span>
                        <span className="leading-snug">{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-600 max-w-xl">
                    {book.short_description}
                  </p>
                )}

                {/* Carte Prix & CTA Principal Animé */}
                <div
                  ref={primaryCtaRef}
                  className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-[0_10px_34px_rgba(11,37,69,0.07)]"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B2545]">
                        {pricing.current_price.toLocaleString("fr-FR")} FCFA
                      </span>
                      {pricing.is_launch_active && pricing.regular_price > pricing.current_price && (
                        <span className="text-sm sm:text-base font-semibold text-slate-400 line-through">
                          {pricing.regular_price.toLocaleString("fr-FR")} FCFA
                        </span>
                      )}
                      <span className="text-xs sm:text-sm font-semibold text-slate-500">
                        (≈ {formatUsd(pricing.current_price)})
                      </span>
                    </div>
                    {discountPct > 0 && (
                      <span className="inline-flex items-center rounded-full bg-orange-50 border border-orange-200/80 px-2.5 py-0.5 text-[11px] font-bold text-[#EA580C]">
                        -{discountPct} % lancement
                      </span>
                    )}
                  </div>

                  {pricing.is_launch_active && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-slate-500">
                      <Calendar size={13} className="text-[#EA580C] shrink-0" />
                      <span>Offre de lancement valable jusqu&apos;au {formatDateFr(pricing.launch_ends_at)}.</span>
                    </p>
                  )}

                  {hasAccess ? (
                    <div className="mt-4 flex flex-col gap-3">
                      <div className="inline-flex items-center gap-2 text-xs font-bold text-[#008b58]">
                        <CheckCircle2 size={15} /> Ouvrage débloqué dans votre espace KORYXA
                      </div>
                      {isMultiFilePack ? (
                        <div className="space-y-3">
                          {bundleDownload && (
                            <a
                              href={`/api/books/${encodeURIComponent(book.slug)}/pdf?file=${encodeURIComponent(bundleDownload.id)}`}
                              className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#00a86b] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-[#008b58]"
                            >
                              <Download size={15} /> {bundleDownload.label}
                            </a>
                          )}
                          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              Téléchargement individuel en 1 clic
                            </p>
                            <div className="grid grid-cols-1 gap-2">
                              {individualDownloads.map((item) => (
                                <a
                                  key={item.id}
                                  href={`/api/books/${encodeURIComponent(book.slug)}/pdf?file=${encodeURIComponent(item.id)}`}
                                  className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0B2545] transition hover:border-[#00a86b] hover:text-[#008b58]"
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <FileText size={14} className="shrink-0 text-[#008b58]" />
                                    <span className="truncate">{item.label}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1 shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#008b58]">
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
                              className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#00a86b] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-[#008b58]"
                            >
                              <BookOpen size={15} /> Ouvrir l’édition interactive
                            </Link>
                          )}
                          <a
                            href={`/api/books/${encodeURIComponent(book.slug)}/pdf`}
                            className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-[#0B2545] transition hover:border-[#00a86b] hover:text-[#008b58]"
                          >
                            <Download size={15} /> Télécharger le PDF
                          </a>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <Link
                          href={`/checkout?book=${encodeURIComponent(book.slug)}`}
                          className="koryxa-cta-pro inline-flex h-12 sm:h-13 flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#F59E0B] px-6 text-sm sm:text-[15px] font-extrabold text-white transition active:scale-95"
                        >
                          <span>
                            Acheter maintenant · {pricing.current_price.toLocaleString("fr-FR")} FCFA
                          </span>
                          <ArrowRight size={16} />
                        </Link>
                        <a
                          href="#contenu-detaille"
                          className="inline-flex h-11 sm:h-12 items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-5 text-xs sm:text-sm font-semibold text-slate-700 transition hover:border-[#0B2545] hover:bg-white hover:text-[#0B2545]"
                        >
                          Voir le sommaire
                        </a>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[11px] font-medium text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <ShieldCheck size={14} className="text-[#008b58] shrink-0" /> Mobile Money &amp; CB sécurisé
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Zap size={13} className="text-[#EA580C] shrink-0" />
                          {isMultiFilePack ? "Accès immédiat : 5 PDF en 1 clic" : "Accès immédiat PDF + interactif"}
                        </span>
                        <span>Sans inscription préalable</span>
                      </div>

                      <p className="text-[11px] text-slate-400">
                        Un souci après paiement ? Support disponible via le chat en bas à droite.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2 — CONTENU DÉTAILLÉ (GRILLE 2×2 MODERNE ET AÉRÉE) */}
        {preview?.toc_parts && preview.toc_parts.length > 0 && (
          <section id="contenu-detaille" className="border-t border-slate-200/70 bg-[#F8FAFC] py-10 sm:py-16">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
              <div className="text-center mx-auto max-w-4xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#008b58]">
                  Contenu détaillé
                </p>
                <h2 className="mt-1.5 text-xl sm:text-3xl font-extrabold tracking-tight text-[#0B2545]">
                  {isMultiFilePack
                    ? `Les ${book.parts_count} livres du coffret (${book.pages_count} pages + guide de démarrage)`
                    : `Les ${book.parts_count} parties de l’ouvrage (${book.chapters_count} chapitres)`}
                </h2>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {isMultiFilePack
                    ? "Chaque volume se télécharge individuellement en 1 clic sur smartphone ou en une seule archive .ZIP complète."
                    : "Une progression claire de la compréhension des chiffres jusqu’à l’étude complète d’entreprise."}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                {preview.toc_parts.map((part, idx) => {
                  const parsed = parsePartHeading(part.part, idx);
                  return (
                    <article
                      key={part.part}
                      className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_2px_12px_rgba(11,37,69,0.03)] transition hover:border-slate-300"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B2545] text-xs font-bold text-white tabular-nums">
                            {parsed.num}
                          </span>
                          <h3 className="text-sm sm:text-base font-bold text-[#0B2545] leading-snug">
                            {parsed.title}
                          </h3>
                        </div>
                        {parsed.meta && (
                          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                            {parsed.meta}
                          </span>
                        )}
                      </div>

                      <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs sm:text-[13px] text-slate-600">
                        {part.chapters.map((ch) => (
                          <li key={ch} className="flex items-start gap-2.5">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#00a86b]" />
                            <span className="leading-snug">{ch}</span>
                          </li>
                        ))}
                      </ul>
                    </article>
                  );
                })}
              </div>

              {/* BANNIÈRE DE RAPPEL CONVERSION HAUTE VISIBILITÉ EN FIN DE SOMMAIRE */}
              {!hasAccess && (
                <div
                  ref={bottomCtaRef}
                  className="rounded-3xl bg-[#0B2545] p-6 sm:p-8 text-white shadow-[0_14px_40px_rgba(11,37,69,0.18)]"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-amber-300">
                        {isMultiFilePack
                          ? "Accès immédiat : 5 PDF en 1 clic"
                          : "Accès immédiat : PDF + édition interactive"}
                      </p>
                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <span className="text-2xl sm:text-3xl font-extrabold text-white">
                          {pricing.current_price.toLocaleString("fr-FR")} FCFA
                        </span>
                        {pricing.is_launch_active && pricing.regular_price > pricing.current_price && (
                          <span className="text-sm font-semibold text-slate-400 line-through">
                            {pricing.regular_price.toLocaleString("fr-FR")} FCFA
                          </span>
                        )}
                        <span className="text-xs font-semibold text-slate-300">
                          (≈ {formatUsd(pricing.current_price)})
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">
                        Paiement Mobile Money &amp; CB sécurisé · Sans inscription préalable.
                      </p>
                    </div>

                    <div className="flex flex-col items-stretch md:items-end gap-2 shrink-0">
                      <Link
                        href={`/checkout?book=${encodeURIComponent(book.slug)}`}
                        className="koryxa-cta-pro inline-flex h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#F59E0B] px-7 text-sm font-extrabold text-white transition active:scale-95"
                      >
                        <span>
                          Acheter maintenant ({pricing.current_price.toLocaleString("fr-FR")} FCFA)
                        </span>
                        <ArrowRight size={16} />
                      </Link>
                      <p className="text-[11px] text-slate-400 text-center md:text-right">
                        Un souci après paiement ? Support disponible via le chat en bas à droite.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* SECTION 3 — POUR QUI & EXTRAIT ÉDITORIAL */}
        <section className="border-t border-slate-200/70 bg-white py-10 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10">
            {/* Pour qui */}
            {salesAngle && (
              <div className="lg:col-span-6 space-y-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#008b58]">
                    Profil idéal
                  </p>
                  <h2 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B2545]">
                    Conçu pour passer à l&apos;action
                  </h2>
                </div>
                <ul className="space-y-3.5 text-xs sm:text-sm text-slate-700">
                  {salesAngle.forWho.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[#008b58]">
                        <CheckCircle2 size={15} />
                      </span>
                      <span className="leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ul>

                {/* Formats compacts */}
                {book.formats && book.formats.length > 0 && (
                  <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {book.formats.map((fmt) => (
                      <div key={fmt.id} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#0B2545]">
                          {fmt.id === "interactive" ? <MonitorPlay size={14} /> : <FileText size={14} />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0B2545] leading-snug">{fmt.label}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500 leading-relaxed">{fmt.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Extrait éditorial */}
            <div className={salesAngle ? "lg:col-span-6" : "lg:col-span-12"}>
              <div className="rounded-2xl border-l-4 border-[#0B2545] bg-[#F8FAFC] p-5 sm:p-7 space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#008b58]">
                  Extrait de l&apos;ouvrage
                </p>
                <h3 className="text-base sm:text-lg font-extrabold text-[#0B2545]">
                  {preview?.excerpt.heading || "Extrait — Avant-propos"}
                </h3>
                <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-slate-600">
                  {(preview?.excerpt.paragraphs || [book.short_description]).map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>
                <p className="pt-2 border-t border-slate-200/80 text-[11px] font-medium text-[#008b58]">
                  {preview?.excerpt.notice ||
                    "L’achat débloque immédiatement l’ouvrage complet dans votre espace KORYXA."}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4 — QUESTIONS FRÉQUENTES EN ACCORDÉON ÉPURÉ */}
        {salesAngle && salesAngle.objections.length > 0 && (
          <section className="border-t border-slate-200/70 bg-[#F8FAFC] py-10 sm:py-14">
            <div className="mx-auto max-w-3xl px-4 sm:px-6">
              <div className="text-center mb-6 sm:mb-8">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#008b58]">
                  Questions fréquentes
                </p>
                <h2 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B2545]">
                  Tout savoir avant de commander
                </h2>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white divide-y divide-slate-200/80 overflow-hidden shadow-[0_2px_12px_rgba(11,37,69,0.03)]">
                {salesAngle.objections.map((obj, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={idx}>
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-xs sm:text-sm font-bold text-[#0B2545] hover:bg-slate-50/70 transition"
                        aria-expanded={isOpen}
                      >
                        <span>{obj.q}</span>
                        <ChevronDown
                          size={16}
                          className={`shrink-0 text-slate-400 transition-transform duration-200 ${
                            isOpen ? "rotate-180 text-[#008b58]" : ""
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-4 text-xs sm:text-sm leading-relaxed text-slate-600">
                          {obj.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Passerelle vers formation associée : uniquement après achat */}
        {relatedCourse && hasAccess && (
          <section className="border-t border-slate-200/70 bg-white py-8">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#008b58] shadow-xs">
                    <GraduationCap size={19} />
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#008b58]">
                      Aller plus loin avec la pratique
                    </p>
                    <h3 className="mt-0.5 text-sm sm:text-base font-bold text-[#0B2545]">
                      {relatedCourse.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Projets réels guidés, exercices interactifs et certification officielle ({relatedCourse.price}).
                    </p>
                  </div>
                </div>
                <Link
                  href={relatedCourse.href}
                  className="inline-flex h-10 w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#0B2545] px-5 text-xs font-bold text-white hover:bg-[#00a86b] transition whitespace-nowrap"
                >
                  Découvrir <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </section>
        )}
      </main>

      <Footer />

      {/* BANDEAU STICKY HAUTE VISIBILITÉ (Mobile pleine largeur + Desktop flottant centré) */}
      {!hasAccess && !primaryCtaVisible && !bottomCtaVisible && (
        <div className="fixed bottom-0 inset-x-0 md:bottom-5 z-50 pointer-events-none flex justify-center md:px-4">
          <div className="koryxa-sticky-enter pointer-events-auto w-full md:w-auto md:min-w-[560px] border-t-2 md:border-2 border-[#F97316] bg-[#0B2545] px-4 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] md:py-3 md:px-5 md:rounded-2xl shadow-[0_-10px_32px_rgba(11,37,69,0.34)] md:shadow-[0_14px_40px_rgba(11,37,69,0.35)]">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300 truncate">
                  {pricing.is_launch_active
                    ? isMultiFilePack
                      ? "Offre lancement · 5 PDF en 1 clic"
                      : "Offre lancement"
                    : "Accès immédiat"}
                </p>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="text-lg font-extrabold text-white whitespace-nowrap leading-none">
                    {pricing.current_price.toLocaleString("fr-FR")} FCFA
                  </span>
                  {pricing.is_launch_active && pricing.regular_price > pricing.current_price && (
                    <span className="text-xs font-semibold text-slate-300/80 line-through whitespace-nowrap">
                      {pricing.regular_price.toLocaleString("fr-FR")} F
                    </span>
                  )}
                </div>
              </div>
              <Link
                href={`/checkout?book=${encodeURIComponent(book.slug)}`}
                className="koryxa-cta-pro inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#F59E0B] px-5 sm:px-6 text-[13px] font-extrabold text-white transition active:scale-95"
              >
                <span>Acheter maintenant</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
