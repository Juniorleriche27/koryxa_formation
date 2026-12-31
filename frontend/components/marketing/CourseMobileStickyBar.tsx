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
    <div className="md:hidden fixed bottom-0 inset-x-0 z-50 border-t border-slate-200 bg-white/95 backdrop-blur-md px-3.5 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(11,37,69,0.10)]">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex items-baseline gap-1.5">
          <span className="text-base font-extrabold text-[#0B2545] whitespace-nowrap">
            {priceFcfa.toLocaleString("fr-FR")} FCFA
          </span>
          {oldPriceFcfa > priceFcfa && (
            <span className="text-[11px] font-semibold text-slate-400 line-through whitespace-nowrap">
              {oldPriceFcfa.toLocaleString("fr-FR")} F
            </span>
          )}
        </div>
        <Link
          href={`/checkout?course=${encodeURIComponent(slug)}`}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#00a86b] px-5 text-xs font-bold text-white shadow-xs transition hover:bg-[#008b58]"
        >
          Acheter <ArrowRight size={13} />
        </Link>
      </div>
    </div>
  );
}
