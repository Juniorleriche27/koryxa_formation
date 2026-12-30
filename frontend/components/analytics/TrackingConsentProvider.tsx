"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import {
  captureAttributionParams,
  disableTrackers,
  loadAndEnableTrackers,
  readCookieConsent,
  saveCookieConsent,
  trackCompleteRegistration,
  trackContact,
  trackLead,
  trackPageView,
  trackViewContent,
  type CookieConsentState,
} from "@/lib/tracking";
import { getFallbackBookBySlug } from "@/lib/booksCatalog";

const COURSE_TRACKING_META: Record<string, { title: string; price: number }> = {
  "excel-data-analyst": { title: "Excel Data Analyst", price: 5000 },
  "sql-data-analyst": { title: "SQL Data Analyst (PostgreSQL)", price: 5000 },
  "python-data-analyst": { title: "Python Data Analyst", price: 8000 },
  "power-bi-data-analyst": { title: "Power BI Data Analyst", price: 8000 },
  "statistics-data-science-python": {
    title: "Statistiques & Data Science avec Python",
    price: 8000,
  },
  "machine-learning-python": { title: "Machine Learning avec Python", price: 12000 },
  "data-engineering-python-sql": {
    title: "Data Engineering avec Python et SQL",
    price: 12000,
  },
  "llm-rag": { title: "LLM RAG Developer", price: 12000 },
};

const MEMENTO_TITLES: Record<string, string> = {
  "/mementos": "Hub Mémentos & Feuilles de route KORYXA",
  "/memento-python": "Mémento Python (160 fonctions)",
  "/memento-data-analyst": "Feuille de route Data Analyst 2027",
  "/memento-statistiques": "Mémento Statistiques",
  "/memento-ai-engineering": "Feuille de route AI Engineering 2027",
};

function RouteTrackingObserver({ consent }: { consent: CookieConsentState | null }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedRef = useRef<string>("");

  useEffect(() => {
    if (consent !== "granted") {
      lastTrackedRef.current = "";
      return;
    }
    if (!pathname) return;
    const query = searchParams?.toString();
    const fullPath = query ? `${pathname}?${query}` : pathname;
    if (lastTrackedRef.current === fullPath) return;
    lastTrackedRef.current = fullPath;

    trackPageView(fullPath);

    // 1. Fiches formations (/formations/<slug>) avec titre + tarif réel XOF
    if (pathname.startsWith("/formations/") && pathname.length > "/formations/".length) {
      const slug = pathname.replace("/formations/", "").split("/")[0];
      if (slug) {
        const meta = COURSE_TRACKING_META[slug];
        trackViewContent({
          contentName: meta?.title || slug,
          contentId: slug,
          contentCategory: "Formation KORYXA",
          value: meta?.price,
          currency: "XOF",
        });
      }
      return;
    }

    // 2. Librairie (/livres) & Livres numériques (/livres/<slug>)
    if (pathname === "/livres") {
      trackViewContent({
        contentName: "Librairie KORYXA — Catalogue des livres",
        contentId: "librairie-koryxa",
        contentCategory: "Librairie KORYXA",
        value: 2000,
        currency: "XOF",
      });
      return;
    }

    if (pathname.startsWith("/livres/") && pathname.length > "/livres/".length) {
      const slug = pathname.replace("/livres/", "").split("/")[0];
      if (slug) {
        const fallbackBook = getFallbackBookBySlug(slug);
        trackViewContent({
          contentName: fallbackBook?.title || slug,
          contentId: slug,
          contentCategory: "Livre KORYXA",
          value: fallbackBook?.pricing.current_price ?? 2000,
          currency: "XOF",
        });
      }
      return;
    }

    // 3. Challenge IA
    if (pathname === "/challenges" || pathname.startsWith("/challenges/")) {
      trackViewContent({
        contentName: "Challenge IA, Données & Rentabilité",
        contentId: "challenge-ia-donnees-rentabilite",
        contentCategory: "Challenge KORYXA",
        value: 5000,
        currency: "XOF",
      });
      return;
    }

    // 4. Formation gratuite (Lead magnet Starter Pack)
    if (pathname === "/formation-gratuite" || pathname.startsWith("/formation-gratuite/")) {
      trackViewContent({
        contentName: "Starter Pack Data & Python (Gratuit)",
        contentId: "starter-pack-data-python",
        contentCategory: "Formation Gratuite KORYXA",
        value: 0,
        currency: "XOF",
      });
      trackLead({
        contentName: "Starter Pack Data & Python (Gratuit)",
        contentCategory: "Formation Gratuite KORYXA",
        value: 0,
        currency: "XOF",
        dedupeSessionKey: "starter-pack-data-python",
      });
      return;
    }

    // 5. Mémentos & feuilles de route gratuits
    if (MEMENTO_TITLES[pathname]) {
      trackViewContent({
        contentName: MEMENTO_TITLES[pathname],
        contentId: pathname.replace("/", ""),
        contentCategory: "Mémento KORYXA",
        value: 0,
        currency: "XOF",
      });
      return;
    }

    // 6. Espace apprenant actif (CompleteRegistration une seule fois par navigateur)
    if (pathname.startsWith("/dashboard") || pathname.startsWith("/modules")) {
      trackCompleteRegistration("koryxa_learner_portal");
    }
  }, [consent, pathname, searchParams]);

  // Suivi automatique de tous les clics WhatsApp du site (Contact)
  useEffect(() => {
    if (consent !== "granted") return;

    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      if (href.includes("wa.me") || href.includes("whatsapp.com")) {
        const label = (anchor.textContent || "").trim().slice(0, 80) || "WhatsApp KORYXA";
        trackContact({ channel: "whatsapp", label });
      }
    };

    document.addEventListener("click", handleClick, { passive: true });
    return () => document.removeEventListener("click", handleClick);
  }, [consent]);

  return null;
}

export default function TrackingConsentProvider() {
  const [consent, setConsent] = useState<CookieConsentState | null>(null);
  const [ready, setReady] = useState(false);
  const [forceOpen, setForceOpen] = useState(false);

  useEffect(() => {
    captureAttributionParams();
    const existing = readCookieConsent();
    setConsent(existing);
    if (existing === "granted") {
      loadAndEnableTrackers();
    }
    setReady(true);

    const onOpenBanner = () => setForceOpen(true);
    window.addEventListener("koryxa:open-cookie-banner", onOpenBanner);
    return () => window.removeEventListener("koryxa:open-cookie-banner", onOpenBanner);
  }, []);

  const handleAccept = () => {
    saveCookieConsent("granted");
    loadAndEnableTrackers();
    setConsent("granted");
    setForceOpen(false);
  };

  const handleDecline = () => {
    saveCookieConsent("denied");
    setConsent("denied");
    setForceOpen(false);
    disableTrackers();
  };

  const showBanner = ready && (consent === null || forceOpen);

  return (
    <>
      <Suspense fallback={null}>
        <RouteTrackingObserver consent={consent} />
      </Suspense>

      {showBanner && (
        <div
          role="dialog"
          aria-live="polite"
          aria-label="Gestion des cookies"
          className="fixed bottom-4 left-3 right-3 sm:left-5 sm:right-auto sm:max-w-md z-[80] rounded-2xl border border-slate-200 bg-white/98 p-4 sm:p-5 shadow-[0_12px_40px_rgba(11,37,69,0.18)] backdrop-blur-md"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#008b58]">
              <ShieldCheck size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#0B2545]">
                Vos préférences de cookies
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                KORYXA utilise des cookies de mesure d&apos;audience (Google Analytics &amp; Meta) pour améliorer nos formations et mesurer nos campagnes. Vous pouvez accepter ou refuser librement.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleDecline}
              className="inline-flex h-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-4 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
            >
              Continuer sans accepter
            </button>
            <button
              type="button"
              onClick={handleAccept}
              className="inline-flex h-9 items-center justify-center rounded-full bg-[#00a86b] px-5 text-xs font-extrabold text-white shadow-xs hover:bg-[#008b58] transition"
            >
              Tout accepter
            </button>
          </div>
        </div>
      )}
    </>
  );
}
