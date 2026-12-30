"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  LogIn,
  Package,
  ReceiptText,
  ShieldCheck,
  BookOpen,
  UserRound,
} from "lucide-react";
import { accessAPI, booksAPI, commerceAPI, getApiErrorMessage, type BookCatalogItem } from "@/lib/api";
import { getFallbackBookBySlug } from "@/lib/booksCatalog";
import {
  getAttributionSnapshot,
  readCookieConsent,
  trackAddPaymentInfo,
  trackInitiateCheckout,
  trackPurchase,
} from "@/lib/tracking";
import { courseCatalog } from "@/lib/courseConfig";
import { formatUsd } from "@/lib/pricing";
import SantaHatBadge from "@/components/ui/SantaHatBadge";

type Order = {
  id: string;
  course_slug: string;
  course_title?: string;
  amount: number;
  currency: string;
  status: string;
};

const careerPacksConfig: Record<
  string,
  { title: string; price: number; originalPrice: number; courses: string[] }
> = {
  "full-stack-data-analyst": {
    title: "Pack Full-Stack Data Analyst",
    price: 15000,
    originalPrice: 21000,
    courses: [
      "Excel Data Analyst",
      "SQL Data Analyst (PostgreSQL)",
      "Power BI Data Analyst",
    ],
  },
  "data-scientist-ai-engineer": {
    title: "Pack Data Scientist & AI Engineer",
    price: 25000,
    originalPrice: 40000,
    courses: [
      "Python Data Analyst",
      "Statistiques & Data Science avec Python",
      "Machine Learning avec Python",
      "LLM RAG Developer",
    ],
  },
  "data-ultimate-all-access": {
    title: "Pack Data Ultimate All-Access",
    price: 35000,
    originalPrice: 70000,
    courses: [
      "Les 8 parcours complets (Python, SQL, Excel, Power BI, Stats, ML, RAG, Data Engineering)",
      "Accès illimité à vie et futures mises à jour",
    ],
  },
};

const coursePrices: Record<string, number> = {
  "excel-data-analyst": 5000,
  "sql-data-analyst": 5000,
  "python-data-analyst": 8000,
  "power-bi-data-analyst": 8000,
  "statistics-data-science-python": 8000,
  "machine-learning-python": 12000,
  "data-engineering-python-sql": 12000,
  "llm-rag": 12000,
};

const challengesConfig: Record<
  string,
  {
    slug: string;
    title: string;
    dates: string;
    price: number;
    originalPrice: number;
    includes: string[];
  }
> = {
  "challenge-ia-donnees-rentabilite": {
    slug: "ia-donnees-rentabilite",
    title: "Challenge Décembre 2026 — IA, Données & Rentabilité",
    dates: "Du 12 au 22 décembre 2026 • 7 projets pratiques",
    price: 5000,
    originalPrice: 15000,
    includes: [
      "7 missions concrètes guidées (Excel/Sheets + IA — 0 code)",
      "7 jeux de données réels CSV prêts à analyser",
      "7 prompts IA professionnels (ChatGPT, Gemini, Claude)",
      "Corrigés types détaillés + recommandations business",
      "Attestation officielle KORYXA dès les 7 projets validés",
    ],
  },
};

function ClerkCheckoutIdentity({
  onIdentityDetected,
}: {
  onIdentityDetected: (identity: { name?: string; phone?: string; email?: string; isSignedIn: boolean }) => void;
}) {
  const { isLoaded, isSignedIn, user } = useUser();

  useEffect(() => {
    if (!isLoaded) return;
    if (isSignedIn && user) {
      const name = user.fullName || [user.firstName, user.lastName].filter(Boolean).join(" ") || "";
      const email = user.primaryEmailAddress?.emailAddress || "";
      const phone = user.phoneNumbers?.[0]?.phoneNumber || "";
      onIdentityDetected({ name, phone, email, isSignedIn: true });
    } else {
      onIdentityDetected({ isSignedIn: false });
    }
  }, [isLoaded, isSignedIn, user, onIdentityDetected]);

  if (!isLoaded) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-4 text-xs font-semibold text-slate-500">
        <Loader2 size={16} className="animate-spin text-[#00a86b]" />
        <span>Vérification de votre compte KORYXA...</span>
      </div>
    );
  }

  if (isSignedIn && user) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00a86b]/15 text-[#008b58]">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#008b58]">Compte KORYXA actif</p>
            <p className="font-bold text-slate-950 text-sm">{user.fullName || user.primaryEmailAddress?.emailAddress}</p>
            {user.primaryEmailAddress && (
              <p className="text-xs text-slate-500">{user.primaryEmailAddress.emailAddress}</p>
            )}
          </div>
        </div>
        <span className="hidden sm:inline-flex rounded-full bg-white border border-emerald-200 px-3 py-1 text-[11px] font-bold text-[#008b58] shadow-xs">
          Accès immédiat
        </span>
      </div>
    );
  }

  const currentNext = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/checkout";

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
          <UserRound size={20} />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
              Recommandé avant paiement
            </span>
          </div>
          <h4 className="mt-1 text-base font-bold text-slate-950">
            Connectez-vous à votre compte KORYXA
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Pour que votre formation soit immédiatement débloquée dans votre espace apprenant dès validation du paiement, connectez-vous ou créez votre compte en 1 clic.
          </p>
          <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
            <Link
              href={`/login?next=${encodeURIComponent(currentNext)}`}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800"
            >
              <LogIn size={14} /> Se connecter à KORYXA
            </Link>
            <Link
              href={`/register?next=${encodeURIComponent(currentNext)}`}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-xs transition hover:bg-slate-50"
            >
              Créer un compte
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function SessionCheckoutIdentity({
  onIdentityDetected,
}: {
  onIdentityDetected: (identity: { name?: string; phone?: string; email?: string; isSignedIn: boolean }) => void;
}) {
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    accessAPI
      .me()
      .then(({ data }) => {
        setUser(data);
        onIdentityDetected({ name: data.name, email: data.email, isSignedIn: true });
      })
      .catch(() => {
        setUser(null);
        onIdentityDetected({ isSignedIn: false });
      })
      .finally(() => setChecked(true));
  }, [onIdentityDetected]);

  if (!checked) return null;

  if (user) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00a86b]/15 text-[#008b58]">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#008b58]">Compte KORYXA actif</p>
            <p className="font-bold text-slate-950 text-sm">{user.name}</p>
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>
        </div>
      </div>
    );
  }

  const currentNext = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/checkout";

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
          <UserRound size={20} />
        </div>
        <div className="flex-1">
          <h4 className="text-base font-bold text-slate-950">
            Connectez-vous à votre compte KORYXA
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Votre formation sera instantanément rattachée à votre espace apprenant dès confirmation.
          </p>
          <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
            <Link
              href={`/login?next=${encodeURIComponent(currentNext)}`}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800"
            >
              <LogIn size={14} /> Se connecter à KORYXA
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function CheckoutIdentityBlock({
  onIdentityDetected,
}: {
  onIdentityDetected: (identity: { name?: string; phone?: string; email?: string; isSignedIn: boolean }) => void;
}) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return <SessionCheckoutIdentity onIdentityDetected={onIdentityDetected} />;
  }
  return <ClerkCheckoutIdentity onIdentityDetected={onIdentityDetected} />;
}

type PostPurchaseOffer = {
  badge: string;
  title: string;
  description: string;
  price: string;
  href: string;
};

function getPostPurchaseRecommendations(
  activeSlug: string,
  itemType: "book" | "challenge" | "pack" | "course"
): PostPurchaseOffer[] {
  if (itemType === "book" && activeSlug === "nextstep-business-pack-4-livres") {
    return [
      {
        badge: "Ouvrage complémentaire · PDF + 4 simulateurs",
        title: "La statistique en entreprise",
        description: "Maîtriser vos chiffres pour augmenter vos ventes et vos bénéfices (20 chapitres concrets).",
        price: "2 000 FCFA",
        href: "/checkout?book=statistique-appliquee-entreprise",
      },
      {
        badge: "Formation pratique · 12 modules",
        title: "Excel Data Analyst",
        description: "Créez vos tableaux de bord de ventes, marges et trésorerie comme un pro sur Excel.",
        price: "5 000 FCFA",
        href: "/checkout?course=excel-data-analyst",
      },
    ];
  }

  if (itemType === "book" && activeSlug === "statistique-appliquee-entreprise") {
    return [
      {
        badge: "Formation complémentaire · 12 modules",
        title: "Statistiques & Data Science avec Python",
        description: "Automatisez vos analyses statistiques, segmentations clients et prévisions en Python.",
        price: "8 000 FCFA",
        href: "/checkout?course=statistics-data-science-python",
      },
      {
        badge: "Coffret 4 livres · 179 pages",
        title: "De l’idée à l’entreprise en 4 étapes",
        description: "Lancer un business rentable à côté de son salaire sans risquer son épargne.",
        price: "5 000 FCFA",
        href: "/checkout?book=nextstep-business-pack-4-livres",
      },
    ];
  }

  const nextCourseMap: Record<string, PostPurchaseOffer> = {
    "excel-data-analyst": {
      badge: "Étape suivante recommandée",
      title: "SQL Data Analyst (PostgreSQL)",
      description: "Interrogez de vraies bases d’entreprise avec SQL, CTE et fonctions analytiques.",
      price: "5 000 FCFA",
      href: "/checkout?course=sql-data-analyst",
    },
    "sql-data-analyst": {
      badge: "Étape suivante recommandée",
      title: "Power BI Data Analyst",
      description: "Transformez vos requêtes SQL en tableaux de bord exécutifs dynamiques (DAX & Star Schema).",
      price: "8 000 FCFA",
      href: "/checkout?course=power-bi-data-analyst",
    },
    "python-data-analyst": {
      badge: "Étape suivante recommandée",
      title: "Statistiques & Data Science avec Python",
      description: "Passez de l’analyse exploratoire à la modélisation statistique et aux prévisions.",
      price: "8 000 FCFA",
      href: "/checkout?course=statistics-data-science-python",
    },
    "power-bi-data-analyst": {
      badge: "Formation complémentaire",
      title: "SQL Data Analyst (PostgreSQL)",
      description: "Maîtrisez la couche base de données qui alimente tous vos dashboards Power BI.",
      price: "5 000 FCFA",
      href: "/checkout?course=sql-data-analyst",
    },
  };

  const primaryCourse = nextCourseMap[activeSlug] || {
    badge: "Formation populaire · 12 modules",
    title: "SQL Data Analyst (PostgreSQL)",
    description: "La compétence la plus demandée en entreprise pour exploiter les données.",
    price: "5 000 FCFA",
    href: "/checkout?course=sql-data-analyst",
  };

  const companionBook: PostPurchaseOffer = {
    badge: "Ouvrage pratique · Prix lancement",
    title: "La statistique en entreprise",
    description: "Maîtriser vos chiffres pour augmenter vos ventes et vos bénéfices (PDF + 4 simulateurs).",
    price: "2 000 FCFA",
    href: "/checkout?book=statistique-appliquee-entreprise",
  };

  return [primaryCourse, companionBook];
}

function CheckoutContent() {
  const searchParams = useSearchParams();
  const courseSlug = searchParams.get("course");
  const packSlug = searchParams.get("pack");
  const challengeSlug = searchParams.get("challenge");
  const bookSlug = searchParams.get("book");
  const partnerCode = searchParams.get("ref");
  const returnedPaymentId = searchParams.get("payment_id") || searchParams.get("paymentId");
  const returnedOrderId = searchParams.get("order_id") || searchParams.get("orderId");
  const returnedStatus = (searchParams.get("status") || searchParams.get("payment") || "").toLowerCase();

  const packInfo = packSlug ? careerPacksConfig[packSlug] : null;
  const challengeInfo = challengeSlug ? challengesConfig[challengeSlug] : null;
  const activeSlug = bookSlug || challengeSlug || packSlug || courseSlug || "python-data-analyst";

  const [bookInfo, setBookInfo] = useState<BookCatalogItem | null>(null);
  useEffect(() => {
    if (!bookSlug) return;
    booksAPI
      .getBook(bookSlug)
      .then(({ data }) => {
        if (data?.slug) setBookInfo(data);
      })
      .catch(() => undefined);
  }, [bookSlug]);

  const courseInfo = (courseCatalog as Record<string, { title: string }>)[activeSlug];
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [confirmedPaid, setConfirmedPaid] = useState(
    returnedStatus === "succeeded" || returnedStatus === "paid" || returnedStatus === "success"
  );
  const [enrolledCourses, setEnrolledCourses] = useState<string[]>([]);

  const fallbackBookInfo = bookSlug ? getFallbackBookBySlug(bookSlug) : undefined;
  const order: Order = {
    id: `${bookSlug ? "book" : challengeSlug ? "challenge" : packSlug ? "pack" : "course"}-${activeSlug}`,
    course_slug: activeSlug,
    course_title: bookInfo?.title || fallbackBookInfo?.title || (bookSlug ? "Ouvrage KORYXA" : null) || challengeInfo?.title || packInfo?.title || courseInfo?.title || "Formation KORYXA",
    amount: bookSlug
      ? (bookInfo?.pricing.current_price ?? fallbackBookInfo?.pricing.current_price ?? 2000)
      : challengeInfo?.price || packInfo?.price || coursePrices[activeSlug] || 29000,
    currency: "XOF",
    status: confirmedPaid ? "paid" : "pending",
  };
  const loading = confirmingPayment;
  const [error, setError] = useState("");

  useEffect(() => {
    if (!returnedPaymentId || !returnedOrderId) return;
    let cancelled = false;
    setConfirmingPayment(true);
    setError("");
    commerceAPI
      .confirmKoryxaPayCallback({
        event: "payment.success",
        payment_id: returnedPaymentId,
        order_id: returnedOrderId,
        status: returnedStatus || "succeeded",
      })
      .then(({ data }) => {
        if (cancelled) return;
        if (data?.success) {
          setConfirmedPaid(true);
          if (Array.isArray(data.enrolled_courses)) {
            setEnrolledCourses(data.enrolled_courses);
          }
          trackPurchase({
            transactionId: returnedPaymentId || returnedOrderId,
            contentName: order.course_title || activeSlug,
            contentId: activeSlug,
            contentType: bookSlug ? "book" : challengeSlug ? "challenge" : packSlug ? "pack" : "course",
            value: order.amount,
            currency: order.currency,
          });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setConfirmingPayment(false);
      });
    return () => {
      cancelled = true;
    };
  }, [returnedPaymentId, returnedOrderId, returnedStatus]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [purchaseAttemptId, setPurchaseAttemptId] = useState("");
  const [isSignedIn, setIsSignedIn] = useState<boolean | null>(null);

  const handleIdentityDetected = useCallback(
    (identity: { name?: string; phone?: string; email?: string; isSignedIn: boolean }) => {
      setIsSignedIn(identity.isSignedIn);
      if (identity.isSignedIn) {
        if (identity.name) setCustomerName((prev) => prev || identity.name || "");
        if (identity.phone) setCustomerPhone((prev) => prev || identity.phone || "");
        if (identity.email) setCustomerEmail((prev) => prev || identity.email || "");
      }
    },
    [],
  );

  const [initiatingPay, setInitiatingPay] = useState(false);
  const checkoutTrackedKeyRef = useRef<string>("");

  // Déclenche InitiateCheckout dès l'arrivée sur /checkout (et dès acceptation des cookies)
  useEffect(() => {
    if (confirmedPaid || returnedPaymentId) return;
    const itemType = bookSlug ? "book" : challengeSlug ? "challenge" : packSlug ? "pack" : "course";
    const key = `${order.id}:${order.amount}`;

    const fireIfConsented = () => {
      if (checkoutTrackedKeyRef.current === key) return;
      if (readCookieConsent() !== "granted") return;
      checkoutTrackedKeyRef.current = key;
      trackInitiateCheckout({
        contentName: order.course_title || activeSlug,
        contentId: activeSlug,
        contentType: itemType,
        value: order.amount,
        currency: order.currency,
      });
    };

    fireIfConsented();
    const onConsentChange = () => fireIfConsented();
    window.addEventListener("koryxa:consent-changed", onConsentChange);
    return () => window.removeEventListener("koryxa:consent-changed", onConsentChange);
  }, [
    confirmedPaid,
    returnedPaymentId,
    bookSlug,
    challengeSlug,
    packSlug,
    activeSlug,
    order.id,
    order.amount,
    order.currency,
    order.course_title,
  ]);

  async function handleKoryxaPayCheckout() {
    if (isSignedIn === false) {
      const currentNext = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/checkout";
      window.location.href = `/login?next=${encodeURIComponent(currentNext)}`;
      return;
    }

    if (customerName.trim().length < 2 || customerPhone.replace(/\D/g, "").length < 8) {
      setError("Renseignez votre nom et un numéro Mobile Money valide.");
      return;
    }
    setInitiatingPay(true);
    setError("");
    try {
      const attemptId = purchaseAttemptId || crypto.randomUUID();
      if (!purchaseAttemptId) setPurchaseAttemptId(attemptId);
      const attr = getAttributionSnapshot();
      const response = await commerceAPI.initiateKoryxaPay({
        product_code: activeSlug,
        item_type: bookSlug ? "book" : challengeSlug ? "challenge" : packSlug ? "pack" : "course",
        partner_code: partnerCode,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        purchase_attempt_id: attemptId,
        meta_fbp: attr.meta_fbp,
        meta_fbc: attr.meta_fbc,
        fbclid: attr.fbclid,
        event_source_url: typeof window !== "undefined" ? window.location.href : undefined,
        utm_source: attr.utm_source,
        utm_medium: attr.utm_medium,
        utm_campaign: attr.utm_campaign,
        utm_content: attr.utm_content,
        utm_term: attr.utm_term,
      });

      const checkoutUrl =
        response.data?.checkout_url ||
        (response.data as any)?.url ||
        (response.data as any)?.data?.checkout_url;

      if (checkoutUrl) {
        trackAddPaymentInfo({
          contentName: order.course_title || activeSlug,
          contentId: activeSlug,
          contentType: bookSlug ? "book" : challengeSlug ? "challenge" : packSlug ? "pack" : "course",
          value: order.amount,
          currency: order.currency,
          paymentType: "KORYXA Pay (Mobile Money / CB)",
          eventId: `pay_${attemptId}`,
          userHints: {
            email: customerEmail || undefined,
            phone: customerPhone.trim() || undefined,
            full_name: customerName.trim() || undefined,
          },
        });
        await new Promise((resolve) => setTimeout(resolve, 150));
        window.location.href = checkoutUrl;
      } else {
        setError("Lien de paiement KORYXA Pay non disponible actuellement.");
      }
    } catch (err: any) {
      setError(getApiErrorMessage(err));
    } finally {
      setInitiatingPay(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-slate-950 antialiased flex flex-col justify-between">
      {/* Header Tunnel de Vente épuré sans menu distrayant */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group" aria-label="Accueil KORYXA Formation">
            <span className="relative inline-flex">
              <SantaHatBadge className="-top-2.5 -left-2 w-6 h-6" />
              <span className="relative flex h-8 w-8 overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs transition group-hover:scale-105">
                <Image
                  src="/assets/brand/koryxa-formation-logo.webp"
                  alt="KORYXA"
                  width={32}
                  height={32}
                  className="h-full w-full object-contain"
                  priority
                />
              </span>
            </span>
            <div className="flex flex-col leading-none">
              <span className="text-lg sm:text-xl font-black tracking-tight text-slate-900">
                KORY<span className="text-[#00a86b]">XA</span>
              </span>
              <span className="text-[10px] font-semibold text-slate-500">Pôle Formation</span>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-white hover:text-[#008b58]"
          >
            <ArrowLeft size={14} /> Retour au catalogue
          </Link>
        </div>
      </header>

      <main className="px-4 py-8 sm:px-6 lg:px-8 lg:py-12 flex-1">
        <div className="mx-auto max-w-5xl">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 transition hover:text-[#008b58]"
          >
            <ArrowLeft size={16} /> Retour aux formations
          </Link>

          <section className="mt-4 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
            <div className="grid lg:grid-cols-[0.95fr_1.05fr]">
              {/* Colonne Gauche : Récapitulatif */}
              <aside className="border-b border-slate-200/80 bg-[#F4F7FA]/80 p-6 sm:p-8 lg:border-b-0 lg:border-r lg:p-10">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#00a86b]/30 bg-[#00a86b]/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#008b58]">
                  <ReceiptText size={14} /> KORYXA Checkout
                </div>
                <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                  Finaliser ma commande
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  Accès individuel illimité à vie avec projets portfolios, exercices et certification officielle KORYXA inclus.
                </p>

                {order && (
                  <div className="mt-8 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#008b58]">
                      {packSlug ? <Package size={14} /> : <BookOpen size={14} />}
                      {order.course_title || order.course_slug.replaceAll("-", " ")}
                    </div>
                    <p className="mt-3 text-3xl sm:text-4xl font-black text-slate-950">
                      {Number(order.amount).toLocaleString("fr-FR")}{" "}
                      <span className="text-xl font-bold text-[#008b58]">{order.currency === "XOF" ? "FCFA" : order.currency}</span>
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-[#008b58]">
                      ≈ {formatUsd(Number(order.amount))} USD
                    </p>
                    {bookSlug && (
                      <div className="mt-4 border-t border-slate-200/80 pt-4">
                        <p className="text-xs font-bold text-[#008b58]">
                          {bookInfo?.pricing.announcement || "Prix de lancement : 2 000 FCFA pendant deux semaines. Ensuite : 7 500 FCFA."}
                        </p>
                        <ul className="mt-2.5 space-y-2 text-xs text-slate-600">
                          <li className="flex items-start gap-2">
                            <Check size={14} className="mt-0.5 shrink-0 text-[#00a86b]" />
                            <span>PDF téléchargeable (80 pages, 20 chapitres, corrigés & annexes)</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <Check size={14} className="mt-0.5 shrink-0 text-[#00a86b]" />
                            <span>Édition interactive dans la plateforme (simulateurs & graphiques)</span>
                          </li>
                        </ul>
                      </div>
                    )}
                    {packInfo && (
                      <p className="mt-1 text-xs font-semibold text-slate-400 line-through">
                        Prix public : {Number(packInfo.originalPrice).toLocaleString("fr-FR")} FCFA ({formatUsd(packInfo.originalPrice)})
                      </p>
                    )}

                    {challengeInfo && (
                      <>
                        <p className="mt-1 text-xs font-semibold text-slate-400 line-through">
                          Prix public : {Number(challengeInfo.originalPrice).toLocaleString("fr-FR")} FCFA ({formatUsd(challengeInfo.originalPrice)})
                        </p>
                        <p className="mt-1.5 text-xs font-bold text-[#008b58]">
                          {challengeInfo.dates}
                        </p>
                        <div className="mt-5 border-t border-slate-200/80 pt-4">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-700">Inclus dans votre place :</p>
                          <ul className="mt-2.5 space-y-2 text-xs text-slate-600">
                            {challengeInfo.includes.map((item, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <Check size={14} className="mt-0.5 shrink-0 text-[#00a86b]" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </>
                    )}

                    {packInfo && (
                      <div className="mt-5 border-t border-slate-200/80 pt-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-700">Formations incluses :</p>
                        <ul className="mt-2.5 space-y-2 text-xs text-slate-600">
                          {packInfo.courses.map((c, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <Check size={14} className="mt-0.5 shrink-0 text-[#00a86b]" />
                              <span>{c}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="mt-5 flex items-center justify-between border-t border-slate-200/80 pt-4 text-xs">
                      <span className="font-medium text-slate-500">Statut de la commande :</span>
                      <span className="rounded-full bg-[#00a86b]/15 px-2.5 py-0.5 font-bold text-[#008b58]">
                        {order.status === "pending"
                          ? "En attente"
                          : order.status === "paid"
                          ? "Payée"
                          : order.status}
                      </span>
                    </div>
                  </div>
                )}

                <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <ShieldCheck size={16} className="text-[#00a86b]" /> Paiement 100% sécurisé par KORYXA Tech Store
                </div>
              </aside>

              {/* Colonne Droite : Formulaire & Coordonnées */}
              <div className="bg-white p-4 sm:p-8 lg:p-10">
                {loading ? (
                  <div className="flex min-h-80 items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-[#00a86b]" />
                  </div>
                ) : order?.status === "paid" ? (
                  <div className="py-10 text-center">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#00a86b]/15 text-[#008b58]">
                      <CheckCircle2 size={36} />
                    </div>
                    <h2 className="mt-5 text-2xl font-black text-slate-950">Paiement validé avec succès !</h2>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">
                      {bookSlug
                        ? `Votre ouvrage « ${order.course_title} » est désormais débloqué à vie dans votre espace personnel KORYXA.`
                        : enrolledCourses.length > 1
                        ? `Vos ${enrolledCourses.length} formations sont activées à vie sur votre compte KORYXA. Vous pouvez commencer dès maintenant.`
                        : "Votre accès à la formation est activé à vie. Vous pouvez dès maintenant commencer vos cours."}
                    </p>
                    {bookSlug ? (
                      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                        {(bookInfo?.has_interactive ?? fallbackBookInfo?.has_interactive) !== false ? (
                          <Link
                            href={`/livres/${encodeURIComponent(bookSlug)}/lire`}
                            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#00a86b] px-6 text-sm font-bold text-white shadow-lg shadow-[#00a86b]/20 transition hover:bg-[#008b58]"
                          >
                            Ouvrir l’édition interactive
                          </Link>
                        ) : (
                          <Link
                            href={`/livres/${encodeURIComponent(bookSlug)}`}
                            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#00a86b] px-6 text-sm font-bold text-white shadow-lg shadow-[#00a86b]/20 transition hover:bg-[#008b58]"
                          >
                            Accéder aux 5 PDF individuels
                          </Link>
                        )}
                        <a
                          href={`/api/books/${encodeURIComponent(bookSlug)}/pdf`}
                          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-slate-900 transition hover:border-[#00a86b]"
                        >
                          {(bookInfo?.downloads?.length || fallbackBookInfo?.downloads?.length || 0) > 1
                            ? "Télécharger le Pack (.ZIP)"
                            : "Télécharger le PDF"}
                        </a>
                      </div>
                    ) : (
                      <Link
                        href={packSlug || enrolledCourses.length > 1 ? "/dashboard" : `/dashboard?course=${encodeURIComponent(activeSlug)}`}
                        className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-[#00a86b] px-6 text-sm font-bold text-white shadow-lg shadow-[#00a86b]/20 transition hover:bg-[#008b58]"
                      >
                        Ouvrir mon espace apprenant
                      </Link>
                    )}

                    {/* Offre complémentaire post-achat : Livres & 8 Formations uniquement */}
                    <div className="mt-8 border-t border-emerald-200/80 pt-6 text-left">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#008b58]">
                        Complétez votre parcours KORYXA
                      </p>
                      <h3 className="mt-1 text-base font-extrabold text-[#0B2545]">
                        Souvent ajoutés ensemble pour progresser plus vite
                      </h3>
                      <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {getPostPurchaseRecommendations(
                          activeSlug,
                          bookSlug ? "book" : challengeSlug ? "challenge" : packSlug ? "pack" : "course"
                        ).map((offer) => (
                          <div
                            key={offer.href}
                            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                          >
                            <div>
                              <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-[#008b58]">
                                {offer.badge}
                              </span>
                              <h4 className="mt-2 text-sm font-extrabold text-[#0B2545] leading-snug">
                                {offer.title}
                              </h4>
                              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                {offer.description}
                              </p>
                            </div>
                            <div className="mt-3.5 flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                              <span className="text-sm font-black text-[#0B2545]">{offer.price}</span>
                              <Link
                                href={offer.href}
                                className="inline-flex h-8 items-center justify-center rounded-full bg-[#0B2545] px-3.5 text-[11px] font-extrabold text-white hover:bg-[#00a86b] transition whitespace-nowrap"
                              >
                                Ajouter →
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <CheckoutIdentityBlock onIdentityDetected={handleIdentityDetected} />

                    {/* Option 1 : KORYXA Pay en ligne */}
                    <div className="rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-4 sm:p-6 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#008b58]">
                          <CheckCircle2 size={15} /> Recommandé · Instantané
                        </div>
                        <span className="rounded-full bg-[#00a86b]/15 px-3 py-1 text-[11px] font-bold text-[#008b58]">
                          KORYXA Pay API
                        </span>
                      </div>

                      <h3 className="mt-3 text-xl font-black text-slate-950">Paiement en ligne sécurisé KORYXA Pay</h3>
                      <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600">
                        {bookSlug
                          ? "Réglez par Mobile Money ou Carte Bancaire via notre partenaire sécurisé LeekPay. Votre ouvrage sera débloqué automatiquement dès validation."
                          : "Réglez directement par Mobile Money ou Carte Bancaire sur le portail officiel KORYXA Pay. Votre formation sera activée automatiquement dès validation."}
                      </p>

                      <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                          Nom complet
                          <input
                            value={customerName}
                            onChange={(event) => setCustomerName(event.target.value)}
                            autoComplete="name"
                            placeholder="Votre nom complet"
                            className="min-h-11 rounded-xl border border-slate-200/80 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#00a86b] focus:ring-1 focus:ring-[#00a86b]"
                          />
                        </label>
                        <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                          Numéro Mobile Money
                          <input
                            value={customerPhone}
                            onChange={(event) => setCustomerPhone(event.target.value)}
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            placeholder="Ex. +228 90 00 00 00"
                            className="min-h-11 rounded-xl border border-slate-200/80 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#00a86b] focus:ring-1 focus:ring-[#00a86b]"
                          />
                        </label>
                      </div>

                      <button
                        type="button"
                        onClick={handleKoryxaPayCheckout}
                        disabled={initiatingPay || loading}
                        className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00a86b] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#00a86b]/20 transition hover:bg-[#008b58] disabled:opacity-60"
                      >
                        {initiatingPay ? <Loader2 size={18} className="animate-spin" /> : <ExternalLink size={18} />}
                        {initiatingPay
                          ? "Connexion à KORYXA Pay..."
                          : isSignedIn === false
                          ? `Se connecter pour payer ${Number(order?.amount || 0).toLocaleString("fr-FR")} FCFA (${formatUsd(Number(order?.amount || 0))}) →`
                          : `Payer ${Number(order?.amount || 0).toLocaleString("fr-FR")} FCFA (${formatUsd(Number(order?.amount || 0))}) avec KORYXA Pay →`}
                      </button>

                      <p className="mt-3 text-[11px] leading-relaxed text-slate-500 text-center">
                        Vous allez être redirigé vers la page sécurisée de notre partenaire Mobile Money (<strong>LeekPay</strong>). De légers frais opérateur peuvent s’afficher lors du règlement. Votre accès KORYXA est débloqué automatiquement dès confirmation.
                      </p>
                    </div>

                    {error && (
                      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
                        {error}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Footer épuré sans liens de dispersion */}
      <footer className="border-t border-slate-200/80 bg-white px-4 py-4 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-5xl flex-col sm:flex-row items-center justify-between gap-2">
          <p>© {new Date().getFullYear()} KORYXA — Paiement 100% sécurisé Mobile Money &amp; CB</p>
          <a
            href="https://wa.me/22892092572"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#008b58] font-bold hover:underline"
          >
            Assistance WhatsApp direct (+228 92 09 25 72)
          </a>
        </div>
      </footer>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutContent />
    </Suspense>
  );
}
