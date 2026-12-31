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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function ClerkCheckoutIdentity({
  onIdentityDetected,
  compactOnly,
}: {
  onIdentityDetected: (identity: { name?: string; phone?: string; email?: string; isSignedIn: boolean }) => void;
  compactOnly?: boolean;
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

  if (compactOnly) return null;

  if (!isLoaded) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-[#F4F7FA] px-4 py-3 text-xs font-medium text-slate-500">
        <Loader2 size={15} className="animate-spin text-[#00a86b]" />
        <span>Vérification de session…</span>
      </div>
    );
  }

  if (isSignedIn && user) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00a86b]/15 text-[#008b58]">
            <CheckCircle2 size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#008b58]">Compte KORYXA actif</p>
            <p className="font-bold text-slate-950 text-sm truncate">{user.fullName || user.primaryEmailAddress?.emailAddress}</p>
            {user.primaryEmailAddress && (
              <p className="text-xs text-slate-500 truncate">{user.primaryEmailAddress.emailAddress}</p>
            )}
          </div>
        </div>
        <span className="hidden sm:inline-flex shrink-0 rounded-full bg-white border border-emerald-200 px-3 py-1 text-[11px] font-bold text-[#008b58] shadow-xs">
          Accès immédiat
        </span>
      </div>
    );
  }

  const currentNext = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/checkout";

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-4 py-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
        <span className="h-2 w-2 rounded-full bg-[#00a86b] shrink-0" />
        <span>Commande express · aucune inscription requise avant paiement</span>
      </div>
      <Link
        href={`/login?next=${encodeURIComponent(currentNext)}`}
        className="inline-flex items-center gap-1 text-xs font-bold text-[#0B2545] hover:text-[#008b58] transition"
      >
        <LogIn size={13} /> Déjà un compte ? Se connecter
      </Link>
    </div>
  );
}

function SessionCheckoutIdentity({
  onIdentityDetected,
  compactOnly,
}: {
  onIdentityDetected: (identity: { name?: string; phone?: string; email?: string; isSignedIn: boolean }) => void;
  compactOnly?: boolean;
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

  if (compactOnly || !checked) return null;

  if (user) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00a86b]/15 text-[#008b58]">
            <CheckCircle2 size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#008b58]">Compte KORYXA actif</p>
            <p className="font-bold text-slate-950 text-sm truncate">{user.name}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
        </div>
      </div>
    );
  }

  const currentNext = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/checkout";

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-4 py-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
        <span className="h-2 w-2 rounded-full bg-[#00a86b] shrink-0" />
        <span>Commande express · aucune inscription requise avant paiement</span>
      </div>
      <Link
        href={`/login?next=${encodeURIComponent(currentNext)}`}
        className="inline-flex items-center gap-1 text-xs font-bold text-[#0B2545] hover:text-[#008b58] transition"
      >
        <LogIn size={13} /> Déjà un compte ? Se connecter
      </Link>
    </div>
  );
}

function CheckoutIdentityBlock({
  onIdentityDetected,
  compactOnly,
}: {
  onIdentityDetected: (identity: { name?: string; phone?: string; email?: string; isSignedIn: boolean }) => void;
  compactOnly?: boolean;
}) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return <SessionCheckoutIdentity onIdentityDetected={onIdentityDetected} compactOnly={compactOnly} />;
  }
  return <ClerkCheckoutIdentity onIdentityDetected={onIdentityDetected} compactOnly={compactOnly} />;
}

type PostPurchaseOffer = {
  badge: string;
  title: string;
  why: string;
  description: string;
  price: string;
  href: string;
};

const BOOK_STATISTIQUE_OFFER: PostPurchaseOffer = {
  badge: "Ouvrage pratique · Prix lancement",
  title: "La statistique en entreprise",
  why: "Suite logique pour piloter par les chiffres",
  description: "Maîtriser vos ventes, marges et bénéfices grâce aux chiffres (PDF 80 pages + 4 simulateurs interactifs).",
  price: "2 000 FCFA",
  href: "/checkout?book=statistique-appliquee-entreprise",
};

const BOOK_NEXTSTEP_OFFER: PostPurchaseOffer = {
  badge: "Coffret 4 livres · 178 pages + guide",
  title: "De l’idée à l’entreprise en 4 étapes",
  why: "Suite logique pour monétiser vos compétences",
  description: "Lancer un business rentable à côté de son salaire sans risquer son épargne (5 PDF + ZIP).",
  price: "5 000 FCFA",
  href: "/checkout?book=nextstep-business-pack-4-livres",
};

function getPostPurchaseRecommendations(
  activeSlug: string,
  itemType: "book" | "challenge" | "pack" | "course"
): PostPurchaseOffer[] {
  // 1. Livres
  if (itemType === "book" && activeSlug === "nextstep-business-pack-4-livres") {
    return [
      {
        ...BOOK_STATISTIQUE_OFFER,
        why: "Indispensable dès vos premières ventes",
        description: "Analysez vos ventes, votre marge et votre trésorerie sans erreur grâce à 20 chapitres concrets + 4 simulateurs.",
      },
      {
        badge: "Formation pratique · 12 modules",
        title: "Excel Data Analyst",
        why: "L’outil terrain n°1 des entrepreneurs",
        description: "Construisez vous-même vos tableaux de bord de ventes, stocks et rentabilité sur Excel avec notre lab interactif.",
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
        why: "Automatisez tout ce que vous apprenez dans le livre",
        description: "Passez des concepts du livre au code Python concret : tests statistiques, segmentation client et prévisions.",
        price: "8 000 FCFA",
        href: "/checkout?course=statistics-data-science-python",
      },
      BOOK_NEXTSTEP_OFFER,
    ];
  }

  // 2. Packs Carrière (ne jamais recommander un cours déjà inclus dans le pack acheté)
  if (itemType === "pack") {
    if (activeSlug === "full-stack-data-analyst") {
      return [
        {
          badge: "Évolution naturelle · 8 modules",
          title: "Python Data Analyst",
          why: "Complète votre triptyque Excel + SQL + Power BI",
          description: "Automatisez vos analyses de gros volumes de données avec Pandas et Python pour viser des postes Data Analyst senior.",
          price: "8 000 FCFA",
          href: "/checkout?course=python-data-analyst",
        },
        BOOK_STATISTIQUE_OFFER,
      ];
    }

    if (activeSlug === "data-scientist-ai-engineer") {
      return [
        {
          badge: "Compétence production · 12 modules",
          title: "Data Engineering avec Python et SQL",
          why: "Le chaînon manquant pour industrialiser vos modèles IA",
          description: "Concevez des pipelines ETL/ELT fiables, automatisés et prêts pour la production autour de vos modèles ML et RAG.",
          price: "12 000 FCFA",
          href: "/checkout?course=data-engineering-python-sql",
        },
        BOOK_NEXTSTEP_OFFER,
      ];
    }

    if (activeSlug === "data-ultimate-all-access") {
      return [BOOK_STATISTIQUE_OFFER, BOOK_NEXTSTEP_OFFER];
    }
  }

  // 3. Les 8 formations individuelles (progression logique métier)
  const nextByCourse: Record<string, [PostPurchaseOffer, PostPurchaseOffer]> = {
    "excel-data-analyst": [
      {
        badge: "Étape suivante recommandée · 12 modules",
        title: "SQL Data Analyst (PostgreSQL)",
        why: "Passez des fichiers Excel aux vraies bases d’entreprise",
        description: "Interrogez des millions de lignes avec SQL, CTE et fonctions analytiques dans un vrai environnement PostgreSQL.",
        price: "5 000 FCFA",
        href: "/checkout?course=sql-data-analyst",
      },
      BOOK_STATISTIQUE_OFFER,
    ],
    "sql-data-analyst": [
      {
        badge: "Étape suivante recommandée · 12 modules",
        title: "Power BI Data Analyst",
        why: "Transformez vos requêtes SQL en tableaux de bord exécutifs",
        description: "Maîtrisez le modèle en étoile, DAX et les dashboards interactifs que les directions adorent.",
        price: "8 000 FCFA",
        href: "/checkout?course=power-bi-data-analyst",
      },
      BOOK_STATISTIQUE_OFFER,
    ],
    "power-bi-data-analyst": [
      {
        badge: "Duo indispensable · 12 modules",
        title: "SQL Data Analyst (PostgreSQL)",
        why: "Maîtrisez la source de données derrière Power BI",
        description: "Préparez des tables propres et rapides en SQL pour alimenter tous vos rapports Power BI sans dépendre de l’IT.",
        price: "5 000 FCFA",
        href: "/checkout?course=sql-data-analyst",
      },
      {
        badge: "Montée en gamme · 8 modules",
        title: "Python Data Analyst",
        why: "Automatisez les analyses complexes hors de portée de la BI",
        description: "Nettoyage automatisé, scripts reproductibles et exploration avancée avec Python & Pandas.",
        price: "8 000 FCFA",
        href: "/checkout?course=python-data-analyst",
      },
    ],
    "python-data-analyst": [
      {
        badge: "Étape suivante recommandée · 12 modules",
        title: "Statistiques & Data Science avec Python",
        why: "Passez de la description à la preuve et à la prévision",
        description: "Tests d’hypothèses, régressions, segmentation et probabilités appliqués sur des cas réels d’entreprise.",
        price: "8 000 FCFA",
        href: "/checkout?course=statistics-data-science-python",
      },
      {
        badge: "Base incontournable · 12 modules",
        title: "SQL Data Analyst (PostgreSQL)",
        why: "90 % des missions Python exigent aussi SQL",
        description: "Extrayez directement vos datasets depuis PostgreSQL avant de les analyser en Python.",
        price: "5 000 FCFA",
        href: "/checkout?course=sql-data-analyst",
      },
    ],
    "statistics-data-science-python": [
      {
        badge: "Étape suivante recommandée · 12 modules",
        title: "Machine Learning avec Python",
        why: "Passez des statistiques aux modèles prédictifs",
        description: "Prédisez le churn client, les ventes et les risques métier avec Scikit-learn, XGBoost et validation croisée.",
        price: "12 000 FCFA",
        href: "/checkout?course=machine-learning-python",
      },
      BOOK_STATISTIQUE_OFFER,
    ],
    "machine-learning-python": [
      {
        badge: "Spécialisation haute valeur · 12 modules",
        title: "LLM RAG Developer",
        why: "Ajoutez l’IA Générative à votre profil Data Scientist",
        description: "Construisez des assistants IA d’entreprise fiables sur vos propres documents (embeddings, chunking, garde-fous).",
        price: "12 000 FCFA",
        href: "/checkout?course=llm-rag",
      },
      {
        badge: "Industrialisation · 12 modules",
        title: "Data Engineering avec Python et SQL",
        why: "Mettez vos données et modèles en production proprement",
        description: "Pipelines ETL/ELT, qualité des données et orchestration pour passer du notebook à la production.",
        price: "12 000 FCFA",
        href: "/checkout?course=data-engineering-python-sql",
      },
    ],
    "data-engineering-python-sql": [
      {
        badge: "Synergie IA moderne · 12 modules",
        title: "LLM RAG Developer",
        why: "Allez des pipelines classiques aux pipelines IA & vectoriels",
        description: "Maîtrisez l’ingestion documentaire, le chunking et le RAG pour bâtir des architectures IA prêtes pour l’entreprise.",
        price: "12 000 FCFA",
        href: "/checkout?course=llm-rag",
      },
      {
        badge: "Complément analytique · 12 modules",
        title: "Machine Learning avec Python",
        why: "Comprenez les modèles alimentés par vos pipelines",
        description: "Feature engineering, scoring et déploiement de modèles prédictifs sur vos données préparées.",
        price: "12 000 FCFA",
        href: "/checkout?course=machine-learning-python",
      },
    ],
    "llm-rag": [
      {
        badge: "Socle production · 12 modules",
        title: "Data Engineering avec Python et SQL",
        why: "Un système RAG n’est fiable que si son pipeline de données l’est",
        description: "Structurez vos flux d’ingestion, qualité documentaire et bases SQL pour des applications IA robustes.",
        price: "12 000 FCFA",
        href: "/checkout?course=data-engineering-python-sql",
      },
      {
        badge: "Complément IA · 12 modules",
        title: "Machine Learning avec Python",
        why: "Combinez LLM génératif et modèles prédictifs classiques",
        description: "Scoring, classification et prévisions chiffrées pour couvrir 100 % des besoins IA en entreprise.",
        price: "12 000 FCFA",
        href: "/checkout?course=machine-learning-python",
      },
    ],
  };

  return (
    nextByCourse[activeSlug] || [
      {
        badge: "Formation pratique · 12 modules",
        title: "SQL Data Analyst (PostgreSQL)",
        why: "La compétence la plus demandée en entreprise",
        description: "Interrogez de vraies bases d’entreprise avec SQL, CTE et fonctions analytiques.",
        price: "5 000 FCFA",
        href: "/checkout?course=sql-data-analyst",
      },
      BOOK_STATISTIQUE_OFFER,
    ]
  );
}

const LAST_CHECKOUT_STORAGE_KEY = "koryxa_last_checkout_v1";
const PAID_RECEIPT_STORAGE_PREFIX = "koryxa_paid_receipt_v1_";

type SavedCheckoutContext = {
  itemType: "book" | "challenge" | "pack" | "course";
  slug: string;
  amount?: number;
  email?: string;
};

type SavedPaidReceipt = {
  itemType: "book" | "challenge" | "pack" | "course";
  slug: string;
  amount?: number;
  buyerEmail?: string;
  downloadToken?: string;
};

function readSavedCheckoutContext(): SavedCheckoutContext | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(LAST_CHECKOUT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedCheckoutContext;
    if (parsed?.slug && parsed?.itemType) return parsed;
  } catch {}
  return null;
}

function readSavedPaidReceipt(paymentId: string): SavedPaidReceipt | null {
  if (typeof window === "undefined" || !paymentId) return null;
  try {
    const raw = window.sessionStorage.getItem(`${PAID_RECEIPT_STORAGE_PREFIX}${paymentId}`);
    if (!raw) return null;
    return JSON.parse(raw) as SavedPaidReceipt;
  } catch {}
  return null;
}

function CheckoutContent() {
  const searchParams = useSearchParams();
  const urlCourseSlug = searchParams.get("course");
  const urlPackSlug = searchParams.get("pack");
  const urlChallengeSlug = searchParams.get("challenge");
  const urlBookSlug = searchParams.get("book");
  const partnerCode = searchParams.get("ref");
  const returnedPaymentId = searchParams.get("payment_id") || searchParams.get("paymentId");
  const returnedOrderId = searchParams.get("order_id") || searchParams.get("orderId");
  const returnedStatus = (searchParams.get("status") || searchParams.get("payment") || "").toLowerCase();

  const [resolvedReturnItem, setResolvedReturnItem] = useState<SavedCheckoutContext | null>(null);
  const [downloadToken, setDownloadToken] = useState<string>("");
  const [buyerEmail, setBuyerEmail] = useState<string>("");

  // Si KORYXA Pay redirige vers /checkout?payment_id=... sans les paramètres ?book=/?course=,
  // on restaure le contexte exact depuis sessionStorage (puis depuis la réponse serveur).
  useEffect(() => {
    if (returnedPaymentId) {
      const savedReceipt = readSavedPaidReceipt(returnedPaymentId);
      if (savedReceipt) {
        if (savedReceipt.downloadToken) setDownloadToken(savedReceipt.downloadToken);
        if (savedReceipt.buyerEmail) setBuyerEmail(savedReceipt.buyerEmail);
        if (!urlBookSlug && !urlChallengeSlug && !urlPackSlug && !urlCourseSlug) {
          setResolvedReturnItem({
            itemType: savedReceipt.itemType,
            slug: savedReceipt.slug,
            amount: savedReceipt.amount,
            email: savedReceipt.buyerEmail,
          });
        }
      }
    }
    if (urlBookSlug || urlChallengeSlug || urlPackSlug || urlCourseSlug) return;
    if (!returnedPaymentId && !returnedOrderId && !returnedStatus) return;
    const saved = readSavedCheckoutContext();
    if (saved) {
      setResolvedReturnItem(saved);
      if (saved.email) setBuyerEmail((prev) => prev || saved.email || "");
    }
  }, [urlBookSlug, urlChallengeSlug, urlPackSlug, urlCourseSlug, returnedPaymentId, returnedOrderId, returnedStatus]);

  const bookSlug = urlBookSlug || (resolvedReturnItem?.itemType === "book" ? resolvedReturnItem.slug : null);
  const challengeSlug = urlChallengeSlug || (resolvedReturnItem?.itemType === "challenge" ? resolvedReturnItem.slug : null);
  const packSlug = urlPackSlug || (resolvedReturnItem?.itemType === "pack" ? resolvedReturnItem.slug : null);
  const courseSlug = urlCourseSlug || (resolvedReturnItem?.itemType === "course" ? resolvedReturnItem.slug : null);

  const packInfo = packSlug ? careerPacksConfig[packSlug] : null;
  const challengeInfo = challengeSlug ? challengesConfig[challengeSlug] : null;
  const activeSlug = bookSlug || challengeSlug || packSlug || courseSlug || "python-data-analyst";
  const activeItemType: "book" | "challenge" | "pack" | "course" = bookSlug
    ? "book"
    : challengeSlug
    ? "challenge"
    : packSlug
    ? "pack"
    : "course";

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
  const activeBookData = bookInfo || fallbackBookInfo || null;
  const order: Order = {
    id: `${activeItemType}-${activeSlug}`,
    course_slug: activeSlug,
    course_title: activeBookData?.title || (bookSlug ? "Ouvrage KORYXA" : null) || challengeInfo?.title || packInfo?.title || courseInfo?.title || "Formation KORYXA",
    amount:
      resolvedReturnItem?.amount && confirmedPaid
        ? resolvedReturnItem.amount
        : bookSlug
        ? (activeBookData?.pricing.current_price ?? 5000)
        : challengeInfo?.price || packInfo?.price || coursePrices[activeSlug] || 8000,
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
          const verifiedType = (
            data.item_type === "book" ||
            data.item_type === "pack" ||
            data.item_type === "challenge" ||
            data.item_type === "course"
              ? data.item_type
              : activeItemType
          ) as "book" | "challenge" | "pack" | "course";
          const verifiedSlug = data.item_slug || activeSlug;
          const verifiedAmount =
            typeof data.amount_verified === "number" && data.amount_verified > 0
              ? data.amount_verified
              : order.amount;

          const verifiedEmail = (data.buyer_email || "").trim().toLowerCase();
          const verifiedDlToken = (data.download_token || "").trim();

          setResolvedReturnItem({
            itemType: verifiedType,
            slug: verifiedSlug,
            amount: verifiedAmount,
            email: verifiedEmail || undefined,
          });
          if (verifiedEmail) setBuyerEmail(verifiedEmail);
          if (verifiedDlToken) setDownloadToken(verifiedDlToken);

          if (returnedPaymentId) {
            try {
              window.sessionStorage.setItem(
                `${PAID_RECEIPT_STORAGE_PREFIX}${returnedPaymentId}`,
                JSON.stringify({
                  itemType: verifiedType,
                  slug: verifiedSlug,
                  amount: verifiedAmount,
                  buyerEmail: verifiedEmail || undefined,
                  downloadToken: verifiedDlToken || undefined,
                } satisfies SavedPaidReceipt)
              );
            } catch {}
          }

          const verifiedTitle =
            (verifiedType === "book" ? getFallbackBookBySlug(verifiedSlug)?.title : null) ||
            careerPacksConfig[verifiedSlug]?.title ||
            (courseCatalog as Record<string, { title: string }>)[verifiedSlug]?.title ||
            order.course_title ||
            verifiedSlug;

          trackPurchase({
            transactionId: returnedPaymentId || returnedOrderId,
            contentName: verifiedTitle,
            contentId: verifiedSlug,
            contentType: verifiedType,
            value: verifiedAmount,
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
    const cleanName = customerName.trim();
    const cleanEmail = customerEmail.trim().toLowerCase();
    const cleanPhone = customerPhone.trim();

    if (cleanName.length < 2) {
      setError("Veuillez renseigner votre nom complet.");
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setError("Veuillez renseigner une adresse email valide pour recevoir votre accès à vie.");
      return;
    }
    if (cleanPhone.replace(/\D/g, "").length < 8) {
      setError("Veuillez renseigner un numéro Mobile Money / WhatsApp valide.");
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
        item_type: activeItemType,
        partner_code: partnerCode,
        customer_name: cleanName,
        customer_email: cleanEmail,
        customer_phone: cleanPhone,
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
        try {
          window.sessionStorage.setItem(
            LAST_CHECKOUT_STORAGE_KEY,
            JSON.stringify({
              itemType: activeItemType,
              slug: activeSlug,
              amount: order.amount,
              email: cleanEmail,
            } satisfies SavedCheckoutContext)
          );
        } catch {}
        trackAddPaymentInfo({
          contentName: order.course_title || activeSlug,
          contentId: activeSlug,
          contentType: activeItemType,
          value: order.amount,
          currency: order.currency,
          paymentType: "KORYXA Pay (Mobile Money / CB)",
          eventId: `pay_${attemptId}`,
          userHints: {
            email: cleanEmail || undefined,
            phone: cleanPhone || undefined,
            full_name: cleanName || undefined,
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

  const effectiveBuyerEmail = buyerEmail || customerEmail;
  const targetCourseDashboard =
    packSlug || enrolledCourses.length > 1
      ? "/dashboard"
      : `/dashboard?course=${encodeURIComponent(activeSlug)}`;
  const buildBookFileHref = (slug: string, fileId?: string) => {
    const qs = new URLSearchParams();
    if (fileId) qs.set("file", fileId);
    if (downloadToken) qs.set("dl_token", downloadToken);
    const query = qs.toString();
    return `/api/books/${encodeURIComponent(slug)}/pdf${query ? `?${query}` : ""}`;
  };
  const buildBookInteractiveHref = (slug: string) =>
    `/livres/${encodeURIComponent(slug)}/lire${downloadToken ? `?dl_token=${encodeURIComponent(downloadToken)}` : ""}`;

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
            href={bookSlug ? `/livres/${encodeURIComponent(bookSlug)}` : "/"}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-[#008b58]"
          >
            <ArrowLeft size={16} /> {bookSlug ? "Retour à la fiche de l’ouvrage" : "Retour aux formations"}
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
                  {bookSlug
                    ? "Livraison numérique immédiate après validation Mobile Money ou CB. Accès illimité à vie depuis votre espace KORYXA."
                    : "Accès individuel illimité à vie avec labs interactifs, projets portfolios, exercices et certification officielle KORYXA inclus."}
                </p>

                {order && (
                  <div className="mt-8 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#008b58]">
                      {packSlug ? <Package size={14} /> : <BookOpen size={14} />}
                      {order.course_title || order.course_slug.replaceAll("-", " ")}
                    </div>
                    <p className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">
                      {Number(order.amount).toLocaleString("fr-FR")}{" "}
                      <span className="text-xl font-bold text-[#008b58]">{order.currency === "XOF" ? "FCFA" : order.currency}</span>
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#008b58]">
                      ≈ {formatUsd(Number(order.amount))} USD
                    </p>
                    {bookSlug && (
                      <div className="mt-4 border-t border-slate-200/80 pt-4">
                        {activeBookData?.pricing.is_launch_active &&
                          activeBookData.pricing.regular_price > activeBookData.pricing.current_price && (
                            <p className="mb-1 text-xs font-semibold text-slate-400 line-through">
                              Prix standard : {activeBookData.pricing.regular_price.toLocaleString("fr-FR")} FCFA (
                              {formatUsd(activeBookData.pricing.regular_price)})
                            </p>
                          )}
                        <p className="text-xs font-bold text-[#008b58]">
                          {activeBookData?.pricing.announcement ||
                            "Accès immédiat à vie dans votre espace KORYXA."}
                        </p>
                        <ul className="mt-2.5 space-y-2 text-xs text-slate-600">
                          {(activeBookData?.formats && activeBookData.formats.length > 0
                            ? activeBookData.formats.map((fmt) => fmt.label)
                            : [
                                "Téléchargement immédiat en 1 clic sur téléphone et ordinateur",
                                "Accès permanent dans votre espace KORYXA",
                              ]
                          ).map((label, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <Check size={14} className="mt-0.5 shrink-0 text-[#00a86b]" />
                              <span>{label}</span>
                            </li>
                          ))}
                          <li className="flex items-start gap-2">
                            <Check size={14} className="mt-0.5 shrink-0 text-[#00a86b]" />
                            <span>Accès illimité à vie dans « Mon Espace » KORYXA</span>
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
                {/* Sonde de session toujours montée sur l'écran de confirmation pour savoir si connecté */}
                {(loading || order?.status === "paid") && (
                  <CheckoutIdentityBlock onIdentityDetected={handleIdentityDetected} compactOnly />
                )}

                {loading ? (
                  <div className="flex min-h-80 flex-col items-center justify-center gap-3 text-center">
                    <Loader2 className="h-8 w-8 animate-spin text-[#00a86b]" />
                    <p className="text-sm font-semibold text-slate-700">
                      Validation sécurisée de votre paiement et préparation de vos accès…
                    </p>
                  </div>
                ) : order?.status === "paid" ? (
                  <div className="py-6 sm:py-8 text-center">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#00a86b]/15 text-[#008b58]">
                      <CheckCircle2 size={36} />
                    </div>
                    <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-950">
                      Paiement validé avec succès !
                    </h2>
                    {effectiveBuyerEmail && (
                      <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-[#008b58]">
                        Accès rattaché à vie sur : <strong>{effectiveBuyerEmail}</strong>
                      </p>
                    )}
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">
                      {bookSlug
                        ? `Votre ouvrage « ${order.course_title} » est prêt. Téléchargez-le tout de suite ci-dessous — il reste aussi sauvegardé à vie sur votre adresse email.`
                        : enrolledCourses.length > 1
                        ? `Vos ${enrolledCourses.length} formations sont déjà débloquées à vie sur votre adresse email.`
                        : `Votre accès à « ${order.course_title} » est déjà débloqué à vie sur votre adresse email.`}
                    </p>
                    {bookSlug ? (
                      <div className="mt-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-center gap-3">
                          {(activeBookData?.has_interactive ?? true) !== false ? (
                            <Link
                              href={buildBookInteractiveHref(bookSlug)}
                              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#00a86b] px-6 text-sm font-bold text-white shadow-lg shadow-[#00a86b]/20 transition hover:bg-[#008b58]"
                            >
                              Ouvrir l’édition interactive
                            </Link>
                          ) : (
                            <a
                              href={buildBookFileHref(bookSlug)}
                              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#00a86b] px-6 text-sm font-bold text-white shadow-lg shadow-[#00a86b]/20 transition hover:bg-[#008b58]"
                            >
                              Télécharger le Coffret complet (.ZIP)
                            </a>
                          )}
                          {(activeBookData?.has_interactive ?? true) !== false ? (
                            <a
                              href={buildBookFileHref(bookSlug)}
                              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-slate-900 transition hover:border-[#00a86b]"
                            >
                              Télécharger le PDF
                            </a>
                          ) : (
                            <Link
                              href={isSignedIn === false ? "/register?next=%2Fdashboard" : "/dashboard"}
                              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-slate-900 transition hover:border-[#00a86b]"
                            >
                              {isSignedIn === false ? "Créer Mon Espace (optionnel)" : "Ouvrir Mon Espace"}
                            </Link>
                          )}
                        </div>

                        {/* Téléchargement direct en 1 clic des PDF individuels pour les coffrets multi-fichiers */}
                        {(activeBookData?.downloads?.filter((d) => !d.is_bundle).length || 0) > 1 && (
                          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 text-left">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#008b58]">
                              Téléchargement direct en 1 clic (idéal sur smartphone)
                            </p>
                            <div className="mt-2.5 grid grid-cols-1 gap-2">
                              {activeBookData?.downloads
                                ?.filter((d) => !d.is_bundle)
                                .map((item) => (
                                  <a
                                    key={item.id}
                                    href={buildBookFileHref(bookSlug, item.id)}
                                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-[#00a86b] hover:text-[#008b58]"
                                  >
                                    <span className="truncate">{item.label}</span>
                                    <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#008b58]">
                                      Télécharger PDF
                                    </span>
                                  </a>
                                ))}
                            </div>
                          </div>
                        )}

                        {isSignedIn === false && (
                          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-left text-xs text-slate-600 leading-relaxed">
                            <p className="font-bold text-[#0B2545]">Sauvegardé à vie sur KORYXA</p>
                            <p className="mt-1">
                              Pour retrouver ou retélécharger vos fichiers plus tard sur un autre appareil, il vous suffira d’ouvrir ou de créer votre compte KORYXA avec l’adresse{" "}
                              <strong className="text-slate-900">{effectiveBuyerEmail || "utilisée lors du paiement"}</strong>.
                            </p>
                          </div>
                        )}
                      </div>
                    ) : isSignedIn === false ? (
                      <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 text-left space-y-4">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#008b58]">
                            Dernière étape · 20 secondes · Aucun nouveau paiement
                          </p>
                          <h3 className="mt-1 text-base font-extrabold text-[#0B2545]">
                            Ouvrez votre espace privé pour commencer la formation
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                            Créez votre compte apprenant KORYXA avec la même adresse{" "}
                            <strong className="text-slate-900">{effectiveBuyerEmail || "utilisée au paiement"}</strong> :
                            vos modules, labs interactifs, QCM et certificat sont déjà débloqués dessus.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <Link
                            href={`/register?next=${encodeURIComponent(targetCourseDashboard)}`}
                            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#00a86b] px-5 text-xs sm:text-sm font-bold text-white shadow-sm transition hover:bg-[#008b58]"
                          >
                            Créer mon espace apprenant →
                          </Link>
                          <Link
                            href={`/login?next=${encodeURIComponent(targetCourseDashboard)}`}
                            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 transition hover:border-[#0B2545]"
                          >
                            J’ai déjà un compte · Se connecter
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <Link
                        href={targetCourseDashboard}
                        className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-[#00a86b] px-6 text-sm font-bold text-white shadow-lg shadow-[#00a86b]/20 transition hover:bg-[#008b58]"
                      >
                        Ouvrir mon espace apprenant
                      </Link>
                    )}

                    {/* Offre complémentaire post-achat : Livres & 8 Formations uniquement — 100 % logique et cohérente */}
                    <div className="mt-8 border-t border-emerald-200/80 pt-6 text-left">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#008b58]">
                        La suite logique de votre parcours KORYXA
                      </p>
                      <h3 className="mt-1 text-base font-extrabold text-[#0B2545]">
                        Suggestions cohérentes avec votre achat
                      </h3>
                      <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {getPostPurchaseRecommendations(activeSlug, activeItemType).map((offer) => (
                          <div
                            key={offer.href}
                            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                          >
                            <div>
                              <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-[#008b58]">
                                {offer.badge}
                              </span>
                              <h4 className="mt-2 text-sm font-bold text-[#0B2545] leading-snug">
                                {offer.title}
                              </h4>
                              <p className="mt-1 text-[11px] font-semibold text-[#008b58]">
                                {offer.why}
                              </p>
                              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                {offer.description}
                              </p>
                            </div>
                            <div className="mt-3.5 flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                              <span className="text-sm font-extrabold text-[#0B2545]">{offer.price}</span>
                              <Link
                                href={offer.href}
                                className="inline-flex h-8 items-center justify-center rounded-full bg-[#0B2545] px-3.5 text-[11px] font-bold text-white hover:bg-[#00a86b] transition whitespace-nowrap"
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
                  <div className="space-y-5">
                    <CheckoutIdentityBlock onIdentityDetected={handleIdentityDetected} />

                    {/* Option 1 : KORYXA Pay en ligne — Paiement Express sans inscription préalable */}
                    <div className="rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-4 sm:p-6 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#008b58]">
                          <CheckCircle2 size={15} /> Paiement express · Instantané
                        </div>
                        <span className="rounded-full bg-[#00a86b]/15 px-3 py-1 text-[11px] font-bold text-[#008b58]">
                          KORYXA Pay API
                        </span>
                      </div>

                      <h3 className="mt-3 text-xl font-extrabold tracking-tight text-slate-950">
                        Paiement en ligne sécurisé KORYXA Pay
                      </h3>
                      <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600">
                        {bookSlug
                          ? "Réglez par Mobile Money ou Carte Bancaire sans créer de compte au préalable. Vos fichiers PDF/ZIP s’affichent immédiatement après validation."
                          : "Réglez directement par Mobile Money ou Carte Bancaire. Votre accès est rattaché automatiquement à votre adresse email dès validation."}
                      </p>

                      <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                          Nom complet
                          <input
                            value={customerName}
                            onChange={(event) => setCustomerName(event.target.value)}
                            autoComplete="name"
                            placeholder="Ex. Kofi Mensah"
                            className="min-h-11 rounded-xl border border-slate-200/80 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#00a86b] focus:ring-1 focus:ring-[#00a86b]"
                          />
                        </label>
                        <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                          Numéro Mobile Money / WhatsApp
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
                        <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2">
                          <span>
                            Adresse email{" "}
                            <span className="font-normal text-slate-500">
                              ({bookSlug ? "pour sauvegarder votre coffret à vie" : "pour activer votre formation à vie"})
                            </span>
                          </span>
                          <input
                            value={customerEmail}
                            onChange={(event) => setCustomerEmail(event.target.value)}
                            type="email"
                            inputMode="email"
                            autoComplete="email"
                            readOnly={isSignedIn === true && Boolean(customerEmail)}
                            placeholder="votre.nom@gmail.com"
                            className={`min-h-11 rounded-xl border border-slate-200/80 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#00a86b] focus:ring-1 focus:ring-[#00a86b] ${
                              isSignedIn === true && customerEmail ? "bg-slate-100 text-slate-600 cursor-not-allowed" : "bg-white"
                            }`}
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
