"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Compass, TrendingUp, X } from "lucide-react";
import { getContextualCourseRecommendation } from "@/lib/careerIntelligence";
import { trackCustomInteraction } from "@/lib/tracking";

type Props = {
  courseSlug: string;
  moduleOrder: number;
  moduleTitle: string;
  activeCourseSlugs: string[];
  ownedBookSlugs: string[];
  justValidated: boolean;
  rightPanelOpen?: boolean;
};

const COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12h par recommandation pour rester intelligent et jamais intrusif

export default function SmartCareerNotification({
  courseSlug,
  moduleOrder,
  moduleTitle,
  activeCourseSlugs,
  ownedBookSlugs,
  justValidated,
  rightPanelOpen = false,
}: Props) {
  const [visible, setVisible] = useState(false);
  const [triggerReason, setTriggerReason] = useState<"quiz" | "reading">("reading");

  const recommendation = useMemo(
    () =>
      getContextualCourseRecommendation({
        currentCourseSlug: courseSlug,
        moduleOrder,
        activeCourseSlugs,
        ownedBookSlugs,
      }),
    [courseSlug, moduleOrder, activeCourseSlugs, ownedBookSlugs]
  );

  const storageKey = recommendation ? `koryxa_smart_coach_seen_${recommendation.id}` : "";

  const isWithinCooldown = () => {
    if (!storageKey || typeof window === "undefined") return true;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return false;
      const last = Number(raw);
      return Number.isFinite(last) && Date.now() - last < COOLDOWN_MS;
    } catch {
      return false;
    }
  };

  const markSeen = () => {
    if (!storageKey || typeof window === "undefined") return;
    try {
      localStorage.setItem(storageKey, String(Date.now()));
    } catch {}
  };

  // Déclencheur 1 : Pic de réussite juste après validation d'un QCM (module validé !)
  useEffect(() => {
    if (!recommendation || !justValidated) return;
    if (isWithinCooldown()) return;
    const timer = window.setTimeout(() => {
      setTriggerReason("quiz");
      setVisible(true);
      trackCustomInteraction("SmartCoachImpression", {
        trigger: "quiz_validated",
        source_course: courseSlug,
        module_order: moduleOrder,
        target_slug: recommendation.targetSlug,
      });
    }, 1800);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [justValidated, recommendation?.id]);

  // Déclencheur 2 : En pleine lecture active après 75 secondes sur le module (discret & contextuel)
  useEffect(() => {
    if (!recommendation) return;
    setVisible(false);
    if (isWithinCooldown()) return;
    const timer = window.setTimeout(() => {
      setTriggerReason("reading");
      setVisible(true);
      trackCustomInteraction("SmartCoachImpression", {
        trigger: "active_reading",
        source_course: courseSlug,
        module_order: moduleOrder,
        target_slug: recommendation.targetSlug,
      });
    }, 75000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseSlug, moduleOrder, recommendation?.id]);

  if (!visible || !recommendation) return null;

  const dismiss = () => {
    markSeen();
    setVisible(false);
  };

  return (
    <aside
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 z-40 w-[calc(100vw-1.5rem)] max-w-sm rounded-2xl border border-emerald-200/90 bg-white p-4 shadow-[0_12px_36px_rgba(11,37,69,0.16)] transition-all duration-300 ${
        rightPanelOpen
          ? "right-3 lg:right-[400px] xl:right-[440px]"
          : "right-3 sm:right-6"
      }`}
    >
      {/* En-tête */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#008b58]">
            {triggerReason === "quiz" ? <TrendingUp size={16} /> : <Compass size={16} />}
          </span>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#008b58]">
              {triggerReason === "quiz"
                ? `Bravo sur M${moduleOrder} · Prochaine étape`
                : recommendation.badge}
            </p>
            <p className="text-xs font-extrabold text-[#0B2545] leading-snug">
              {recommendation.headline}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Fermer la suggestion"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
        >
          <X size={15} />
        </button>
      </div>

      {/* Pourquoi maintenant (raison métier personnalisée) */}
      <div className="mt-3 rounded-xl bg-[#F8FAFC] border border-slate-100 p-3 space-y-1.5">
        <p className="text-[11px] font-bold text-[#0B2545]">
          Pourquoi faire évoluer ton profil maintenant ?
        </p>
        <p className="text-xs leading-relaxed text-slate-600">{recommendation.whyNow}</p>
        <p className="text-[11px] font-semibold text-[#008b58]">
          Impact profil : {recommendation.careerImpact}
        </p>
      </div>

      {recommendation.savingsNote && (
        <p className="mt-2 text-[11px] font-semibold text-slate-500">
          {recommendation.savingsNote}
        </p>
      )}

      {/* Actions */}
      <div className="mt-3 flex items-center gap-2">
        <Link
          href={recommendation.ctaHref}
          onClick={() => {
            markSeen();
            trackCustomInteraction("SmartCoachClick", {
              trigger: triggerReason,
              source_course: courseSlug,
              module_title: moduleTitle,
              target_slug: recommendation.targetSlug,
              price_xof: recommendation.priceXof,
            });
          }}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#00a86b] px-3.5 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-[#008b58] transition"
        >
          <span>{recommendation.ctaLabel}</span>
          <ArrowRight size={13} />
        </Link>
        <Link
          href={recommendation.detailsHref}
          onClick={() => {
            markSeen();
            trackCustomInteraction("SmartCoachDetailsClick", {
              source_course: courseSlug,
              target_slug: recommendation.targetSlug,
            });
          }}
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] hover:text-[#008b58] transition"
        >
          Voir
        </Link>
      </div>
    </aside>
  );
}
