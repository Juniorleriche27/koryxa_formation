"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, BellOff, BellRing, Check, Clock, Flame, Loader2, Send, X } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";

type CoachMode = "duolingo" | "balanced" | "off";

const MODE_STORAGE_KEY = "koryxa_coach_push_mode_v1";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function NotificationCoachButton({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [mode, setMode] = useState<CoachMode>("duolingo");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isSupported =
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window;
    setSupported(isSupported);
    if (!isSupported) return;

    setPermission(Notification.permission);
    try {
      const savedMode = window.localStorage.getItem(MODE_STORAGE_KEY) as CoachMode | null;
      if (savedMode === "duolingo" || savedMode === "balanced" || savedMode === "off") {
        setMode(savedMode);
      }
    } catch {
      // ignore
    }

    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub) {
          setSubscribed(true);
          setEndpoint(sub.endpoint);
        }
      })
      .catch(() => undefined);
  }, []);

  async function saveSubscription(targetMode: CoachMode, sendWelcome = true) {
    setBusy(true);
    setFeedback(null);
    try {
      if (targetMode === "off") {
        const reg = await navigator.serviceWorker.ready;
        const existing = await reg.pushManager.getSubscription();
        if (existing) {
          await fetch(`${API_BASE_URL}/notifications/unsubscribe`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: existing.endpoint }),
          }).catch(() => undefined);
          await existing.unsubscribe().catch(() => undefined);
        }
        setSubscribed(false);
        setEndpoint(null);
        setMode("off");
        try {
          window.localStorage.setItem(MODE_STORAGE_KEY, "off");
        } catch {
          // ignore
        }
        setFeedback({ kind: "ok", text: "Notifications Coach KORYXA désactivées." });
        return;
      }

      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") {
        setFeedback({
          kind: "error",
          text: "Autorisation refusée. Active les notifications dans les réglages de ton navigateur.",
        });
        return;
      }

      const keyRes = await fetch(`${API_BASE_URL}/notifications/vapid-public-key`, {
        cache: "no-store",
      });
      const keyData = await keyRes.json().catch(() => null);
      if (!keyRes.ok || !keyData?.configured || !keyData?.public_key) {
        setFeedback({
          kind: "error",
          text: "Les notifications push sont en cours d'activation côté serveur.",
        });
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyData.public_key) as BufferSource,
        });
      }

      const subJson = sub.toJSON();
      const p256dh = subJson.keys?.p256dh || "";
      const authKey = subJson.keys?.auth || "";

      // Récupère optionnellement le profil connecté pour personnaliser
      let userEmail: string | null = null;
      let clerkUserId: string | null = null;
      try {
        const profileRes = await fetch("/api/auth/profile", { cache: "no-store" });
        if (profileRes.ok) {
          const profile = await profileRes.json();
          userEmail = profile?.email || null;
          clerkUserId = profile?.id || null;
        }
      } catch {
        // optionnel
      }

      const saveRes = await fetch(`${API_BASE_URL}/notifications/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: sub.endpoint,
          keys: { p256dh, auth: authKey },
          mode: targetMode,
          timezone_offset_minutes: new Date().getTimezoneOffset(),
          user_email: userEmail,
          clerk_user_id: clerkUserId,
          send_welcome: sendWelcome,
        }),
      });

      if (!saveRes.ok) {
        throw new Error("Enregistrement serveur échoué");
      }

      setSubscribed(true);
      setEndpoint(sub.endpoint);
      setMode(targetMode);
      try {
        window.localStorage.setItem(MODE_STORAGE_KEY, targetMode);
      } catch {
        // ignore
      }

      setFeedback({
        kind: "ok",
        text:
          targetMode === "duolingo"
            ? "Mode Coach Quotidien activé 🔥 ! Tu recevras nos rappels (Bonjour, cours, bonne nuit)."
            : "Mode Équilibré activé ✨ ! Tu recevras 1 rappel motivant par jour.",
      });
    } catch {
      setFeedback({
        kind: "error",
        text: "Impossible d'activer les notifications pour le moment. Réessaie dans quelques secondes.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    if (!endpoint) return;
    setTesting(true);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/notifications/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.detail || "Échec d'envoi");
      }
      setFeedback({ kind: "ok", text: "Notification test envoyée ! Regarde en haut de ton écran 🔔" });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Échec de l'envoi test.",
      });
    } finally {
      setTesting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Notifications Coach KORYXA"
        aria-label="Configurer les notifications Coach KORYXA"
        className={`relative inline-flex items-center justify-center gap-1.5 rounded-xl border font-bold shadow-xs transition active:scale-95 ${
          subscribed
            ? "border-emerald-200 bg-emerald-50 text-[#008b58] hover:border-[#00a86b]"
            : "border-slate-200 bg-white text-slate-700 hover:border-[#00a86b] hover:text-[#008b58]"
        } ${compact ? "px-2.5 py-1.5 text-[11px]" : "px-3 py-2 text-xs"}`}
      >
        {subscribed ? <BellRing size={14} className="shrink-0" /> : <Bell size={14} className="shrink-0" />}
        <span className="hidden sm:inline">{subscribed ? "Coach actif" : "Rappels"}</span>
        {!subscribed && (
          <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#008b58]">
                    <BellRing size={12} /> Coach KORYXA
                  </span>
                  <h3 className="mt-2 text-lg font-extrabold text-slate-950 leading-snug">
                    Ne lâche plus jamais ta formation
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    Reçois des messages chaleureux et motivants directement sur ton téléphone ou PC (même quand l&apos;app est fermée).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Fermer"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={18} />
                </button>
              </div>

              {!supported ? (
                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 leading-relaxed">
                  <strong>Astuce iPhone / iPad :</strong> installe d&apos;abord KORYXA sur ton écran d&apos;accueil (<em>Partager → Sur l&apos;écran d&apos;accueil</em>), puis ouvre l&apos;application pour activer les notifications push.
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => saveSubscription("duolingo", !subscribed)}
                    className={`w-full text-left rounded-2xl border p-3.5 transition ${
                      subscribed && mode === "duolingo"
                        ? "border-2 border-[#00a86b] bg-emerald-50/70"
                        : "border-slate-200/80 bg-[#F4F7FA] hover:border-[#00a86b]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-950">
                        <Flame size={15} className="text-amber-500" /> Mode Coach Quotidien (Recommandé)
                      </span>
                      {subscribed && mode === "duolingo" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#00a86b] px-2 py-0.5 text-[10px] font-bold text-white">
                          <Check size={11} /> Actif
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                      Bonjour le matin ☀️, rappel de cours &amp; relance si tu t&apos;arrêtes 👀, bonne nuit le soir 🌙 et partage hebdo.
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => saveSubscription("balanced", !subscribed)}
                    className={`w-full text-left rounded-2xl border p-3.5 transition ${
                      subscribed && mode === "balanced"
                        ? "border-2 border-[#00a86b] bg-emerald-50/70"
                        : "border-slate-200/80 bg-[#F4F7FA] hover:border-[#00a86b]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-950">
                        <Clock size={15} className="text-[#00a86b]" /> Mode Équilibré
                      </span>
                      {subscribed && mode === "balanced" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#00a86b] px-2 py-0.5 text-[10px] font-bold text-white">
                          <Check size={11} /> Actif
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                      1 rappel motivant par jour en fin d&apos;après-midi + relance douce si tu t&apos;absentes.
                    </p>
                  </button>

                  {subscribed && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={testing || busy}
                        onClick={sendTest}
                        className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-bold text-white hover:bg-[#00a86b] transition disabled:opacity-60"
                      >
                        {testing ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                        Recevoir une notif test
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => saveSubscription("off", false)}
                        className="inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 hover:border-red-300 hover:text-red-600 transition"
                      >
                        <BellOff size={14} /> Couper
                      </button>
                    </div>
                  )}

                  {busy && (
                    <div className="flex items-center justify-center gap-2 py-1 text-xs font-semibold text-slate-500">
                      <Loader2 size={14} className="animate-spin text-[#00a86b]" /> Activation en cours...
                    </div>
                  )}

                  {permission === "denied" && (
                    <p className="text-[11px] font-semibold text-amber-700">
                      Les notifications sont bloquées par ton navigateur : clique sur le cadenas à côté de l&apos;adresse du site pour les autoriser.
                    </p>
                  )}
                </div>
              )}

              {feedback && (
                <div
                  className={`mt-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                    feedback.kind === "ok"
                      ? "border border-emerald-200 bg-emerald-50 text-[#008b58]"
                      : "border border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {feedback.text}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
