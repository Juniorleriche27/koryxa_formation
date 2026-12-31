"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Database,
  Download,
  ExternalLink,
  FileText,
  FlaskConical,
  Link2,
  Lock,
  Menu,
  MessageSquare,
  PlayCircle,
  RefreshCw,
  X,
} from "lucide-react";
import { booksAPI, commerceAPI, getApiErrorMessage, modulesAPI, notebookAPI, validationAPI, type UserBookLibraryItem } from "@/lib/api";
import {
  DEFAULT_COURSE_SLUG,
  EXCEL_DATA_ANALYST_COURSE_SLUG,
  POWER_BI_DATA_ANALYST_COURSE_SLUG,
  SQL_DATA_ANALYST_COURSE_SLUG,
  LLM_RAG_COURSE_SLUG,
  ORDERED_COURSE_SLUGS,
  courseCatalog,
  courseRoutes,
  readCourseSlug,
  type CourseSlug,
} from "@/lib/courseConfig";
import { moduleZeroCells, moduleZeroResources } from "@/lib/moduleZeroContent";
import type { Module, ModuleStatus } from "@/types";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import LearnerCourseContext from "@/components/learner/LearnerCourseContext";
import Badge from "@/components/ui/Badge";
import NotebookViewer, { NotebookCell } from "@/components/modules/NotebookViewer";
import AIAssistant from "@/components/modules/AIAssistant";
import QuizBlock, { type QuizResult } from "@/components/modules/QuizBlock";
import DocumentViewer from "@/components/modules/DocumentViewer";
import CourseLearningContent, { type LearningStepItem } from "@/components/modules/CourseLearningContent";
import SmartCareerNotification from "@/components/learner/SmartCareerNotification";

function isModuleZero(module: Module | null) {
  return module?.order_index === 0;
}

function isPythonNotebookModule(courseSlug: string, module: Module | null) {
  return courseSlug === DEFAULT_COURSE_SLUG && !!module && module.order_index >= 1 && module.order_index <= 7;
}

function normalizeNotebookSource(source: unknown): string {
  if (Array.isArray(source)) return source.join("");
  return typeof source === "string" ? source : "";
}

function normalizeNotebookOutputs(outputs: unknown): NotebookCell["outputs"] {
  if (!Array.isArray(outputs)) return [];
  return outputs.reduce<NotebookCell["outputs"]>((normalized, output) => {
    if (!output || typeof output !== "object") return normalized;
    const value = output as Record<string, unknown>;
    const data = value.data && typeof value.data === "object" ? (value.data as Record<string, unknown>) : {};
    if (data["image/png"]) {
      normalized.push({ type: "image", data: normalizeNotebookSource(data["image/png"]) });
      return normalized;
    }
    if (data["text/html"]) {
      normalized.push({ type: "html", data: normalizeNotebookSource(data["text/html"]) });
      return normalized;
    }
    const text = value.text ?? data["text/plain"];
    if (text) normalized.push({ type: "text", data: normalizeNotebookSource(text) });
    return normalized;
  }, []);
}

function parseNotebookCells(payload: unknown): NotebookCell[] {
  if (!payload || typeof payload !== "object") return [];
  const rawCells = (payload as { cells?: unknown }).cells;
  if (!Array.isArray(rawCells)) return [];
  return rawCells.flatMap((cell) => {
    if (!cell || typeof cell !== "object") return [];
    const value = cell as Record<string, unknown>;
    const cellType = value.cell_type;
    if (cellType !== "markdown" && cellType !== "code" && cellType !== "raw") return [];
    return [
      {
        cell_type: cellType,
        source: normalizeNotebookSource(value.source),
        outputs: normalizeNotebookOutputs(value.outputs),
      } satisfies NotebookCell,
    ];
  });
}

function getYouTubeId(url: string) {
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/))([^&?/\s]{11})/);
  return match?.[1] ?? null;
}

export default function ModuleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [courseSlug, setCourseSlug] = useState(DEFAULT_COURSE_SLUG);
  const [module, setModule] = useState<Module | null>(null);
  const [allModules, setAllModules] = useState<Module[]>([]);
  const [moduleLoading, setModuleLoading] = useState(true);
  const [moduleError, setModuleError] = useState("");
  const [cells, setCells] = useState<NotebookCell[]>([]);
  const [loadingNb, setLoadingNb] = useState(false);
  const [tab, setTab] = useState<"cours" | "ressources">("cours");
  const [moduleStatus, setModuleStatus] = useState<ModuleStatus | null>(null);
  const [moduleStatuses, setModuleStatuses] = useState<ModuleStatus[]>([]);
  const [statusError, setStatusError] = useState("");
  const [tunnelSteps, setTunnelSteps] = useState<LearningStepItem[]>([]);
  const [activeStepId, setActiveStepId] = useState<string>("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [courseSwitcherOpen, setCourseSwitcherOpen] = useState(false);
  const [activeCourseSlugs, setActiveCourseSlugs] = useState<string[]>([]);
  const [myBooks, setMyBooks] = useState<UserBookLibraryItem[]>([]);
  const [justValidated, setJustValidated] = useState(false);

  useEffect(() => {
    commerceAPI
      .listMyActiveCourseSlugs()
      .then((res) => {
        if (Array.isArray(res.data?.active_course_slugs)) {
          setActiveCourseSlugs(res.data.active_course_slugs);
        }
      })
      .catch(() => undefined);
    booksAPI
      .getMyLibrary()
      .then((res) => {
        if (Array.isArray(res.data?.books)) {
          setMyBooks(res.data.books);
        }
      })
      .catch(() => undefined);
  }, []);

  const refreshModuleStatus = useCallback(
    async (selectedCourse: string) => {
      try {
        setStatusError("");
        const response = await validationAPI.getModuleStatuses(selectedCourse);
        const statuses = (response.data.modules || []) as ModuleStatus[];
        setModuleStatuses(statuses);
        setModuleStatus(statuses.find((status) => status.module_id === id) || null);
      } catch (err) {
        setStatusError(getApiErrorMessage(err));
      }
    },
    [id]
  );

  const handleModuleValidated = useCallback(
    (result?: QuizResult) => {
      setJustValidated(true);
      const best = result?.score ?? undefined;
      setModuleStatus((prev) => ({
        module_id: id,
        order_index: prev?.order_index ?? module?.order_index ?? 0,
        title: prev?.title ?? module?.title ?? "",
        status: "validated",
        is_accessible: true,
        is_validated: true,
        quiz_best_score:
          typeof best === "number"
            ? Math.max(best, Number(prev?.quiz_best_score ?? 0))
            : prev?.quiz_best_score ?? null,
        quiz_pass_score: prev?.quiz_pass_score ?? module?.quiz_pass_score ?? 12,
      }));
      setModuleStatuses((prev) => {
        const currentOrder = module?.order_index ?? prev.find((s) => s.module_id === id)?.order_index ?? 0;
        if (prev.length === 0 && allModules.length > 0) {
          return allModules.map((m) => ({
            module_id: m.id,
            order_index: m.order_index,
            title: m.title,
            status:
              m.id === id
                ? "validated"
                : m.order_index === currentOrder + 1
                ? "available"
                : m.order_index === 0
                ? "available"
                : "locked",
            is_accessible: m.order_index <= currentOrder + 1,
            is_validated: m.id === id,
            quiz_best_score: m.id === id && typeof best === "number" ? best : null,
            quiz_pass_score: m.quiz_pass_score ?? 12,
          }));
        }
        return prev.map((s) => {
          if (s.module_id === id) {
            return {
              ...s,
              status: "validated",
              is_accessible: true,
              is_validated: true,
              quiz_best_score:
                typeof best === "number"
                  ? Math.max(best, Number(s.quiz_best_score ?? 0))
                  : s.quiz_best_score ?? null,
            };
          }
          if (Number(s.order_index ?? -1) === Number(currentOrder) + 1 && !s.is_validated) {
            return {
              ...s,
              status: "available",
              is_accessible: true,
            };
          }
          return s;
        });
      });
      refreshModuleStatus(courseSlug);
    },
    [allModules, courseSlug, id, module, refreshModuleStatus]
  );

  useEffect(() => {
    const requestedCourse = readCourseSlug(window.location.search);
    setCourseSlug(requestedCourse);
    setModuleLoading(true);
    setModuleError("");
    setActiveStepId("");
    setTunnelSteps([]);
    setJustValidated(false);

    modulesAPI
      .getOne(id, requestedCourse)
      .then((response) => setModule(response.data))
      .catch(() => setModuleError("Impossible de charger ce module."))
      .finally(() => setModuleLoading(false));

    modulesAPI
      .getAll(requestedCourse)
      .then((response) => setAllModules(response.data || []))
      .catch(() => setAllModules([]));

    refreshModuleStatus(requestedCourse);
  }, [id, refreshModuleStatus]);

  useEffect(() => {
    if (!module || courseSlug !== DEFAULT_COURSE_SLUG) return;

    let cancelled = false;
    const loadNotebook = async () => {
      setLoadingNb(true);
      setCells([]);

      try {
        const response = await notebookAPI.getContent(id);
        const loadedCells = parseNotebookCells(response.data);
        if (!cancelled && loadedCells.length > 0) {
          setCells(loadedCells);
          return;
        }
      } catch {}

      if (isModuleZero(module)) {
        if (!cancelled) setCells(moduleZeroCells);
        return;
      }

      if (isPythonNotebookModule(courseSlug, module)) {
        const notebookResource = module.resources?.find(
          (resource) => resource.type === "notebook" || resource.url.toLowerCase().includes(".ipynb")
        );
        if (notebookResource) {
          try {
            const response = await fetch(notebookResource.url, { cache: "no-store" });
            if (!response.ok) throw new Error("Notebook indisponible");
            const loadedCells = parseNotebookCells(await response.json());
            if (!cancelled && loadedCells.length > 0) {
              setCells(loadedCells);
              return;
            }
          } catch {}
        }
      }

      if (!cancelled) setCells([]);
    };

    loadNotebook().finally(() => {
      if (!cancelled) setLoadingNb(false);
    });

    return () => {
      cancelled = true;
    };
  }, [module, id, courseSlug]);

  const handleStepsReady = useCallback((steps: LearningStepItem[]) => {
    setTunnelSteps(steps);
    setActiveStepId((prev) => (prev && steps.some((s) => s.id === prev) ? prev : steps[0]?.id || ""));
  }, []);

  if (!module) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] text-slate-950 flex flex-col antialiased">
        <LearnerCourseContext courseSlug={courseSlug} current="module" compact />
        <main className="kx-container flex flex-1 items-center justify-center py-12">
          {moduleError ? (
            <div role="alert" className="w-full max-w-xl rounded-3xl border border-red-200 bg-red-50/90 px-6 py-10 text-center text-red-950 shadow-xl">
              <AlertTriangle className="mx-auto h-9 w-9 text-red-600" />
              <p className="mt-4 text-xl font-black">{moduleError}</p>
              <p className="mt-2 text-sm leading-6 text-red-800">Le module peut être indisponible ou ne pas appartenir à ce parcours.</p>
              <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                <Link href={courseRoutes.modules(courseSlug)} className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-900 px-5 text-sm font-black text-white hover:bg-slate-800 transition">
                  Retour au parcours
                </Link>
                <button type="button" onClick={() => window.location.reload()} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-black text-slate-700 hover:bg-slate-50 transition">
                  <RefreshCw size={16} /> Réessayer
                </button>
              </div>
            </div>
          ) : (
            <div aria-live="polite" aria-busy={moduleLoading} className="rounded-3xl border border-slate-200 bg-white px-8 py-10 text-center shadow-lg">
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }} className="mx-auto h-8 w-8 rounded-full border-2 border-[#00a86b] border-t-transparent" />
              <p className="mt-4 text-sm font-bold text-slate-700">Préparation du module…</p>
            </div>
          )}
        </main>
      </div>
    );
  }

  const downloadUrl = notebookAPI.getDownloadUrl(id);
  // Interface de lecture 3 colonnes épurée et unifiée sur toutes les formations (sans double navbar/footer)
  const dedicatedLearnerLayout = true;
  const completed = Boolean(moduleStatus?.is_validated);
  const isLocked =
    module.order_index > 0 &&
    (!moduleStatus || moduleStatus.status === "locked" || moduleStatus.is_accessible === false);
  const hasFallbackModuleZero = isModuleZero(module) && cells === moduleZeroCells;
  const videos = module.resources?.filter((resource) => resource.type === "video") ?? [];
  const others = module.resources?.filter((resource) => resource.type !== "video") ?? [];
  const previousModuleStatus =
    moduleStatuses.find((status) => Number(status.order_index ?? -1) === Number(module.order_index ?? -1) - 1) || null;
  const nextModuleStatus =
    moduleStatuses.find((status) => Number(status.order_index ?? -1) === Number(module.order_index ?? -1) + 1) || null;
  const canGoToNextModule = Boolean(
    completed &&
      nextModuleStatus?.module_id &&
      nextModuleStatus.is_accessible !== false &&
      nextModuleStatus.status !== "locked"
  );

  // Construire la liste unifiée des 12 modules pour le sidebar
  const sidebarModules = (allModules.length > 0
    ? allModules.map((m) => {
        const st = moduleStatuses.find((s) => s.module_id === m.id);
        const mLocked = m.order_index > 0 && (!st || st.status === "locked" || st.is_accessible === false);
        return {
          id: m.id,
          order_index: m.order_index,
          title: m.title,
          validated: Boolean(st?.is_validated),
          locked: mLocked,
        };
      })
    : moduleStatuses.map((s) => ({
        id: s.module_id,
        order_index: Number(s.order_index ?? 0),
        title: s.title || `Module ${s.order_index}`,
        validated: Boolean(s.is_validated),
        locked: Number(s.order_index ?? 0) > 0 && (s.status === "locked" || s.is_accessible === false),
      }))
  ).sort((a, b) => a.order_index - b.order_index);

  const totalModulesCount = sidebarModules.length || 12;
  const validatedCount = sidebarModules.filter((m) => m.validated).length;
  const progressPct = Math.round((validatedCount / Math.max(1, totalModulesCount)) * 100);
  const courseMeta = courseCatalog[courseSlug as CourseSlug];

  const renderStepIcon = (kind: LearningStepItem["kind"]) => {
    if (kind === "lab") return <Database size={13} className="shrink-0" />;
    if (kind === "practice") return <FlaskConical size={13} className="shrink-0" />;
    if (kind === "quiz") return <ClipboardCheck size={13} className="shrink-0" />;
    return <BookOpenCheck size={13} className="shrink-0" />;
  };

  const activeCourseSet = new Set(activeCourseSlugs);
  // Le parcours ouvert est forcément considéré actif dans le switcher si l'apprenant y a accès
  activeCourseSet.add(courseSlug);
  const unlockedCourses = ORDERED_COURSE_SLUGS.filter((slug) => activeCourseSet.has(slug));
  const lockedCourses = ORDERED_COURSE_SLUGS.filter((slug) => !activeCourseSet.has(slug));

  const renderSidebarBody = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      {/* En-tête du sidebar : Sélecteur déroulant de formations (actives + verrouillées) + Barre de progression */}
      <div className="border-b border-slate-100 p-4 space-y-2.5">
        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#008b58]">
          Parcours actif
        </p>

        {/* Bouton sélecteur déroulant */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setCourseSwitcherOpen((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-left transition hover:border-[#00a86b] hover:bg-white"
            aria-expanded={courseSwitcherOpen}
          >
            <span className="text-xs font-extrabold text-[#0B2545] leading-snug line-clamp-2">
              {courseMeta?.title || "Formation KORYXA"}
            </span>
            <ChevronDown
              size={15}
              className={`shrink-0 text-slate-500 transition-transform duration-200 ${
                courseSwitcherOpen ? "rotate-180 text-[#008b58]" : ""
              }`}
            />
          </button>

          {courseSwitcherOpen && (
            <div className="mt-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg space-y-2.5 max-h-[60vh] overflow-y-auto">
              {/* Groupe 1 : Formations débloquées */}
              <div>
                <p className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#008b58]">
                  Mes formations ({unlockedCourses.length})
                </p>
                <div className="space-y-0.5">
                  {unlockedCourses.map((slug) => {
                    const meta = courseCatalog[slug];
                    const isCurrentCourse = slug === courseSlug;
                    return (
                      <Link
                        key={slug}
                        href={courseRoutes.dashboard(slug)}
                        onClick={() => {
                          setCourseSwitcherOpen(false);
                          onNavigate?.();
                        }}
                        className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition ${
                          isCurrentCourse
                            ? "bg-emerald-50 font-extrabold text-[#008b58]"
                            : "font-semibold text-[#0B2545] hover:bg-slate-50"
                        }`}
                      >
                        <span className="line-clamp-1">{meta.title}</span>
                        <CheckCircle2 size={13} className="shrink-0 text-[#00a86b]" />
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Groupe 2 : Autres formations verrouillées (upsell) */}
              {lockedCourses.length > 0 && (
                <div className="border-t border-slate-100 pt-2">
                  <div className="flex items-center justify-between px-2 py-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Autres formations ({lockedCourses.length})
                    </p>
                    <Link
                      href="/?tab=packs"
                      onClick={() => {
                        setCourseSwitcherOpen(false);
                        onNavigate?.();
                      }}
                      className="text-[10px] font-extrabold text-[#008b58] hover:underline"
                    >
                      Packs -50 %
                    </Link>
                  </div>
                  <div className="space-y-0.5">
                    {lockedCourses.map((slug) => {
                      const meta = courseCatalog[slug];
                      return (
                        <Link
                          key={slug}
                          href={`/checkout?course=${encodeURIComponent(slug)}`}
                          onClick={() => {
                            setCourseSwitcherOpen(false);
                            onNavigate?.();
                          }}
                          className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs text-slate-500 hover:bg-slate-50 hover:text-[#0B2545] transition"
                          title={`Débloquer ${meta.title} (${meta.priceXof.toLocaleString("fr-FR")} FCFA)`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            <Lock size={11} className="shrink-0 text-slate-400" />
                            <span className="truncate font-medium">{meta.title}</span>
                          </span>
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            {meta.priceXof.toLocaleString("fr-FR")} F
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Groupe 3 : Mes livres achetés */}
              {myBooks.length > 0 && (
                <div className="border-t border-slate-100 pt-2">
                  <p className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Mes livres ({myBooks.length})
                  </p>
                  <div className="space-y-0.5">
                    {myBooks.map((b) => (
                      <Link
                        key={b.slug}
                        href={b.has_interactive !== false ? `/livres/${encodeURIComponent(b.slug)}/lire` : "/dashboard"}
                        onClick={() => {
                          setCourseSwitcherOpen(false);
                          onNavigate?.();
                        }}
                        className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#0B2545] hover:bg-emerald-50 hover:text-[#008b58] transition"
                      >
                        <BookOpen size={12} className="shrink-0 text-[#00a86b]" />
                        <span className="truncate">{b.title}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>
              {validatedCount} / {totalModulesCount} modules validés
            </span>
            <span className="text-[#008b58]">{progressPct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#00a86b] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {statusError && (
            <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900">
              <p className="font-bold">Progression non synchronisée</p>
              <p className="mt-0.5 text-[10px] leading-snug text-amber-800/90 break-words line-clamp-2" title={statusError}>
                {statusError}
              </p>
              <button
                type="button"
                onClick={() => refreshModuleStatus(courseSlug)}
                className="mt-1 inline-flex items-center gap-1 font-extrabold text-[#0B2545] underline"
              >
                <RefreshCw size={11} /> Actualiser la progression
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Liste des 12 modules + Tunnel déplié du module actif */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        {sidebarModules.map((m) => {
          const isCurrent = m.id === id;
          return (
            <div key={m.id} className="space-y-1">
              {m.locked ? (
                <div className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-slate-400 cursor-not-allowed">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-bold text-slate-400">
                    <Lock size={11} />
                  </span>
                  <span className="text-xs font-medium line-clamp-1">
                    M{m.order_index} · {m.title}
                  </span>
                </div>
              ) : (
                <Link
                  href={courseRoutes.module(m.id, courseSlug)}
                  onClick={onNavigate}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 transition ${
                    isCurrent
                      ? "bg-[#0B2545] text-white shadow-xs"
                      : m.validated
                      ? "text-[#0B2545] hover:bg-emerald-50"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold ${
                      isCurrent
                        ? "bg-[#00a86b] text-white"
                        : m.validated
                        ? "bg-emerald-100 text-[#008b58]"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {m.validated ? "✓" : `M${m.order_index}`}
                  </span>
                  <span className="text-xs font-bold leading-snug line-clamp-2 flex-1">
                    {m.title}
                  </span>
                </Link>
              )}

              {/* Sous-étapes du tunnel pour le module actif */}
              {isCurrent && !isLocked && tunnelSteps.length > 0 && tab === "cours" && (
                <div className="ml-4 border-l-2 border-emerald-200 pl-2.5 py-1 space-y-1">
                  {tunnelSteps.map((step) => {
                    const stepActive = step.id === activeStepId;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => {
                          setActiveStepId(step.id);
                          setTab("cours");
                          onNavigate?.();
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] transition ${
                          stepActive
                            ? "bg-emerald-50 font-extrabold text-[#008b58]"
                            : "font-semibold text-slate-500 hover:bg-slate-100 hover:text-[#0B2545]"
                        }`}
                      >
                        {renderStepIcon(step.kind)}
                        <span className="line-clamp-1 flex-1">{step.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pied de sidebar : Certificat */}
      <div className="border-t border-slate-100 p-3">
        <Link
          href={`/certificate?course=${encodeURIComponent(courseSlug)}`}
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-xl bg-[#F4F7FA] px-3.5 py-2.5 text-xs font-bold text-[#0B2545] hover:bg-emerald-50 hover:text-[#008b58] transition"
        >
          <Award size={15} className="text-[#00a86b]" />
          <span>Certificat officiel</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-slate-950 flex flex-col antialiased">
      {!dedicatedLearnerLayout && <Navbar />}
      <LearnerCourseContext courseSlug={courseSlug} current="module" compact />

      {/* Tiroir mobile du programme (12 modules) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-[#0B1528]/60 backdrop-blur-xs"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="h-full w-[85%] max-w-xs bg-white shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#0B2545]">
                Programme ({totalModulesCount} modules)
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              {renderSidebarBody(() => setMobileMenuOpen(false))}
            </div>
          </div>
        </div>
      )}

      {/* Disposition App Formation 3 colonnes : Sidebar gauche (12 modules) + Tunnel dynamique + Panneau Tuteur IA à droite */}
      <div className="flex w-full flex-1">
        <aside className="hidden lg:block w-72 xl:w-80 shrink-0 border-r border-slate-200/80 bg-white">
          <div className="sticky top-[61px] h-[calc(100vh-61px)]">
            {renderSidebarBody()}
          </div>
        </aside>

        <main className="flex-1 min-w-0 px-3.5 py-5 sm:px-6 sm:py-6 lg:px-8 transition-all duration-300">
          <div className="mx-auto max-w-4xl space-y-5">
            {/* Barre compacte de titre du module (on arrive tout de suite dans le cours !) */}
            <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(true)}
                    className="lg:hidden inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#0B2545]"
                  >
                    <Menu size={14} /> Programme (M{module.order_index}/{totalModulesCount - 1})
                  </button>
                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-[#008b58]">
                    Module {module.order_index}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                    <Clock size={12} /> {module.duration}
                  </span>
                  {completed && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-[#008b58]">
                      <CheckCircle2 size={12} /> Validé
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {previousModuleStatus?.module_id && (
                    <Link
                      href={courseRoutes.module(previousModuleStatus.module_id, courseSlug)}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-600 hover:border-[#0B2545] hover:text-[#0B2545] transition"
                    >
                      <ChevronLeft size={13} /> M{previousModuleStatus.order_index}
                    </Link>
                  )}
                  {courseSlug === DEFAULT_COURSE_SLUG && !hasFallbackModuleZero && (
                    <a
                      href={downloadUrl}
                      download
                      className="inline-flex items-center gap-1 rounded-full bg-[#00a86b] px-3 py-1 text-xs font-bold text-white hover:bg-[#008b58] transition"
                    >
                      <Download size={12} /> .ipynb
                    </a>
                  )}
                  <div className="inline-flex rounded-full bg-slate-100 p-0.5">
                    <button
                      type="button"
                      onClick={() => setTab("cours")}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition ${
                        tab === "cours" ? "bg-white text-[#0B2545] shadow-2xs" : "text-slate-500"
                      }`}
                    >
                      <FileText size={12} /> Cours
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("ressources")}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition ${
                        tab === "ressources" ? "bg-white text-[#0B2545] shadow-2xs" : "text-slate-500"
                      }`}
                    >
                      <Link2 size={12} /> Liens
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAiOpen((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                      aiOpen
                        ? "bg-[#0B2545] text-white shadow-xs"
                        : "border border-emerald-200 bg-emerald-50 text-[#008b58] hover:bg-[#00a86b] hover:text-white"
                    }`}
                    title="Ouvrir ou fermer le panneau Tuteur à droite"
                  >
                    <MessageSquare size={13} />
                    <span>Tuteur</span>
                  </button>
                </div>
              </div>

              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B2545]">
                  {module.title}
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {module.description}
                </p>
              </div>
            </div>

            {/* Contenu principal du Tunnel */}
            {tab === "cours" && (
              <>
                {isLocked ? (
                  <div className="rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center text-slate-600 shadow-xs">
                    <Lock size={40} className="mx-auto mb-4 text-slate-400" />
                    <p className="text-xl font-extrabold text-[#0B2545]">Module verrouillé</p>
                    <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
                      Valide le QCM du module précédent (≥ 12/20) pour débloquer automatiquement cette étape.
                    </p>
                    {previousModuleStatus?.module_id && (
                      <Link
                        href={courseRoutes.module(previousModuleStatus.module_id, courseSlug)}
                        className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#0B2545] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#00a86b] transition"
                      >
                        <ChevronLeft size={15} /> Revenir au module précédent
                      </Link>
                    )}
                  </div>
                ) : (
                  <CourseLearningContent
                    courseSlug={courseSlug}
                    moduleId={id}
                    moduleOrder={module.order_index}
                    completed={completed}
                    passScore={moduleStatus?.quiz_pass_score || module.quiz_pass_score || 12}
                    bestScore={moduleStatus?.quiz_best_score ?? null}
                    onValidated={handleModuleValidated}
                    activeStepId={activeStepId}
                    onSelectStep={setActiveStepId}
                    onStepsReady={handleStepsReady}
                    nextModuleHref={
                      nextModuleStatus?.module_id
                        ? courseRoutes.module(nextModuleStatus.module_id, courseSlug)
                        : null
                    }
                    nextModuleTitle={
                      nextModuleStatus
                        ? `Module ${nextModuleStatus.order_index} : ${nextModuleStatus.title || "Suite du parcours"}`
                        : null
                    }
                    rightPanelOpen={aiOpen}
                  />
                )}
              </>
            )}

            {/* Onglet Ressources / Liens externes */}
            {tab === "ressources" && (
              <div className="space-y-4">
                {videos.length > 0 && (
                  <div className="space-y-4">
                    {videos.map((resource) => {
                      const youtubeId = getYouTubeId(resource.url);
                      return (
                        <div key={resource.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-[#0B1528]">
                          {resource.title && (
                            <div className="border-b border-white/10 px-5 py-3.5 text-white">
                              <p className="text-sm font-bold">{resource.title}</p>
                            </div>
                          )}
                          {youtubeId ? (
                            <div className="aspect-video">
                              <iframe
                                src={`https://www.youtube.com/embed/${youtubeId}`}
                                title={resource.title}
                                allowFullScreen
                                className="h-full w-full"
                              />
                            </div>
                          ) : (
                            <a href={resource.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-4 text-white">
                              <PlayCircle size={22} className="text-emerald-300" />
                              <span className="text-sm font-bold">Ouvrir la vidéo</span>
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {others.map((resource) => (
                  <a
                    key={resource.id}
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-[#00a86b] transition"
                  >
                    <Badge color="blue">{resource.type}</Badge>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-[#0B2545]">{resource.title}</span>
                      {resource.description && (
                        <span className="mt-1 block text-xs text-slate-600">{resource.description}</span>
                      )}
                    </span>
                    <ExternalLink size={16} className="mt-0.5 shrink-0 text-slate-400" />
                  </a>
                ))}

                {isModuleZero(module) &&
                  courseSlug === DEFAULT_COURSE_SLUG &&
                  moduleZeroResources.map((resource) => (
                    <a
                      key={resource.url}
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-[#00a86b] transition"
                    >
                      <Badge color="green">{resource.type}</Badge>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-[#0B2545]">{resource.title}</span>
                        <span className="mt-1 block text-xs text-slate-600">{resource.description}</span>
                      </span>
                      <ExternalLink size={16} className="mt-0.5 shrink-0 text-slate-400" />
                    </a>
                  ))}

                {others.length === 0 && videos.length === 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                    Toutes les ressources de ce module sont directement intégrées dans l&apos;étape <strong>Pratique</strong> du cours.
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* Panneau Tuteur IA latéral dynamique (repousse le cours sur desktop, plein écran sur mobile) */}
        <AIAssistant
          moduleId={id}
          moduleTitle={module.title}
          courseSlug={courseSlug}
          courseTitle={courseMeta?.title || "KORYXA Formation"}
          open={aiOpen}
          onOpenChange={setAiOpen}
        />

        {/* Notification intelligente d'évolution de profil (en lecture active ou juste après QCM réussi) */}
        <SmartCareerNotification
          courseSlug={courseSlug}
          moduleOrder={module.order_index}
          moduleTitle={module.title}
          activeCourseSlugs={activeCourseSlugs}
          ownedBookSlugs={myBooks.map((b) => b.slug)}
          justValidated={justValidated}
          rightPanelOpen={aiOpen}
        />
      </div>

      {!dedicatedLearnerLayout && <Footer />}
    </div>
  );
}
