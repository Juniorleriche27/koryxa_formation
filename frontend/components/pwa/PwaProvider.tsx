"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Download, RefreshCw, Share, PlusSquare, Smartphone, Monitor, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaContextValue {
  canInstall: boolean;
  isInstalled: boolean;
  isIos: boolean;
  triggerInstall: () => Promise<void>;
}

const PwaContext = createContext<PwaContextValue>({
  canInstall: false,
  isInstalled: false,
  isIos: false,
  triggerInstall: async () => undefined,
});

export function usePwaInstall() {
  return useContext(PwaContext);
}

const DISMISS_KEY = "koryxa_pwa_banner_dismissed_v1";

export default function PwaProvider({ children }: { children: React.ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1. Détection mode installé (standalone)
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    // 2. Détection iOS Safari
    const ua = window.navigator.userAgent || "";
    const iosDevice = /iphone|ipad|ipod/i.test(ua);
    const isSafari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
    setIsIos(iosDevice && isSafari);

    // 3. Écoute de l'invitation d'installation native (Android + PC Chrome/Edge)
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      try {
        if (!window.localStorage.getItem(DISMISS_KEY)) {
          setShowBanner(true);
        }
      } catch {
        setShowBanner(true);
      }
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowBanner(false);
      setShowIosGuide(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    // 4. Enregistrement du Service Worker avec mise à jour automatique sans désinstallation
    let updateInterval: ReturnType<typeof setInterval> | null = null;
    let refreshing = false;

    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((registration) => {
          const trackWaiting = (sw: ServiceWorker | null) => {
            if (!sw) return;
            setWaitingWorker(sw);
            setUpdateReady(true);
          };

          if (registration.waiting) {
            trackWaiting(registration.waiting);
          }

          registration.addEventListener("updatefound", () => {
            const newWorker = registration.installing;
            if (!newWorker) return;
            newWorker.addEventListener("statechange", () => {
              if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
                trackWaiting(newWorker);
              }
            });
          });

          // Vérification silencieuse des mises à jour à chaque retour sur l'application + toutes les 30 min
          const checkUpdate = () => {
            registration.update().catch(() => undefined);
          };
          const handleVisibility = () => {
            if (document.visibilityState === "visible") checkUpdate();
          };
          document.addEventListener("visibilitychange", handleVisibility);
          updateInterval = setInterval(checkUpdate, 30 * 60 * 1000);
        })
        .catch(() => undefined);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
      }
      if (updateInterval) clearInterval(updateInterval);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
        setShowBanner(false);
      }
      setDeferredPrompt(null);
      return;
    }
    if (isIos && !isInstalled) {
      setShowIosGuide(true);
    }
  }, [deferredPrompt, isIos, isInstalled]);

  const dismissBanner = () => {
    setShowBanner(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore storage errors
    }
  };

  const applyUpdate = () => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: "SKIP_WAITING" });
    } else {
      window.location.reload();
    }
  };

  const canInstall = !isInstalled && (Boolean(deferredPrompt) || isIos);

  return (
    <PwaContext.Provider value={{ canInstall, isInstalled, isIos, triggerInstall }}>
      {children}

      {/* Toast Mise à jour automatique disponible */}
      {updateReady && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-slate-950/95 px-4 py-3 text-white shadow-2xl backdrop-blur-md max-w-[92vw]"
        >
          <RefreshCw size={16} className="text-[#00a86b] shrink-0" />
          <span className="text-xs font-semibold">
            Nouvelle version de KORYXA disponible.
          </span>
          <button
            type="button"
            onClick={applyUpdate}
            className="rounded-lg bg-[#00a86b] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#008b58] transition shrink-0"
          >
            Mettre à jour
          </button>
        </div>
      )}

      {/* Bannière discrète d'installation (Android / PC) */}
      {showBanner && !isInstalled && deferredPrompt && (
        <div className="fixed bottom-20 md:bottom-5 left-4 right-4 md:left-5 md:right-auto md:max-w-sm z-[65] rounded-2xl border border-slate-200/80 bg-white/95 p-3.5 shadow-xl backdrop-blur-md">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-[#008b58]">
              <Smartphone size={18} className="md:hidden" />
              <Monitor size={18} className="hidden md:block" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-extrabold text-slate-900 leading-snug">
                Installer l&apos;application KORYXA
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600 leading-relaxed">
                Accès rapide sur votre écran d&apos;accueil ou bureau, mises à jour 100 % automatiques.
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={triggerInstall}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00a86b] px-3 py-1.5 text-[11px] font-bold text-white shadow-xs hover:bg-[#008b58] transition"
                >
                  <Download size={13} /> Installer maintenant
                </button>
                <button
                  type="button"
                  onClick={dismissBanner}
                  className="rounded-lg px-2 py-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800 transition"
                >
                  Plus tard
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissBanner}
              aria-label="Fermer"
              className="text-slate-400 hover:text-slate-700 p-0.5"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Modale d'installation rapide pour iPhone / iPad (Safari iOS) */}
      {showIosGuide && (
        <div
          className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => setShowIosGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#008b58]">
                  Application iPhone / iPad
                </span>
                <h3 className="mt-2 text-lg font-extrabold text-slate-950">
                  Installer KORYXA sur votre écran d&apos;accueil
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label="Fermer"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <ol className="mt-4 space-y-3 text-xs text-slate-700">
              <li className="flex items-start gap-3 rounded-xl bg-[#F4F7FA] p-3 border border-slate-200/80">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#00a86b]/15 text-[#008b58]">
                  <Share size={15} />
                </span>
                <span>
                  Appuyez sur le bouton <strong>Partager</strong> en bas de Safari.
                </span>
              </li>
              <li className="flex items-start gap-3 rounded-xl bg-[#F4F7FA] p-3 border border-slate-200/80">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#00a86b]/15 text-[#008b58]">
                  <PlusSquare size={15} />
                </span>
                <span>
                  Faites défiler et choisissez <strong>« Sur l&apos;écran d&apos;accueil »</strong>, puis appuyez sur <strong>Ajouter</strong>.
                </span>
              </li>
            </ol>

            <p className="mt-4 text-[11px] text-slate-500">
              L&apos;application se mettra ensuite à jour automatiquement à chaque nouveauté, sans jamais devoir la désinstaller.
            </p>

            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-slate-900 px-4 text-xs font-bold text-white hover:bg-[#00a86b] transition"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </PwaContext.Provider>
  );
}
