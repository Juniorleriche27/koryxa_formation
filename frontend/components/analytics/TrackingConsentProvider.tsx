"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import {
  disableTrackers,
  loadAndEnableTrackers,
  readCookieConsent,
  saveCookieConsent,
  trackPageView,
  trackViewContent,
  type CookieConsentState,
} from "@/lib/tracking";

function RouteTrackingObserver({ consent }: { consent: CookieConsentState | null }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedRef = useRef<string>("");

  useEffect(() => {
    if (consent !== "granted" || !pathname) return;
    const query = searchParams?.toString();
    const fullPath = query ? `${pathname}?${query}` : pathname;
    if (lastTrackedRef.current === fullPath) return;
    lastTrackedRef.current = fullPath;

    trackPageView(fullPath);

    // Événement ViewContent automatique sur les fiches formations et livres
    if (pathname.startsWith("/formations/") && pathname.length > "/formations/".length) {
      const slug = pathname.replace("/formations/", "").split("/")[0];
      if (slug) {
        trackViewContent({
          contentName: slug,
          contentId: slug,
          contentCategory: "Formation KORYXA",
        });
      }
    } else if (pathname.startsWith("/livres/") && pathname.length > "/livres/".length) {
      const slug = pathname.replace("/livres/", "").split("/")[0];
      if (slug) {
        trackViewContent({
          contentName: slug,
          contentId: slug,
          contentCategory: "Livre KORYXA",
        });
      }
    }
  }, [consent, pathname, searchParams]);

  return null;
}

export default function TrackingConsentProvider() {
  const [consent, setConsent] = useState<CookieConsentState | null>(null);
  const [ready, setReady] = useState(false);
  const [forceOpen, setForceOpen] = useState(false);

  useEffect(() => {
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
    setConsent("granted");
    setForceOpen(false);
    loadAndEnableTrackers();
    const currentPath =
      typeof window !== "undefined"
        ? window.location.pathname + window.location.search
        : "/";
    trackPageView(currentPath);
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
