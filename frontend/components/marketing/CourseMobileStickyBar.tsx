"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

type Props = {
  slug: string;
  priceFcfa: number;
  oldPriceFcfa: number;
};

export default function CourseMobileStickyBar({ slug, priceFcfa, oldPriceFcfa }: Props) {
  const [primaryVisible, setPrimaryVisible] = useState(true);
  const [bottomVisible, setBottomVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") return;
    const primaryEl = document.getElementById("course-primary-cta");
    const bottomEl = document.getElementById("course-bottom-cta");
    if (!primaryEl && !bottomEl) return;

    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === primaryEl) setPrimaryVisible(entry.isIntersecting);
          if (entry.target === bottomEl) setBottomVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.15 }
    );

    if (primaryEl) obs.observe(primaryEl);
    if (bottomEl) obs.observe(bottomEl);
    return () => obs.disconnect();
  }, [slug]);

  if (primaryVisible || bottomVisible) return null;

  return (
    <div className="fixed bottom-0 inset-x-0 md:bottom-5 z-50 pointer-events-none flex justify-center md:px-4">
      <div className="koryxa-sticky-enter pointer-events-auto w-full md:w-auto md:min-w-[540px] border-t-2 md:border-2 border-[#F97316] bg-[#0B2545] px-4 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] md:py-3 md:px-5 md:rounded-2xl shadow-[0_-10px_32px_rgba(11,37,69,0.34)] md:shadow-[0_14px_40px_rgba(11,37,69,0.35)]">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300 truncate">
              Accès immédiat &amp; à vie
            </p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-white whitespace-nowrap leading-none">
                {priceFcfa.toLocaleString("fr-FR")} FCFA
              </span>
              {oldPriceFcfa > priceFcfa && (
                <span className="text-xs font-semibold text-slate-300/80 line-through whitespace-nowrap">
                  {oldPriceFcfa.toLocaleString("fr-FR")} F
                </span>
              )}
            </div>
          </div>
          <Link
            href={`/checkout?course=${encodeURIComponent(slug)}`}
            className="koryxa-cta-pro inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#F59E0B] px-5 sm:px-6 text-[13px] font-extrabold text-white transition active:scale-95"
          >
            <span>Acheter maintenant</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
}
