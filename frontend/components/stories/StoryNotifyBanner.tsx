"use client";

import { useEffect, useState } from "react";
import { Bell, BellRing, Check, Loader2 } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";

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

export default function StoryNotifyBanner({
  contextLabel = "les nouvelles histoires et épisodes",
}: {
  contextLabel?: string;
}) {
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const ok = "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
    setSupported(ok);
    if (!ok) return;

    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub) setSubscribed(true);
      })
      .catch(() => undefined);
  }, []);

  async function handleEnableAlerts() {
    if (!supported || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setMessage("Autorise les notifications dans ton navigateur pour recevoir les alertes.");
        return;
      }

      const keyRes = await fetch(`${API_BASE_URL}/notifications/vapid-public-key`, {
        cache: "no-store",
      });
      const keyData = await keyRes.json().catch(() => null);
      if (!keyRes.ok || !keyData?.configured || !keyData?.public_key) {
        setMessage("Service d’alertes en cours d’initialisation.");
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
      const saveRes = await fetch(`${API_BASE_URL}/notifications/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: sub.endpoint,
          keys: {
            p256dh: subJson.keys?.p256dh || "",
            auth: subJson.keys?.auth || "",
          },
          mode: "balanced",
          timezone_offset_minutes: new Date().getTimezoneOffset(),
          send_welcome: true,
        }),
      });

      if (!saveRes.ok) {
        setMessage("Impossible d’enregistrer l’alerte pour le moment.");
        return;
      }

      setSubscribed(true);
      setMessage("Alertes activées ! Tu seras prévenu(e) dès la sortie du prochain épisode.");
    } catch {
      setMessage("Erreur lors de l’activation des notifications.");
    } finally {
      setBusy(false);
    }
  }

  if (!supported) return null;

  if (subscribed) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-3 text-xs font-bold text-[#008b58]">
        <span className="inline-flex items-center gap-2">
          <Check size={15} className="shrink-0" />
          {message || "Alertes activées pour les nouvelles histoires et épisodes."}
        </span>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 sm:px-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#008b58]">
            <BellRing size={17} />
          </span>
          <div>
            <p className="text-xs sm:text-sm font-extrabold text-[#0B2545]">
              Ne rate aucun nouvel épisode
            </p>
            <p className="text-[11px] sm:text-xs text-slate-600">
              Reçois une notification instantanée dès qu’on publie sur {contextLabel}.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleEnableAlerts}
          disabled={busy}
          className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#00a86b] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#008b58] transition disabled:opacity-60"
        >
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Bell size={13} />}
          {busy ? "Activation..." : "Activer les alertes"}
        </button>
      </div>
      {message && <p className="mt-2 text-[11px] font-semibold text-amber-700">{message}</p>}
    </div>
  );
}
