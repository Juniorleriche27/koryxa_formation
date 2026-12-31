"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, CheckCircle2, Compass, Download, GraduationCap, Loader2, Lock, TrendingUp } from "lucide-react";
import { booksAPI, commerceAPI, modulesAPI, validationAPI, type UserBookLibraryItem } from "@/lib/api";
import { buildCareerProfileDiagnostic } from "@/lib/careerIntelligence";
import { courseCatalog, courseRoutes, readCourseSlug, DEFAULT_COURSE_SLUG, type CourseSlug } from "@/lib/courseConfig";
import type { Module, ModuleStatus } from "@/types";
import Footer from "@/components/layout/Footer";
import KoryxaUserNav from "@/components/auth/KoryxaUserNav";
import InstallAppButton from "@/components/pwa/InstallAppButton";
import NotificationCoachButton from "@/components/pwa/NotificationCoachButton";
import SantaHatBadge from "@/components/ui/SantaHatBadge";

const RECOMMENDED_ORDER: CourseSlug[] = [
  "excel-data-analyst",
  "sql-data-analyst",
  "power-bi-data-analyst",
  "python-data-analyst",
  "statistics-data-science-python",
  "machine-learning-python",
  "data-engineering-python-sql",
  "llm-rag",
];

export default function DashboardPage() {
  const router = useRouter();
  const [courseSlug, setCourseSlug] = useState<string>(DEFAULT_COURSE_SLUG);
  const [hasExplicitCourse, setHasExplicitCourse] = useState(false);
  const [redirectError, setRedirectError] = useState("");
  const [activeCourseSlugs, setActiveCourseSlugs] = useState<string[]>([]);
  const [accessLoaded, setAccessLoaded] = useState(false);
  const [myBooks, setMyBooks] = useState<UserBookLibraryItem[]>([]);

  useEffect(() => {
    const search = window.location.search;
    const params = new URLSearchParams(search);
    const explicit = params.has("course") && Boolean(params.get("course")?.trim());
    setHasExplicitCourse(explicit);

    const selectedCourse = readCourseSlug(window.location.search);
    setCourseSlug(selectedCourse);

    if (explicit) {
      let cancelled = false;
      Promise.allSettled([
        modulesAPI.getAll(selectedCourse),
        validationAPI.getModuleStatuses(selectedCourse),
      ])
        .then(([modsRes, statusRes]) => {
          if (cancelled) return;
          const list = (modsRes.status === "fulfilled" ? modsRes.value.data || [] : []) as Module[];
          const statuses = (
            statusRes.status === "fulfilled" ? statusRes.value.data?.modules || [] : []
          ) as ModuleStatus[];

          const sortedModules = [...list].sort((a, b) => a.order_index - b.order_index);
          const statusById = new Map(statuses.map((s) => [s.module_id, s]));

          // Choisir directement le prochain module accessible non validé (ex: M1 si M0 est validé)
          const nextAccessible = sortedModules.find((m) => {
            const st = statusById.get(m.id);
            const validated = Boolean(st?.is_validated);
            const accessible = m.order_index === 0 || (st && st.is_accessible !== false && st.status !== "locked");
            return !validated && accessible;
          });

          const targetModule =
            nextAccessible ||
            sortedModules[sortedModules.length - 1] ||
            sortedModules[0] ||
            null;

          if (targetModule?.id) {
            router.replace(courseRoutes.module(targetModule.id, selectedCourse));
          } else {
            router.replace(courseRoutes.modules(selectedCourse));
          }
        })
        .catch(() => {
          if (!cancelled) {
            setRedirectError("Impossible d'ouvrir ce parcours pour le moment.");
          }
        });

      return () => {
        cancelled = true;
      };
    } else {
      commerceAPI
        .listMyActiveCourseSlugs()
        .then((response) => {
          const slugs = response.data?.active_course_slugs;
          if (Array.isArray(slugs)) setActiveCourseSlugs(slugs);
        })
        .catch(() => undefined)
        .finally(() => setAccessLoaded(true));
      booksAPI
        .getMyLibrary()
        .then((response) => {
          const items = response.data?.books;
          if (Array.isArray(items)) setMyBooks(items);
        })
        .catch(() => undefined);
    }
  }, [router]);

  const courseMeta = courseCatalog[courseSlug as keyof typeof courseCatalog] ?? courseCatalog[DEFAULT_COURSE_SLUG];

  // Vue 1 : Hub général quand aucun cours n'est précisé dans l'URL
  if (!hasExplicitCourse) {
    const activeSet = new Set(activeCourseSlugs);
    const orderedCourses = RECOMMENDED_ORDER.map((slug) => [slug, courseCatalog[slug]] as const);
    const myActiveCourses = orderedCourses.filter(([slug]) => activeSet.has(slug));
    const otherCourses = orderedCourses.filter(([slug]) => !activeSet.has(slug));
    const diagnostic = buildCareerProfileDiagnostic({
      activeCourseSlugs,
      ownedBookSlugs: myBooks.map((b) => b.slug),
    });

    return (
      <div className="min-h-screen bg-[#F4F7FA] text-slate-950 flex flex-col antialiased">
        {/* Header KORYXA Hub */}
        <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
          <div className="kx-container flex h-16 items-center justify-between gap-4">
            <Link href="/" className="relative flex items-center gap-3 transition hover:opacity-90">
              <SantaHatBadge className="-top-3 -left-2.5 w-6 h-6" />
              <div className="flex flex-col">
                <span className="text-lg font-black tracking-tight text-slate-950 leading-none">
                  KORYXA
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#008b58] leading-tight">
                  Pôle Formation
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-2">
              <NotificationCoachButton compact />
              <InstallAppButton compact />
              <span className="hidden sm:inline-block rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-[#008b58]">
                Espace Apprenant Central
              </span>
              <KoryxaUserNav />
              <KoryxaUserNav variant="mobileHeader" />
            </div>
          </div>
        </header>

        <main className="flex-1">
          {/* Hero Hub */}
          <section className="relative overflow-hidden border-b border-slate-200/80 bg-white py-12 sm:py-16">
            <div className="kx-container relative text-center max-w-3xl mx-auto">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-[#00a86b]/10 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[#008b58]">
                <GraduationCap size={14} /> Espace Apprenant
              </span>
              <h1 className="mt-4 text-3xl sm:text-5xl font-bold tracking-tight text-slate-950">
                Vos parcours de formation KORYXA
              </h1>
              <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
                {myActiveCourses.length > 0
                  ? `Vous avez ${myActiveCourses.length} formation${myActiveCourses.length > 1 ? "s" : ""} active${myActiveCourses.length > 1 ? "s" : ""} à vie. Les parcours sont classés dans l'ordre recommandé.`
                  : "Sélectionnez le parcours que vous souhaitez travailler pour accéder directement à vos leçons, vos laboratoires interactifs et vos certifications."}
              </p>
            </div>
          </section>

          {/* Section Diagnostic Carrière Intelligent & Prochaine Étape Recommandée */}
          {accessLoaded && diagnostic.nextStep && (
            <section className="kx-container pt-8 sm:pt-10">
              <div className="rounded-3xl border border-emerald-200/90 bg-white p-5 sm:p-7 shadow-[0_6px_26px_rgba(11,37,69,0.06)]">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-7 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#008b58]">
                        <Compass size={13} /> {diagnostic.nextStep.badge}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-[#0B2545]">
                        <TrendingUp size={12} className="text-[#00a86b]" /> Maturité profil : {diagnostic.maturityPct}%
                      </span>
                    </div>

                    <div>
                      <p className="text-xs font-bold text-slate-500">{diagnostic.levelTitle}</p>
                      <h2 className="mt-1 text-xl sm:text-2xl font-extrabold text-[#0B2545] leading-snug">
                        {diagnostic.nextStep.headline}
                      </h2>
                    </div>

                    <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
                      <strong className="text-[#0B2545]">Pourquoi maintenant :</strong>{" "}
                      {diagnostic.nextStep.whyNow}
                    </p>

                    <div className="h-2 w-full max-w-md overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#00a86b] transition-all duration-500"
                        style={{ width: `${Math.max(8, diagnostic.maturityPct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5 space-y-3">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Prochaine étape recommandée
                    </p>
                    <p className="text-base font-extrabold text-[#0B2545]">
                      {diagnostic.nextStep.targetTitle}
                    </p>
                    <p className="text-xs text-[#008b58] font-semibold">
                      {diagnostic.nextStep.careerImpact}
                    </p>
                    {diagnostic.nextStep.savingsNote && (
                      <p className="text-[11px] text-slate-500 font-medium">
                        {diagnostic.nextStep.savingsNote}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Link
                        href={diagnostic.nextStep.ctaHref}
                        className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#00a86b] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#008b58] transition"
                      >
                        <span>{diagnostic.nextStep.ctaLabel}</span>
                        <ArrowRight size={14} />
                      </Link>
                      <Link
                        href={diagnostic.nextStep.detailsHref}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] hover:text-[#008b58] transition"
                      >
                        Programme
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Section 0 : Mes Livres numériques */}
          {myBooks.length > 0 && (
            <section className="kx-container pt-10 sm:pt-12">
              <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#008b58]">Bibliothèque numérique</p>
                  <h2 className="mt-1 text-2xl font-bold text-slate-950">
                    Mes livres ({myBooks.length})
                  </h2>
                </div>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-[#008b58]">
                  Téléchargements illimités à vie
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {myBooks.map((book) => {
                  const hasMultiDownloads = Boolean(book.downloads && book.downloads.length > 1);
                  const bundleFile = book.downloads?.find((d) => d.is_bundle);
                  const singleFiles = (book.downloads || []).filter((d) => !d.is_bundle);
                  return (
                    <div
                      key={book.slug}
                      className="flex flex-col sm:flex-row gap-5 rounded-2xl border-2 border-[#00a86b]/35 bg-white p-5 shadow-xs"
                    >
                      <img
                        src={book.cover_url}
                        alt={book.title}
                        className="w-28 h-auto shrink-0 self-start rounded-xl border border-slate-200 object-cover shadow-xs"
                      />
                      <div className="flex flex-1 flex-col justify-between gap-3">
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#008b58]">
                            <CheckCircle2 size={11} /> Acheté · {book.author}
                          </span>
                          <h3 className="mt-2 text-lg font-bold text-slate-950">{book.title}</h3>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">{book.short_description}</p>
                        </div>

                        {hasMultiDownloads ? (
                          <div className="space-y-2.5 pt-2 border-t border-slate-200/80">
                            <div className="flex flex-wrap gap-2">
                              {bundleFile && (
                                <a
                                  href={`/api/books/${encodeURIComponent(book.slug)}/pdf?file=${encodeURIComponent(bundleFile.id)}`}
                                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#00a86b] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#008b58]"
                                >
                                  <Download size={14} /> Tout télécharger (.ZIP)
                                </a>
                              )}
                              <Link
                                href={`/livres/${encodeURIComponent(book.slug)}`}
                                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 transition hover:border-[#00a86b] hover:text-[#008b58]"
                              >
                                <BookOpen size={14} /> Fiche complète
                              </Link>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {singleFiles.map((item) => (
                                <a
                                  key={item.id}
                                  href={`/api/books/${encodeURIComponent(book.slug)}/pdf?file=${encodeURIComponent(item.id)}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-[#0B2545] hover:border-[#00a86b] hover:bg-emerald-50 hover:text-[#008b58] transition"
                                >
                                  <Download size={11} />
                                  {item.id === "guide"
                                    ? "Commencez ici"
                                    : item.id.replace("livre-", "Livre ")}
                                </a>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200/80">
                            {book.has_interactive !== false && (
                              <Link
                                href={`/livres/${encodeURIComponent(book.slug)}/lire`}
                                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#00a86b] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#008b58]"
                              >
                                <BookOpen size={14} /> Ouvrir l’édition interactive
                              </Link>
                            )}
                            <a
                              href={`/api/books/${encodeURIComponent(book.slug)}/pdf`}
                              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 transition hover:border-[#00a86b] hover:text-[#008b58]"
                            >
                              <Download size={14} /> Télécharger le PDF
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Section 1 : Formations actives de l'apprenant */}
          {myActiveCourses.length > 0 && (
            <section className="kx-container pt-10 sm:pt-14">
              <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#008b58]">Accès illimité à vie</p>
                  <h2 className="mt-1 text-2xl font-bold text-slate-950">
                    Mes formations actives ({myActiveCourses.length})
                  </h2>
                </div>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-[#008b58]">
                  Ordre recommandé
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {myActiveCourses.map(([slug, course], index) => (
                  <div
                    key={slug}
                    className="group flex flex-col justify-between rounded-2xl border-2 border-[#00a86b]/40 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-[#00a86b] hover:shadow-md"
                  >
                    <div>
                      <div className="mb-4 flex items-center justify-between">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#00a86b]/15 text-[#008b58] font-black text-sm">
                          #{index + 1}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#008b58]">
                          <CheckCircle2 size={12} /> Accès actif
                        </span>
                      </div>

                      <h3 className="text-xl font-bold text-slate-950 transition group-hover:text-[#008b58]">
                        {course.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        {course.shortDescription}
                      </p>
                    </div>

                    <div className="mt-6 border-t border-slate-200/80 pt-4">
                      <Link
                        href={courseRoutes.dashboard(slug)}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#00a86b] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#008b58]"
                      >
                        <span>Continuer cette formation</span>
                        <ArrowRight size={14} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Section 2 : Autres formations du catalogue (toujours verrouillées avec prix et déblocage 1 clic) */}
          {otherCourses.length > 0 && (
            <section className="kx-container py-10 sm:py-14">
              <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#008b58]">Catalogue certifiant</p>
                  <h2 className="mt-1 text-2xl font-bold text-slate-950">
                    {myActiveCourses.length > 0
                      ? "Compléter mon parcours"
                      : "Débloquer une formation certifiante"}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/?tab=packs"
                    className="rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-[#008b58] hover:bg-[#00a86b] hover:text-white transition"
                  >
                    Voir les Packs -50 % →
                  </Link>
                  <span className="rounded-full border border-slate-200/80 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600">
                    {otherCourses.length} formation{otherCourses.length > 1 ? "s" : ""} à débloquer
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {otherCourses.map(([slug, course]) => (
                  <div
                    key={slug}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-[#00a86b]/60 hover:shadow-md"
                  >
                    <div>
                      <div className="mb-4 flex items-center justify-between">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500 group-hover:bg-emerald-50 group-hover:text-[#008b58] transition">
                          <Lock size={18} />
                        </span>
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-extrabold text-[#0B2545]">
                          {course.priceXof.toLocaleString("fr-FR")} FCFA
                        </span>
                      </div>

                      <h3 className="text-xl font-bold text-slate-950 transition group-hover:text-[#008b58]">
                        {course.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        {course.shortDescription}
                      </p>
                    </div>

                    <div className="mt-6 border-t border-slate-200/80 pt-4 flex flex-col gap-2">
                      {accessLoaded ? (
                        <>
                          <Link
                            href={`/checkout?course=${encodeURIComponent(slug)}`}
                            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0B2545] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#00a86b]"
                          >
                            <Lock size={13} />
                            <span>Débloquer ({course.priceXof.toLocaleString("fr-FR")} FCFA)</span>
                            <ArrowRight size={14} />
                          </Link>
                          <Link
                            href={course.landingPath}
                            className="inline-flex min-h-9 w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-[11px] font-bold text-slate-700 transition hover:border-[#00a86b] hover:bg-white hover:text-[#008b58]"
                          >
                            Voir le programme détaillé →
                          </Link>
                        </>
                      ) : (
                        <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
        <Footer />
      </div>
    );
  }

  // Vue 2 : Redirection directe dans le prochain module actif du parcours (sans page intermédiaire)
  return (
    <div className="min-h-screen bg-[#F4F7FA] text-slate-950 flex items-center justify-center p-6 antialiased">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg">
        {redirectError ? (
          <>
            <p className="text-base font-extrabold text-[#0B2545]">{redirectError}</p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                href={courseRoutes.modules(courseSlug)}
                className="inline-flex h-10 items-center justify-center rounded-full bg-[#00a86b] px-5 text-xs font-bold text-white hover:bg-[#008b58] transition"
              >
                Voir les modules
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex h-10 items-center justify-center rounded-full border border-slate-200 px-5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                Mes formations
              </Link>
            </div>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#00a86b]" />
            <p className="mt-4 text-sm font-extrabold text-[#0B2545]">
              Ouverture de {courseMeta.title}…
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Reprise directe sur ton prochain module actif.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
