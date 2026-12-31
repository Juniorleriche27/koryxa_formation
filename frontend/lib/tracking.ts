"use client";

export const GA_MEASUREMENT_ID = (
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "G-4JXFLSYTWE"
).trim();

export const META_PIXEL_ID = (
  process.env.NEXT_PUBLIC_META_PIXEL_ID || "2655419228310777"
).trim();

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "https://api.formation.koryxa.fr"
).replace(/\/$/, "");

const CONSENT_STORAGE_KEY = "koryxa_cookie_consent_v1";
const CONSENT_COOKIE_NAME = "koryxa_cookie_consent";
const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 6 mois

const ATTRIBUTION_COOKIE_NAME = "koryxa_attr_v1";
const ATTRIBUTION_STORAGE_KEY = "koryxa_attr_v1";
const ATTRIBUTION_MAX_AGE_SECONDS = 60 * 60 * 24 * 90; // 90 jours

export type CookieConsentState = "granted" | "denied";

export type AttributionSnapshot = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  fbclid?: string;
  meta_fbp?: string;
  meta_fbc?: string;
  landing_page?: string;
  captured_at?: string;
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: { apply: (thisArg: unknown, argArray: IArguments) => void };
      queue?: unknown[];
      loaded?: boolean;
      version?: string;
      push?: (...args: unknown[]) => void;
    };
    _fbq?: unknown;
    __koryxaGaLoaded?: boolean;
    __koryxaFbLoaded?: boolean;
  }
}

function generateEventId(prefix: string): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `${prefix}_${crypto.randomUUID()}`;
    }
  } catch {}
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function readRawCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (!match) return null;
  return decodeURIComponent(match.slice(name.length + 1));
}

function writeSharedCookie(name: string, value: string, maxAgeSeconds: number): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  try {
    const host = window.location.hostname;
    const isKoryxaDomain = host === "koryxa.fr" || host.endsWith(".koryxa.fr");
    const domainAttr = isKoryxaDomain ? "; Domain=.koryxa.fr" : "";
    const secureAttr = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${maxAgeSeconds}; Path=/; SameSite=Lax${domainAttr}${secureAttr}`;
  } catch {}
}

export function readCookieConsent(): CookieConsentState | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (stored === "granted" || stored === "denied") return stored;
  } catch {}
  const raw = readRawCookie(CONSENT_COOKIE_NAME);
  if (raw === "granted" || raw === "denied") return raw;
  return null;
}

export function saveCookieConsent(value: CookieConsentState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, value);
  } catch {}
  writeSharedCookie(CONSENT_COOKIE_NAME, value, CONSENT_MAX_AGE_SECONDS);
  if (value === "granted") {
    captureAttributionParams();
  }
  try {
    window.dispatchEvent(new CustomEvent("koryxa:consent-changed", { detail: value }));
  } catch {}
}

export function openCookiePreferences(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("koryxa:open-cookie-banner"));
  }
}

export function captureAttributionParams(): AttributionSnapshot {
  if (typeof window === "undefined") return {};
  const existing = getAttributionSnapshot();
  const params = new URLSearchParams(window.location.search);
  const utm_source = params.get("utm_source")?.trim() || undefined;
  const utm_medium = params.get("utm_medium")?.trim() || undefined;
  const utm_campaign = params.get("utm_campaign")?.trim() || undefined;
  const utm_content = params.get("utm_content")?.trim() || undefined;
  const utm_term = params.get("utm_term")?.trim() || undefined;
  const fbclid = params.get("fbclid")?.trim() || undefined;

  let meta_fbc = readRawCookie("_fbc") || existing.meta_fbc;
  if (fbclid) {
    meta_fbc = `fb.1.${Date.now()}.${fbclid}`;
    if (readCookieConsent() === "granted") {
      writeSharedCookie("_fbc", meta_fbc, ATTRIBUTION_MAX_AGE_SECONDS);
    }
  }
  const meta_fbp = readRawCookie("_fbp") || existing.meta_fbp;

  const hasFreshParams = Boolean(
    utm_source || utm_medium || utm_campaign || utm_content || utm_term || fbclid
  );

  const merged: AttributionSnapshot = {
    ...existing,
    ...(utm_source ? { utm_source } : {}),
    ...(utm_medium ? { utm_medium } : {}),
    ...(utm_campaign ? { utm_campaign } : {}),
    ...(utm_content ? { utm_content } : {}),
    ...(utm_term ? { utm_term } : {}),
    ...(fbclid ? { fbclid } : {}),
    ...(meta_fbp ? { meta_fbp } : {}),
    ...(meta_fbc ? { meta_fbc } : {}),
    ...(hasFreshParams
      ? {
          landing_page: window.location.pathname + window.location.search,
          captured_at: new Date().toISOString(),
        }
      : {}),
  };

  if (hasFreshParams || (meta_fbp && meta_fbp !== existing.meta_fbp) || (meta_fbc && meta_fbc !== existing.meta_fbc)) {
    try {
      window.localStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(merged));
    } catch {}
    if (readCookieConsent() === "granted") {
      writeSharedCookie(ATTRIBUTION_COOKIE_NAME, JSON.stringify(merged), ATTRIBUTION_MAX_AGE_SECONDS);
    }
  }

  return merged;
}

export function getAttributionSnapshot(): AttributionSnapshot {
  if (typeof window === "undefined") return {};
  let parsed: AttributionSnapshot = {};
  try {
    const rawCookie = readRawCookie(ATTRIBUTION_COOKIE_NAME);
    if (rawCookie) parsed = JSON.parse(rawCookie) as AttributionSnapshot;
  } catch {}
  if (!parsed || Object.keys(parsed).length === 0) {
    try {
      const rawLs = window.localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
      if (rawLs) parsed = JSON.parse(rawLs) as AttributionSnapshot;
    } catch {}
  }
  const fbp = readRawCookie("_fbp") || parsed.meta_fbp;
  const fbc = readRawCookie("_fbc") || parsed.meta_fbc;
  return {
    ...parsed,
    ...(fbp ? { meta_fbp: fbp } : {}),
    ...(fbc ? { meta_fbc: fbc } : {}),
  };
}

function relayServerMetaEvent(
  eventName: string,
  eventId: string,
  customData?: Record<string, unknown>,
  userHints?: { email?: string; phone?: string; full_name?: string; external_id?: string }
): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  const attr = getAttributionSnapshot();
  const payload = {
    event_name: eventName,
    event_id: eventId,
    event_source_url: window.location.href,
    fbp: attr.meta_fbp,
    fbc: attr.meta_fbc,
    email: userHints?.email,
    phone: userHints?.phone,
    full_name: userHints?.full_name,
    external_id: userHints?.external_id,
    custom_data: customData,
  };
  try {
    fetch(`${API_BASE_URL}/commerce/meta-capi/event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => undefined);
  } catch {}
}

function ensureGtagBase(): void {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    // GA4 exige l'objet natif `arguments` (pas un Array ES6) dans window.dataLayer
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
  }
}

export function loadAndEnableTrackers(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  captureAttributionParams();

  // 1. Google Analytics 4 (avec Consent Mode v2)
  if (GA_MEASUREMENT_ID) {
    ensureGtagBase();
    if (!window.__koryxaGaLoaded) {
      window.__koryxaGaLoaded = true;
      window.gtag?.("consent", "default", {
        analytics_storage: "granted",
        ad_storage: "granted",
        ad_user_data: "granted",
        ad_personalization: "granted",
      });
      window.gtag?.("js", new Date());
      window.gtag?.("config", GA_MEASUREMENT_ID, {
        send_page_view: false,
      });

      if (!document.querySelector(`script[data-koryxa-ga="${GA_MEASUREMENT_ID}"]`)) {
        const script = document.createElement("script");
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`;
        script.dataset.koryxaGa = GA_MEASUREMENT_ID;
        document.head.appendChild(script);
      }
    } else {
      window.gtag?.("consent", "update", {
        analytics_storage: "granted",
        ad_storage: "granted",
        ad_user_data: "granted",
        ad_personalization: "granted",
      });
    }
  }

  // 2. Meta Pixel (Koryxa Pixel)
  if (META_PIXEL_ID) {
    if (!window.__koryxaFbLoaded) {
      window.__koryxaFbLoaded = true;
      if (!window.fbq) {
        const fbqFunc = function () {
          if (fbqFunc.callMethod) {
            // eslint-disable-next-line prefer-rest-params
            fbqFunc.callMethod.apply(fbqFunc, arguments);
          } else {
            // eslint-disable-next-line prefer-rest-params
            fbqFunc.queue?.push(arguments);
          }
        } as NonNullable<Window["fbq"]>;
        fbqFunc.push = fbqFunc;
        fbqFunc.loaded = true;
        fbqFunc.version = "2.0";
        fbqFunc.queue = [];
        window.fbq = fbqFunc;
        if (!window._fbq) window._fbq = fbqFunc;
      }

      window.fbq?.("init", META_PIXEL_ID);

      if (!document.querySelector('script[data-koryxa-fb="true"]')) {
        const script = document.createElement("script");
        script.async = true;
        script.src = "https://connect.facebook.net/en_US/fbevents.js";
        script.dataset.koryxaFb = "true";
        document.head.appendChild(script);
      }
    } else {
      window.fbq?.("consent", "grant");
    }
  }
}

export function disableTrackers(): void {
  if (typeof window === "undefined") return;
  if (window.gtag) {
    window.gtag("consent", "update", {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
  }
  if (window.fbq) {
    window.fbq("consent", "revoke");
  }
}

export function trackPageView(pagePath: string): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  loadAndEnableTrackers();

  const eventID = generateEventId("pv");
  window.gtag?.("event", "page_view", {
    page_path: pagePath,
    page_location: window.location.href,
    page_title: document.title,
  });
  window.fbq?.("track", "PageView", {}, { eventID });
  relayServerMetaEvent("PageView", eventID);
}

export function trackViewContent(params: {
  contentName: string;
  contentId?: string;
  contentCategory?: string;
  value?: number;
  currency?: string;
}): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  loadAndEnableTrackers();

  const currency = params.currency || "XOF";
  const hasValue = typeof params.value === "number";
  const eventID = generateEventId("vc");
  const fbCustomData = {
    content_name: params.contentName,
    content_ids: params.contentId ? [params.contentId] : undefined,
    content_category: params.contentCategory || "KORYXA Formation",
    content_type: "product",
    value: hasValue ? params.value : undefined,
    currency: hasValue ? currency : undefined,
  };

  window.gtag?.("event", "view_item", {
    currency,
    value: hasValue ? params.value : undefined,
    items: [
      {
        item_id: params.contentId || params.contentName,
        item_name: params.contentName,
        item_category: params.contentCategory || "KORYXA Formation",
        price: hasValue ? params.value : undefined,
      },
    ],
  });
  window.fbq?.("track", "ViewContent", fbCustomData, { eventID });
  relayServerMetaEvent("ViewContent", eventID, fbCustomData);
}

export function trackInitiateCheckout(params: {
  contentName: string;
  contentId: string;
  contentType?: string;
  value: number;
  currency?: string;
  eventId?: string;
  userHints?: { email?: string; phone?: string; full_name?: string; external_id?: string };
}): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  loadAndEnableTrackers();

  const currency = params.currency || "XOF";
  const eventID = params.eventId || generateEventId("ic");
  const fbCustomData = {
    content_name: params.contentName,
    content_ids: [params.contentId],
    content_type: "product",
    value: params.value,
    currency,
    num_items: 1,
  };

  window.gtag?.("event", "begin_checkout", {
    currency,
    value: params.value,
    items: [
      {
        item_id: params.contentId,
        item_name: params.contentName,
        item_category: params.contentType || "course",
        price: params.value,
        quantity: 1,
      },
    ],
  });
  window.fbq?.("track", "InitiateCheckout", fbCustomData, { eventID });
  relayServerMetaEvent("InitiateCheckout", eventID, fbCustomData, params.userHints);
}

export function trackAddPaymentInfo(params: {
  contentName: string;
  contentId: string;
  contentType?: string;
  value: number;
  currency?: string;
  paymentType?: string;
  eventId?: string;
  userHints?: { email?: string; phone?: string; full_name?: string; external_id?: string };
}): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  loadAndEnableTrackers();

  const currency = params.currency || "XOF";
  const eventID = params.eventId || generateEventId("api");
  const fbCustomData = {
    content_name: params.contentName,
    content_ids: [params.contentId],
    content_category: params.contentType || "course",
    content_type: "product",
    value: params.value,
    currency,
  };

  window.gtag?.("event", "add_payment_info", {
    currency,
    value: params.value,
    payment_type: params.paymentType || "KORYXA Pay",
    items: [
      {
        item_id: params.contentId,
        item_name: params.contentName,
        item_category: params.contentType || "course",
        price: params.value,
        quantity: 1,
      },
    ],
  });
  window.fbq?.("track", "AddPaymentInfo", fbCustomData, { eventID });
  relayServerMetaEvent("AddPaymentInfo", eventID, fbCustomData, params.userHints);
}

export function trackPurchase(params: {
  transactionId: string;
  contentName: string;
  contentId: string;
  contentType?: string;
  value: number;
  currency?: string;
}): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  const dedupeKey = `koryxa_tracked_purchase_${params.transactionId}`;
  try {
    if (window.sessionStorage.getItem(dedupeKey)) return;
    window.sessionStorage.setItem(dedupeKey, "1");
  } catch {}

  loadAndEnableTrackers();

  const currency = params.currency || "XOF";
  window.gtag?.("event", "purchase", {
    transaction_id: params.transactionId,
    currency,
    value: params.value,
    items: [
      {
        item_id: params.contentId,
        item_name: params.contentName,
        item_category: params.contentType || "course",
        price: params.value,
        quantity: 1,
      },
    ],
  });
  // Purchase côté serveur (CAPI) utilise le même eventID = transactionId pour déduplication 100 %
  window.fbq?.(
    "track",
    "Purchase",
    {
      content_name: params.contentName,
      content_ids: [params.contentId],
      content_type: "product",
      value: params.value,
      currency,
      num_items: 1,
    },
    { eventID: params.transactionId }
  );
}

export function trackLead(params: {
  contentName: string;
  contentCategory?: string;
  value?: number;
  currency?: string;
  dedupeSessionKey?: string;
}): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  if (params.dedupeSessionKey) {
    try {
      const key = `koryxa_lead_${params.dedupeSessionKey}`;
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, "1");
    } catch {}
  }

  loadAndEnableTrackers();

  const currency = params.currency || "XOF";
  const eventID = generateEventId("lead");
  const fbCustomData = {
    content_name: params.contentName,
    content_category: params.contentCategory || "KORYXA Lead",
    value: params.value ?? 0,
    currency,
  };

  window.gtag?.("event", "generate_lead", {
    currency,
    value: params.value ?? 0,
    lead_source: params.contentName,
  });
  window.fbq?.("track", "Lead", fbCustomData, { eventID });
  relayServerMetaEvent("Lead", eventID, fbCustomData);
}

export function trackContact(params: { channel?: string; label?: string } = {}): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  loadAndEnableTrackers();

  const eventID = generateEventId("contact");
  const fbCustomData = {
    content_name: params.label || "WhatsApp KORYXA",
    content_category: params.channel || "whatsapp",
  };
  window.gtag?.("event", "contact", {
    method: params.channel || "whatsapp",
    label: params.label || "KORYXA Support",
  });
  window.fbq?.("track", "Contact", fbCustomData, { eventID });
  relayServerMetaEvent("Contact", eventID, fbCustomData);
}

export function trackCompleteRegistration(method = "koryxa_account"): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  const dedupeKey = "koryxa_tracked_registration_v1";
  try {
    if (window.localStorage.getItem(dedupeKey)) return;
    window.localStorage.setItem(dedupeKey, "1");
  } catch {}

  loadAndEnableTrackers();

  const eventID = generateEventId("reg");
  const fbCustomData = {
    content_name: "Espace Apprenant KORYXA",
    status: true,
  };
  window.gtag?.("event", "sign_up", { method });
  window.fbq?.("track", "CompleteRegistration", fbCustomData, { eventID });
  relayServerMetaEvent("CompleteRegistration", eventID, fbCustomData);
}

export function trackCustomInteraction(
  eventName: string,
  params: Record<string, string | number | boolean> = {}
): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  loadAndEnableTrackers();
  window.gtag?.("event", eventName, params);
  window.fbq?.("trackCustom", eventName, params);
}
