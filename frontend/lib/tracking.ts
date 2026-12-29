"use client";

export const GA_MEASUREMENT_ID = (
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "G-4JXFLSYTWE"
).trim();

export const META_PIXEL_ID = (
  process.env.NEXT_PUBLIC_META_PIXEL_ID || "2655419228310777"
).trim();

const CONSENT_STORAGE_KEY = "koryxa_cookie_consent_v1";
const CONSENT_COOKIE_NAME = "koryxa_cookie_consent";
const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 6 mois

export type CookieConsentState = "granted" | "denied";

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

function readConsentCookie(): CookieConsentState | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${CONSENT_COOKIE_NAME}=`));
  if (!match) return null;
  const raw = decodeURIComponent(match.slice(CONSENT_COOKIE_NAME.length + 1));
  if (raw === "granted" || raw === "denied") return raw;
  return null;
}

export function readCookieConsent(): CookieConsentState | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (stored === "granted" || stored === "denied") return stored;
  } catch {}
  return readConsentCookie();
}

export function saveCookieConsent(value: CookieConsentState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, value);
  } catch {}
  try {
    const host = window.location.hostname;
    const isKoryxaDomain = host === "koryxa.fr" || host.endsWith(".koryxa.fr");
    const domainAttr = isKoryxaDomain ? "; Domain=.koryxa.fr" : "";
    const secureAttr = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${CONSENT_COOKIE_NAME}=${value}; Max-Age=${CONSENT_MAX_AGE_SECONDS}; Path=/; SameSite=Lax${domainAttr}${secureAttr}`;
  } catch {}
  try {
    window.dispatchEvent(new CustomEvent("koryxa:consent-changed", { detail: value }));
  } catch {}
}

export function openCookiePreferences(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("koryxa:open-cookie-banner"));
  }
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

  window.gtag?.("event", "page_view", {
    page_path: pagePath,
    page_location: window.location.href,
    page_title: document.title,
  });
  window.fbq?.("track", "PageView", {}, { eventID: generateEventId("pv") });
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
  window.fbq?.(
    "track",
    "ViewContent",
    {
      content_name: params.contentName,
      content_ids: params.contentId ? [params.contentId] : undefined,
      content_category: params.contentCategory || "KORYXA Formation",
      content_type: "product",
      value: hasValue ? params.value : undefined,
      currency: hasValue ? currency : undefined,
    },
    { eventID: generateEventId("vc") }
  );
}

export function trackInitiateCheckout(params: {
  contentName: string;
  contentId: string;
  contentType?: string;
  value: number;
  currency?: string;
  eventId?: string;
}): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  loadAndEnableTrackers();

  const currency = params.currency || "XOF";
  const eventID = params.eventId || generateEventId("ic");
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
  window.fbq?.(
    "track",
    "InitiateCheckout",
    {
      content_name: params.contentName,
      content_ids: [params.contentId],
      content_type: "product",
      value: params.value,
      currency,
      num_items: 1,
    },
    { eventID }
  );
}

export function trackAddPaymentInfo(params: {
  contentName: string;
  contentId: string;
  contentType?: string;
  value: number;
  currency?: string;
  paymentType?: string;
  eventId?: string;
}): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  loadAndEnableTrackers();

  const currency = params.currency || "XOF";
  const eventID = params.eventId || generateEventId("api");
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
  window.fbq?.(
    "track",
    "AddPaymentInfo",
    {
      content_name: params.contentName,
      content_ids: [params.contentId],
      content_category: params.contentType || "course",
      content_type: "product",
      value: params.value,
      currency,
    },
    { eventID }
  );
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
  window.gtag?.("event", "generate_lead", {
    currency,
    value: params.value ?? 0,
    lead_source: params.contentName,
  });
  window.fbq?.(
    "track",
    "Lead",
    {
      content_name: params.contentName,
      content_category: params.contentCategory || "KORYXA Lead",
      value: params.value ?? 0,
      currency,
    },
    { eventID: generateEventId("lead") }
  );
}

export function trackContact(params: { channel?: string; label?: string } = {}): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  loadAndEnableTrackers();

  window.gtag?.("event", "contact", {
    method: params.channel || "whatsapp",
    label: params.label || "KORYXA Support",
  });
  window.fbq?.(
    "track",
    "Contact",
    {
      content_name: params.label || "WhatsApp KORYXA",
      content_category: params.channel || "whatsapp",
    },
    { eventID: generateEventId("contact") }
  );
}

export function trackCompleteRegistration(method = "koryxa_account"): void {
  if (typeof window === "undefined" || readCookieConsent() !== "granted") return;
  const dedupeKey = "koryxa_tracked_registration_v1";
  try {
    if (window.localStorage.getItem(dedupeKey)) return;
    window.localStorage.setItem(dedupeKey, "1");
  } catch {}

  loadAndEnableTrackers();

  window.gtag?.("event", "sign_up", { method });
  window.fbq?.(
    "track",
    "CompleteRegistration",
    {
      content_name: "Espace Apprenant KORYXA",
      status: true,
    },
    { eventID: generateEventId("reg") }
  );
}
