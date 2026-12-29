"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { booksAPI, commerceAPI, type BookCatalogItem } from "@/lib/api";
import { BOOKS_FALLBACK_CATALOG, formatBookStatsLabel } from "@/lib/booksCatalog";
import { formatUsd } from "@/lib/pricing";
import { openCookiePreferences, trackViewContent } from "@/lib/tracking";
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  Download,
  Flame,
  GraduationCap,
  Layers3,
  LineChart,
  LockKeyhole,
  Network,
  Package,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import KoryxaUserNav from "@/components/auth/KoryxaUserNav";
import InstallAppButton from "@/components/pwa/InstallAppButton";
import NotificationCoachButton from "@/components/pwa/NotificationCoachButton";
import SantaHatBadge, { FestiveSnowCap } from "@/components/ui/SantaHatBadge";

interface CourseItem {
  id: string;
  slug: string;
  title: string;
  category: "Fondamentaux" | "Analytics & Data" | "IA & Ingénierie";
  tagline: string;
  duration: string;
  modulesCount: number;
  price: string;
  priceUsd: string;
  oldPrice: string;
  badge?: string;
  icon: typeof BarChart3;
  iconColor: string;
  iconBg: string;
  detailUrl: string;
  checkoutUrl: string;
  highlights: string[];
}

const COURSES: CourseItem[] = [
  // 1. Fondamentaux (5 000 FCFA)
  {
    id: "excel",
    slug: "excel-data-analyst",
    title: "Excel Data Analyst",
    category: "Fondamentaux",
    tagline: "Tableaux croisés, formules avancées, Power Query & Dashboard commercial en 1 clic.",
    duration: "28h · 12 modules",
    modulesCount: 12,
    price: "5 000 FCFA",
    priceUsd: "10 $",
    oldPrice: "39 000 FCFA",
    badge: "Indispensable",
    icon: BarChart3,
    iconColor: "text-emerald-700",
    iconBg: "bg-emerald-50 border-emerald-200",
    detailUrl: "/formations/excel-data-analyst",
    checkoutUrl: "/checkout?course=excel-data-analyst",
    highlights: ["Power Query & DAX", "Dashboard commercial", "4 classeurs XLSX réels"],
  },
  {
    id: "sql",
    slug: "sql-data-analyst",
    title: "SQL Data Analyst (PostgreSQL)",
    category: "Fondamentaux",
    tagline: "Requêtes d'entreprise, jointures, CTE, fonctions de fenêtre et vues analytiques.",
    duration: "26h · 12 modules",
    modulesCount: 12,
    price: "5 000 FCFA",
    priceUsd: "10 $",
    oldPrice: "39 000 FCFA",
    badge: "Recommandé",
    icon: Database,
    iconColor: "text-blue-700",
    iconBg: "bg-blue-50 border-blue-200",
    detailUrl: "/formations/sql-data-analyst",
    checkoutUrl: "/checkout?course=sql-data-analyst",
    highlights: ["PostgreSQL & CTE", "Vues analytiques", "Base e-commerce réelle"],
  },

  // 2. Analytics & Data (8 000 FCFA)
  {
    id: "python",
    slug: "python-data-analyst",
    title: "Python Data Analyst",
    category: "Analytics & Data",
    tagline: "Manipulation de données avec Pandas & NumPy, nettoyage et analyses exploratoires.",
    duration: "59h · 8 modules",
    modulesCount: 8,
    price: "8 000 FCFA",
    priceUsd: "16 $",
    oldPrice: "25 000 FCFA",
    badge: "Populaire",
    icon: Code2,
    iconColor: "text-amber-700",
    iconBg: "bg-amber-50 border-amber-200",
    detailUrl: "/formations/python-data-analyst",
    checkoutUrl: "/checkout?course=python-data-analyst",
    highlights: ["Pandas & NumPy in-browser", "Visualisations claires", "Projet portfolio d'entreprise"],
  },
  {
    id: "power-bi",
    slug: "power-bi-data-analyst",
    title: "Power BI Data Analyst",
    category: "Analytics & Data",
    tagline: "Modélisation en étoile, DAX avancé, KPIs exécutifs et rapports interactifs.",
    duration: "32h · 12 modules",
    modulesCount: 12,
    price: "8 000 FCFA",
    priceUsd: "16 $",
    oldPrice: "35 000 FCFA",
    badge: "Top Recrutement",
    icon: BarChart3,
    iconColor: "text-amber-700",
    iconBg: "bg-amber-50 border-amber-200",
    detailUrl: "/formations/power-bi-data-analyst",
    checkoutUrl: "/checkout?course=power-bi-data-analyst",
    highlights: ["Modèle en étoile & DAX", "Tableau de bord financier", "Sécurité RLS intégrée"],
  },
  {
    id: "stats",
    slug: "statistics-data-science-python",
    title: "Statistiques & Data Science",
    category: "Analytics & Data",
    tagline: "Inférence statistique, segmentation RFM, tests d'hypothèses et séries temporelles.",
    duration: "62h · 12 modules",
    modulesCount: 12,
    price: "8 000 FCFA",
    priceUsd: "16 $",
    oldPrice: "35 000 FCFA",
    icon: LineChart,
    iconColor: "text-indigo-700",
    iconBg: "bg-indigo-50 border-indigo-200",
    detailUrl: "/formations/statistics-data-science-python",
    checkoutUrl: "/checkout?course=statistics-data-science-python",
    highlights: ["2 500 clients RFM réels", "730 jours prévision ventes", "Scipy & Statsmodels"],
  },

  // 3. IA & Ingénierie (12 000 FCFA)
  {
    id: "ml",
    slug: "machine-learning-python",
    title: "Machine Learning avec Python",
    category: "IA & Ingénierie",
    tagline: "Algorithmes prédictifs avec scikit-learn, optimisation, SHAP et cas réel de churn.",
    duration: "60h · 12 modules",
    modulesCount: 12,
    price: "12 000 FCFA",
    priceUsd: "24 $",
    oldPrice: "45 000 FCFA",
    badge: "Scikit-Learn",
    icon: Layers3,
    iconColor: "text-purple-700",
    iconBg: "bg-purple-50 border-purple-200",
    detailUrl: "/formations/machine-learning-python",
    checkoutUrl: "/checkout?course=machine-learning-python",
    highlights: ["Scikit-learn & SHAP", "Modèle prédiction churn", "24 notebooks téléchargeables"],
  },
  {
    id: "data-eng",
    slug: "data-engineering-python-sql",
    title: "Data Engineering (Python & SQL)",
    category: "IA & Ingénierie",
    tagline: "Pipelines de données robustes, PostgreSQL, dbt Core, Airflow, Docker et qualité.",
    duration: "64h · 12 modules",
    modulesCount: 12,
    price: "12 000 FCFA",
    priceUsd: "24 $",
    oldPrice: "45 000 FCFA",
    badge: "Big Data & Pipelines",
    icon: Cpu,
    iconColor: "text-teal-700",
    iconBg: "bg-teal-50 border-teal-200",
    detailUrl: "/formations/data-engineering-python-sql",
    checkoutUrl: "/checkout?course=data-engineering-python-sql",
    highlights: ["PostgreSQL & dbt", "Orchestration Airflow", "Docker Compose complet"],
  },
  {
    id: "llm-rag",
    slug: "llm-rag",
    title: "LLM RAG Developer",
    category: "IA & Ingénierie",
    tagline: "Assistants de recherche sur documents privés avec Qdrant, embeddings, Streamlit et RAGAS.",
    duration: "30h · 12 modules",
    modulesCount: 12,
    price: "12 000 FCFA",
    priceUsd: "24 $",
    oldPrice: "45 000 FCFA",
    badge: "RAG & Agents",
    icon: Network,
    iconColor: "text-emerald-700",
    iconBg: "bg-emerald-50 border-emerald-200",
    detailUrl: "/formations/llm-rag",
    checkoutUrl: "/checkout?course=llm-rag",
    highlights: ["Qdrant Vector DB", "Corpus entreprise réaliste", "App Streamlit déployable"],
  },
];

interface CareerPack {
  slug: string;
  title: string;
  eyebrow: string;
  badge: string;
  description: string;
  durationSummary: string;
  clarityNote?: string;
  courses: string[];
  price: string;
  priceUsd: string;
  oldPrice: string;
  oldPriceUsd: string;
  saving: string;
  featured: boolean;
  checkoutUrl: string;
  whatsappUrl: string;
}

const PACKS: CareerPack[] = [
  {
    slug: "full-stack-data-analyst",
    title: "Pack Full-Stack Data Analyst",
    eyebrow: "Essentiel Entreprise",
    badge: "3 Formations Clés",
    description: "La chaîne d'analyse complète : tableur avancé Excel, requêtes SQL PostgreSQL et reporting exécutif Power BI.",
    durationSummary: "~86h de pratique · 36 modules · 3 projets finaux",
    courses: [
      "Excel Data Analyst (Power Query & TCD)",
      "SQL Data Analyst (PostgreSQL & CTE)",
      "Power BI Data Analyst (DAX & Star Schema)",
    ],
    price: "15 000 FCFA",
    priceUsd: "30 $",
    oldPrice: "25 000 FCFA",
    oldPriceUsd: "50 $",
    saving: "Économie de 10 000 FCFA / 20 $ (-40%)",
    featured: false,
    checkoutUrl: "/checkout?pack=full-stack-data-analyst",
    whatsappUrl: "https://wa.me/22892092572?text=Bonjour%20KORYXA,%20je%20souhaite%20commander%20le%20Pack%20Full-Stack%20Data%20Analyst%20(15%20000%20FCFA%20%2F%2030%20USD).",
  },
  {
    slug: "data-scientist-ai-engineer",
    title: "Pack Data Scientist & IA",
    eyebrow: "Le Plus Populaire",
    badge: "4 Formations Spécialisées",
    description: "Le cursus complet pour concevoir des modèles prédictifs, maîtriser les statistiques et déployer des agents IA documentaires.",
    durationSummary: "~211h de pratique · 44 modules · 4 projets finaux",
    courses: [
      "Python Data Analyst (Pandas & EDA)",
      "Statistiques & Data Science (RFM & Prévision)",
      "Machine Learning avec Python (Scikit-Learn)",
      "LLM RAG Developer (Qdrant & Embeddings)",
    ],
    price: "25 000 FCFA",
    priceUsd: "50 $",
    oldPrice: "40 000 FCFA",
    oldPriceUsd: "80 $",
    saving: "Économie de 15 000 FCFA / 30 $ (-38%)",
    featured: true,
    checkoutUrl: "/checkout?pack=data-scientist-ai-engineer",
    whatsappUrl: "https://wa.me/22892092572?text=Bonjour%20KORYXA,%20je%20souhaite%20commander%20le%20Pack%20Data%20Scientist%20%26%20AI%20Engineer%20(25%20000%20FCFA%20%2F%2050%20USD).",
  },
  {
    slug: "data-ultimate-all-access",
    title: "Pack Ultime All-Access",
    eyebrow: "Tout le Catalogue",
    badge: "Les 8 Formations Incluses",
    description: "Accès total et illimité aux 8 parcours de formation, tous les classeurs réels, projets portfolios et certifications officielles.",
    durationSummary: "~360h de pratique · 92 modules · 8 projets finaux",
    clarityNote: "Inclut déjà les 2 autres packs + Data Engineering — inutile d'acheter les autres packs.",
    courses: [
      "Les 8 parcours complets (Excel, SQL, Python, Power BI, Stats, ML, RAG, Data Eng)",
      "Tous les projets portfolios avec corrigés détaillés",
      "Certifications officielles vérifiables par QR code",
    ],
    price: "35 000 FCFA",
    priceUsd: "70 $",
    oldPrice: "70 000 FCFA",
    oldPriceUsd: "140 $",
    saving: "Économie massive de 35 000 FCFA / 70 $ (-50%)",
    featured: false,
    checkoutUrl: "/checkout?pack=data-ultimate-all-access",
    whatsappUrl: "https://wa.me/22892092572?text=Bonjour%20KORYXA,%20je%20souhaite%20commander%20le%20Pack%20Data%20Ultimate%20All-Access%20(35%20000%20FCFA%20%2F%2070%20USD).",
  },
];

const COURSE_GRADIENTS: Record<string, string> = {
  excel: "from-emerald-700 to-[#00a86b]",
  sql: "from-[#0B2545] to-blue-700",
  python: "from-teal-800 to-emerald-600",
  "power-bi": "from-amber-600 to-orange-500",
  "data-science": "from-indigo-800 to-violet-600",
  "machine-learning": "from-sky-800 to-indigo-700",
  "llm-rag": "from-[#0B2545] to-emerald-700",
  "ai-automation": "from-slate-800 to-teal-700",
};

type StorefrontTab = "courses" | "packs" | "books" | "challenges";

export default function MinimalStorefront() {
  const [activeTab, setActiveTab] = useState<StorefrontTab>("courses");
  const [selectedCategory, setSelectedCategory] = useState<"Toutes" | CourseItem["category"]>("Toutes");
  const [activeCourseSlugs, setActiveCourseSlugs] = useState<string[]>([]);
  const [books, setBooks] = useState<BookCatalogItem[]>(BOOKS_FALLBACK_CATALOG);
  const [ownedBookSlugs, setOwnedBookSlugs] = useState<string[]>([]);

  useEffect(() => {
    // Ouvrir directement l'onglet demandé via ?tab=packs|livres|challenges
    if (typeof window !== "undefined") {
      const tabParam = new URLSearchParams(window.location.search).get("tab")?.toLowerCase();
      if (tabParam === "packs") setActiveTab("packs");
      else if (tabParam === "livres" || tabParam === "books") setActiveTab("books");
      else if (tabParam === "challenges" || tabParam === "projets") setActiveTab("challenges");
    }

    commerceAPI
      .listMyActiveCourseSlugs()
      .then((res) => {
        const slugs = res.data?.active_course_slugs;
        if (Array.isArray(slugs)) setActiveCourseSlugs(slugs);
      })
      .catch(() => undefined);

    booksAPI
      .listBooks()
      .then(({ data }) => {
        if (Array.isArray(data?.books) && data.books.length > 0) {
          setBooks(data.books);
        }
      })
      .catch(() => undefined);

    booksAPI
      .getMyLibrary()
      .then(({ data }) => {
        if (Array.isArray(data?.books)) {
          setOwnedBookSlugs(data.books.map((b) => b.slug));
        }
      })
      .catch(() => undefined);
  }, []);

  const switchTab = (next: StorefrontTab) => {
    setActiveTab(next);
    if (next === "packs") {
      trackViewContent({
        contentName: "Packs Carrière KORYXA (-50%)",
        contentId: "packs-carriere-koryxa",
        contentCategory: "Pack KORYXA",
        value: 15000,
        currency: "XOF",
      });
    } else if (next === "books") {
      trackViewContent({
        contentName: "Librairie KORYXA — Livres numériques",
        contentId: "librairie-koryxa",
        contentCategory: "Librairie KORYXA",
        value: books[0]?.pricing.current_price ?? 2000,
        currency: "XOF",
      });
    } else if (next === "challenges") {
      trackViewContent({
        contentName: "Challenges & Projets pratiques KORYXA",
        contentId: "challenges-projets-koryxa",
        contentCategory: "Challenge KORYXA",
        value: 5000,
        currency: "XOF",
      });
    }
  };

  const tabHeading: Record<StorefrontTab, string> = {
    courses: "Formations Data & IA",
    packs: "Packs Carrière -50%",
    books: "Livres KORYXA",
    challenges: "Challenges & Projets",
  };

  const filteredCourses =
    selectedCategory === "Toutes"
      ? COURSES
      : COURSES.filter((course) => course.category === selectedCategory);

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2545] flex flex-col justify-between antialiased selection:bg-[#00a86b]/20 selection:text-[#0B2545]">
      {/* 1. Header App Native */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 backdrop-blur-md shadow-[0_1px_10px_rgba(11,37,69,0.04)] px-3.5 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group" aria-label="KORYXA Formation">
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

          {/* Profil utilisateur / Connexion + Mes formations + Coach Notifs + Installer l'app */}
          <div className="flex items-center gap-2">
            {activeCourseSlugs.length > 0 && (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#00a86b] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#008b58] transition"
              >
                <GraduationCap size={14} />
                <span className="hidden sm:inline">Mes formations</span>
                <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-extrabold leading-none">
                  {activeCourseSlugs.length}
                </span>
              </Link>
            )}
            <NotificationCoachButton compact />
            <InstallAppButton compact />
            <KoryxaUserNav variant="desktop" />
          </div>
        </div>
      </header>

      {/* 2. Main Storefront Container */}
      <main className="flex-1 px-3.5 py-4 sm:px-6 sm:py-6 lg:py-8 max-w-7xl mx-auto w-full pb-24 md:pb-10 space-y-5">
        {/* Compact Top Title + 4 Offer Tabs (Formations / Packs / Livres / Challenges) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <h1 className="text-xl sm:text-3xl font-black text-[#0B2545] tracking-tight leading-tight">
            {tabHeading[activeTab]}
          </h1>
          <div className="flex items-center gap-1 overflow-x-auto rounded-full bg-white p-1 shadow-[0_2px_10px_rgba(11,37,69,0.06)] border border-slate-200/70 max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => switchTab("courses")}
              className={`shrink-0 rounded-full px-3 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === "courses" ? "bg-[#0B2545] text-white" : "text-slate-600 hover:text-[#0B2545]"
              }`}
            >
              Formations ({COURSES.length})
            </button>
            <button
              type="button"
              onClick={() => switchTab("packs")}
              className={`shrink-0 rounded-full px-3 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === "packs" ? "bg-[#00a86b] text-white" : "text-slate-600 hover:text-[#008b58]"
              }`}
            >
              Packs -50% ({PACKS.length})
            </button>
            <button
              type="button"
              onClick={() => switchTab("books")}
              className={`shrink-0 rounded-full px-3 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === "books" ? "bg-[#0B2545] text-white" : "text-slate-600 hover:text-[#0B2545]"
              }`}
            >
              Livres ({books.length})
            </button>
            <button
              type="button"
              onClick={() => switchTab("challenges")}
              className={`shrink-0 rounded-full px-3 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === "challenges" ? "bg-amber-600 text-white" : "text-slate-600 hover:text-amber-700"
              }`}
            >
              Challenges &amp; Projets
            </button>
          </div>
        </div>

        {/* 3. View A: Carte Flagship Gratuite + Raccourcis + Grille Formations */}
        {activeTab === "courses" && (
          <div className="space-y-5">
            {/* Carte Flagship Formation Offerte */}
            <div className="relative pt-2">
              <SantaHatBadge className="-top-4 -left-3 sm:-top-5 sm:-left-4 w-12 h-12 sm:w-14 sm:h-14" />
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B2545] via-[#103866] to-[#008b58] p-5 sm:p-6 text-white shadow-[0_12px_30px_rgba(11,37,69,0.18)]">
                <FestiveSnowCap />
                <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#00a86b]/30 blur-2xl" />
              <div className="relative flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-emerald-200">
                    <GraduationCap size={13} /> Offert · 10 modules interactifs
                  </span>

                  <h2 className="mt-2 text-lg sm:text-2xl font-extrabold tracking-tight leading-snug">
                    Starter Pack Data &amp; Python
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-200 leading-relaxed max-w-2xl">
                    Les bases de Python et des DataFrames expliquées simplement, directement dans ton navigateur.
                  </p>
                </div>

                <div className="flex items-center justify-between lg:flex-col lg:items-end gap-3 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-white/15 lg:pl-6">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl sm:text-2xl font-black text-white whitespace-nowrap">
                      0 FCFA
                    </span>
                    <span className="text-xs font-bold text-emerald-200 whitespace-nowrap">
                      (0 $)
                    </span>
                    <span className="text-[11px] text-slate-300/70 line-through whitespace-nowrap">
                      15 000 F
                    </span>
                  </div>

                  <Link
                    href="/formation-gratuite"
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-white px-4 sm:px-5 py-2 text-xs sm:text-sm font-extrabold text-[#0B2545] shadow-md hover:bg-emerald-50 transition-all active:scale-95 whitespace-nowrap"
                  >
                    <span>Commencer</span>
                    <ArrowRight size={14} className="text-[#00a86b]" />
                  </Link>
                </div>
              </div>
            </div>
            </div>

            {/* 5 Tuiles Raccourcis (Packs / Livres / Mémentos / Challenges / Histoires) */}
            <div className="flex gap-2 overflow-x-auto pb-1 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-5 sm:gap-3.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => switchTab("packs")}
                className="min-w-[92px] sm:min-w-0 shrink-0 flex flex-col items-center gap-1.5 rounded-2xl bg-white p-3 shadow-[0_2px_12px_rgba(11,37,69,0.05)] hover:shadow-md transition"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-[#008b58]">
                  <Package size={18} />
                </span>
                <span className="text-xs font-bold text-[#0B2545] whitespace-nowrap">Packs -50%</span>
                <span className="text-[10px] text-slate-400">3 parcours</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab("books")}
                className="min-w-[92px] sm:min-w-0 shrink-0 flex flex-col items-center gap-1.5 rounded-2xl bg-white p-3 shadow-[0_2px_12px_rgba(11,37,69,0.05)] hover:shadow-md transition"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                  <BookOpen size={18} />
                </span>
                <span className="text-xs font-bold text-[#0B2545] whitespace-nowrap">Livres</span>
                <span className="text-[10px] text-slate-400">
                  {books.length} {books.length > 1 ? "ouvrages" : "ouvrage"}
                </span>
              </button>

              <Link
                href="/mementos"
                className="min-w-[92px] sm:min-w-0 shrink-0 flex flex-col items-center gap-1.5 rounded-2xl bg-white p-3 shadow-[0_2px_12px_rgba(11,37,69,0.05)] hover:shadow-md transition"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-100 text-teal-700">
                  <Code2 size={18} />
                </span>
                <span className="text-xs font-bold text-[#0B2545] whitespace-nowrap">Mémentos</span>
                <span className="text-[10px] text-slate-400">4 guides</span>
              </Link>

              <button
                type="button"
                onClick={() => switchTab("challenges")}
                className="min-w-[92px] sm:min-w-0 shrink-0 flex flex-col items-center gap-1.5 rounded-2xl bg-white p-3 shadow-[0_2px_12px_rgba(11,37,69,0.05)] hover:shadow-md transition"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                  <Flame size={18} />
                </span>
                <span className="text-xs font-bold text-[#0B2545] whitespace-nowrap">Challenges</span>
                <span className="text-[10px] text-slate-400">Projets IA</span>
              </button>

              <Link
                href="/histoires"
                className="min-w-[92px] sm:min-w-0 shrink-0 flex flex-col items-center gap-1.5 rounded-2xl bg-white p-3 shadow-[0_2px_12px_rgba(11,37,69,0.05)] hover:shadow-md transition"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-100 text-sky-700">
                  <Layers3 size={18} />
                </span>
                <span className="text-xs font-bold text-[#0B2545] whitespace-nowrap">Histoires</span>
                <span className="text-[10px] text-slate-400">Lecture libre</span>
              </Link>
            </div>

            {/* Filtres rapides par catégorie (une seule barre propre) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {(["Toutes", "Fondamentaux", "Analytics & Data", "IA & Ingénierie"] as const).map((cat) => {
                const count = cat === "Toutes" ? COURSES.length : COURSES.filter((c) => c.category === cat).length;
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                      active
                        ? "bg-[#0B2545] text-white shadow-xs"
                        : "bg-white border border-slate-200/80 text-slate-600 hover:border-[#0B2545] hover:text-[#0B2545]"
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>

            {/* Grille des formations — Cartes compactes à bandeaux colorés */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {filteredCourses.map((c) => {
                const Icon = c.icon;
                const headerGrad = COURSE_GRADIENTS[c.id] || "from-[#0B2545] to-[#00a86b]";
                const isEnrolled = activeCourseSlugs.includes(c.slug);
                const courseDashboardUrl = `/dashboard?course=${encodeURIComponent(c.slug)}`;
                return (
                  <div
                    key={c.id}
                    className={`group flex flex-col justify-between overflow-hidden rounded-2xl bg-white shadow-[0_2px_14px_rgba(11,37,69,0.06)] hover:shadow-[0_10px_28px_rgba(11,37,69,0.12)] hover:-translate-y-0.5 transition-all duration-200 ${
                      isEnrolled ? "ring-2 ring-[#00a86b]/50" : ""
                    }`}
                  >
                    <div>
                      {/* Bandeau couleur + Icône + Durée */}
                      <div className={`bg-gradient-to-r ${headerGrad} px-4 py-3 flex items-center justify-between text-white`}>
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 backdrop-blur-xs">
                            <Icon size={17} />
                          </span>
                          <span className="text-[11px] font-bold tracking-wide text-white/95">
                            {c.category}
                          </span>
                        </div>
                        <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-semibold">
                          {isEnrolled ? "✓ Débloquée" : c.duration}
                        </span>
                      </div>

                      {/* Titre & résumé */}
                      <div className="p-4 pb-3">
                        <Link href={isEnrolled ? courseDashboardUrl : c.detailUrl} className="block">
                          <h2 className="text-[15px] sm:text-base font-extrabold text-[#0B2545] leading-snug group-hover:text-[#008b58] transition-colors">
                            {c.title}
                          </h2>
                        </Link>
                        <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {c.tagline}
                        </p>

                        {/* Points clés sur PC uniquement pour garder le mobile compact */}
                        <ul className="hidden sm:block mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
                          {c.highlights.map((h, i) => (
                            <li key={i} className="flex items-center gap-1.5">
                              <Check size={12} className="text-[#00a86b] shrink-0" />
                              <span className="truncate">{h}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Pied de carte propre sans chevauchement : Accès actif OU Prix + actions */}
                    <div className="px-4 pb-4 pt-3 border-t border-slate-100">
                      {isEnrolled ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-extrabold text-[#008b58]">
                            <CheckCircle2 size={13} /> Accès actif
                          </span>
                          <Link
                            href={courseDashboardUrl}
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#0B2545] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#00a86b] transition shrink-0"
                          >
                            Accéder au cours <ArrowRight size={13} />
                          </Link>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="flex items-baseline gap-1.5 min-w-0">
                              <span className="text-base sm:text-[17px] font-black text-[#0B2545] whitespace-nowrap">
                                {c.price}
                              </span>
                              <span className="text-[11px] text-slate-400 line-through whitespace-nowrap">
                                {c.oldPrice.replace(" FCFA", " F")}
                              </span>
                            </div>
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-extrabold text-[#008b58] whitespace-nowrap shrink-0">
                              ≈ {c.priceUsd}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <Link
                              href={c.detailUrl}
                              className="inline-flex h-9 items-center justify-center rounded-full border border-slate-200 px-3.5 text-xs font-bold text-slate-700 hover:border-[#0B2545] hover:text-[#0B2545] transition shrink-0"
                            >
                              Détails
                            </Link>
                            <Link
                              href={c.checkoutUrl}
                              className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-full bg-[#00a86b] px-3.5 text-xs font-extrabold text-white shadow-xs hover:bg-[#008b58] transition whitespace-nowrap"
                            >
                              S&apos;inscrire <ArrowRight size={13} />
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. View B: 3 Career Packs Cards */}
        {activeTab === "packs" && (
          <div className="space-y-4 sm:space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              {PACKS.map((pack) => (
                <div
                  key={pack.slug}
                  className={`relative flex flex-col justify-between rounded-3xl border p-5 sm:p-6 transition-all ${
                    pack.featured
                      ? "border-2 border-[#00a86b] bg-white shadow-xl ring-4 ring-[#00a86b]/10"
                      : "border-slate-200/80 bg-white shadow-xs hover:border-[#00a86b]/60"
                  }`}
                >
                  {pack.featured && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#00a86b] px-3.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white shadow-sm">
                      Recommandé Métier
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#008b58]">
                        {pack.eyebrow}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                        {pack.badge}
                      </span>
                    </div>

                    <h2 className="mt-3 text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                      {pack.title}
                    </h2>
                    <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                      {pack.description}
                    </p>
                    <p className="mt-2 inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                      {pack.durationSummary}
                    </p>
                    {pack.clarityNote && (
                      <p className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-[11px] font-semibold text-[#008b58] leading-snug">
                        ✓ {pack.clarityNote}
                      </p>
                    )}

                    <div className="my-4 border-t border-slate-100 pt-3.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                        Formations incluses dans ce pack :
                      </p>
                      <ul className="space-y-1.5 text-xs text-slate-700">
                        {pack.courses.map((course, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2 size={14} className="text-[#00a86b] shrink-0 mt-0.5" />
                            <span>{course}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <div className="flex items-baseline justify-between gap-2 mb-3">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
                            {pack.price}
                          </span>
                          <span className="text-xs text-slate-400 line-through font-bold">
                            {pack.oldPrice}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs font-extrabold text-[#008b58]">
                          ≈ {pack.priceUsd} USD{" "}
                          <span className="font-semibold text-slate-400 line-through">
                            ({pack.oldPriceUsd})
                          </span>
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-100 text-[#008b58] text-[10px] font-bold px-2 py-0.5 text-right">
                        {pack.saving}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2">
                      <Link
                        href={pack.checkoutUrl}
                        className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                          pack.featured
                            ? "bg-[#00a86b] text-white shadow-md hover:bg-[#008b58]"
                            : "bg-slate-900 text-white hover:bg-[#00a86b]"
                        }`}
                      >
                        Commander ce Pack ({pack.price} • {pack.priceUsd}) <ArrowRight size={15} />
                      </Link>
                      <a
                        href={pack.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-center text-[11px] font-medium text-slate-500 hover:text-[#008b58] transition-colors"
                      >
                        Commander via WhatsApp →
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Bandeau Essai Gratuit dans l'onglet Packs */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#00a86b] text-white">
                  <GraduationCap size={18} />
                </span>
                <div>
                  <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                    Envie de tester la qualité de nos formations avant de choisir un pack ?
                  </p>
                  <p className="text-[11px] sm:text-xs text-slate-600">
                    Essayez gratuitement nos 10 modules interactifs Python dans le navigateur (0 FCFA / 0 $, sans CB).
                  </p>
                </div>
              </div>
              <Link
                href="/formation-gratuite"
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#00a86b] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#008b58] transition"
              >
                Tester gratuitement <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        )}

        {/* 4. View C: Onglet Livres (même langage visuel exact que les 8 cartes de formations) */}
        {activeTab === "books" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {books.map((book) => {
              const isOwned = ownedBookSlugs.includes(book.slug);
              const pricing = book.pricing;
              const isMultiPack = Boolean(book.downloads && book.downloads.length > 1);
              const headerGradient = isMultiPack
                ? "from-[#0B2545] to-teal-700"
                : "from-[#0B2545] to-blue-700";
              const highlights = isMultiPack
                ? [
                    "4 livres complets + guide « Commencez ici »",
                    "30 fiches business, 13 scripts, 19 outils",
                    "5 PDF en 1 clic + archive complète .ZIP",
                  ]
                : [
                    "20 chapitres illustrés & exercices corrigés",
                    "PDF téléchargeable (80 pages A4)",
                    "Édition interactive avec 4 simulateurs",
                  ];

              return (
                <article
                  key={book.slug}
                  className={`group overflow-hidden rounded-2xl bg-white shadow-[0_2px_14px_rgba(11,37,69,0.06)] hover:shadow-[0_10px_28px_rgba(11,37,69,0.12)] transition-all duration-200 flex flex-col justify-between ${
                    isOwned ? "ring-2 ring-[#00a86b]/45" : ""
                  }`}
                >
                  <div>
                    {/* Bandeau supérieur coloré — identique aux 8 cartes formations */}
                    <div className={`bg-gradient-to-r ${headerGradient} px-4 py-2.5 flex items-center justify-between gap-2 text-white`}>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold truncate">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/20">
                          <BookOpen size={13} />
                        </span>
                        <span className="truncate">{book.category || "Éditions KORYXA"}</span>
                      </span>
                      {isOwned ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/25 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                          ✓ Débloqué
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap">
                          {formatBookStatsLabel(book)}
                        </span>
                      )}
                    </div>

                    {/* Couverture propre — aucun badge posé par-dessus l'image */}
                    <Link
                      href={`/livres/${encodeURIComponent(book.slug)}`}
                      className="flex items-center justify-center bg-[#F8FAFC] border-b border-slate-100 px-5 py-4"
                    >
                      <img
                        src={book.cover_url}
                        alt={`Couverture — ${book.title}`}
                        className="h-44 sm:h-48 w-auto rounded-lg shadow-[0_8px_22px_rgba(11,37,69,0.14)] object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                    </Link>

                    {/* Titre, résumé & points clés — typographie exacte des 8 cartes */}
                    <div className="p-4 pb-3">
                      <Link href={`/livres/${encodeURIComponent(book.slug)}`} className="block">
                        <h2 className="text-[15px] sm:text-base font-extrabold text-[#0B2545] leading-snug group-hover:text-[#008b58] transition-colors">
                          {book.title}
                        </h2>
                      </Link>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {book.short_description}
                      </p>

                      <ul className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
                        {highlights.map((h, i) => (
                          <li key={i} className="flex items-center gap-1.5">
                            <Check size={12} className="text-[#00a86b] shrink-0" />
                            <span className="truncate">{h}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Pied de carte — identique aux 8 cartes formations */}
                  <div className="px-4 pb-4 pt-3 border-t border-slate-100">
                    {isOwned ? (
                      <div className="flex items-center gap-2">
                        {book.has_interactive !== false ? (
                          <Link
                            href={`/livres/${encodeURIComponent(book.slug)}/lire`}
                            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0B2545] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#00a86b] transition"
                          >
                            <BookOpen size={13} /> Lire en ligne
                          </Link>
                        ) : (
                          <Link
                            href={`/livres/${encodeURIComponent(book.slug)}`}
                            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0B2545] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#00a86b] transition"
                          >
                            <Download size={13} /> Accéder aux 5 PDF
                          </Link>
                        )}
                        <a
                          href={`/api/books/${encodeURIComponent(book.slug)}/pdf`}
                          className="inline-flex h-9 items-center justify-center gap-1 rounded-full border border-slate-200 px-3.5 text-xs font-bold text-slate-700 hover:border-[#0B2545] hover:text-[#0B2545] transition shrink-0"
                        >
                          <Download size={13} /> {isMultiPack ? "ZIP" : "PDF"}
                        </a>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex items-baseline gap-1.5 min-w-0">
                            <span className="text-base sm:text-[17px] font-black text-[#0B2545] whitespace-nowrap">
                              {pricing.current_price.toLocaleString("fr-FR")} FCFA
                            </span>
                            {pricing.is_launch_active && pricing.regular_price > pricing.current_price && (
                              <span className="text-[11px] text-slate-400 line-through whitespace-nowrap">
                                {pricing.regular_price.toLocaleString("fr-FR")} F
                              </span>
                            )}
                          </div>
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-extrabold text-[#008b58] whitespace-nowrap shrink-0">
                            ≈ {formatUsd(pricing.current_price)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Link
                            href={`/livres/${encodeURIComponent(book.slug)}`}
                            className="inline-flex h-9 items-center justify-center rounded-full border border-slate-200 px-3.5 text-xs font-bold text-slate-700 hover:border-[#0B2545] hover:text-[#0B2545] transition shrink-0"
                          >
                            Détails
                          </Link>
                          <Link
                            href={`/checkout?book=${encodeURIComponent(book.slug)}`}
                            className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-full bg-[#00a86b] px-3.5 text-xs font-extrabold text-white shadow-xs hover:bg-[#008b58] transition whitespace-nowrap"
                          >
                            Acheter <ArrowRight size={13} />
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* 4. View D: Challenges & Projets pratiques (même design exact que les 8 cartes) */}
        {activeTab === "challenges" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <article className="group overflow-hidden rounded-2xl bg-white shadow-[0_2px_14px_rgba(11,37,69,0.06)] hover:shadow-[0_10px_28px_rgba(11,37,69,0.12)] transition-all duration-200 flex flex-col justify-between">
              <div>
                <div className="bg-gradient-to-r from-amber-600 to-orange-500 px-4 py-2.5 flex items-center justify-between gap-2 text-white">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/20">
                      <Flame size={13} />
                    </span>
                    Challenge IA · 7 projets
                  </span>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-semibold">
                    0 code · Auto-rythmé
                  </span>
                </div>
                <div className="p-4 pb-3">
                  <h2 className="text-[15px] sm:text-base font-extrabold text-[#0B2545] leading-snug">
                    Challenge IA, Données &amp; Rentabilité
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    Exploitez ChatGPT, Gemini &amp; Claude avec Excel/Sheets sur 7 vrais fichiers business. Corrigés complets et attestation officielle inclus.
                  </p>
                  <ul className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
                    <li className="flex items-center gap-1.5">
                      <Check size={12} className="text-[#00a86b] shrink-0" />
                      <span>7 jeux de données réels CSV + prompts prêts</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <Check size={12} className="text-[#00a86b] shrink-0" />
                      <span>Corrigés métier détaillés &amp; attestation KORYXA</span>
                    </li>
                  </ul>
                </div>
              </div>
              <div className="px-4 pb-4 pt-3 border-t border-slate-100 space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-base sm:text-[17px] font-black text-[#0B2545]">5 000 FCFA</span>
                    <span className="text-[11px] text-slate-400 line-through">15 000 F</span>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-extrabold text-[#008b58]">
                    ≈ 10 $
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/challenges"
                    className="inline-flex h-9 items-center justify-center rounded-full border border-slate-200 px-3.5 text-xs font-bold text-slate-700 hover:border-[#0B2545] hover:text-[#0B2545] transition shrink-0"
                  >
                    Détails
                  </Link>
                  <Link
                    href="/checkout?challenge=challenge-ia-donnees-rentabilite"
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-full bg-[#00a86b] px-3.5 text-xs font-extrabold text-white shadow-xs hover:bg-[#008b58] transition whitespace-nowrap"
                  >
                    S&apos;inscrire <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            </article>

            <article className="group overflow-hidden rounded-2xl bg-white shadow-[0_2px_14px_rgba(11,37,69,0.06)] hover:shadow-[0_10px_28px_rgba(11,37,69,0.12)] transition-all duration-200 flex flex-col justify-between">
              <div>
                <div className="bg-gradient-to-r from-[#0B2545] to-emerald-700 px-4 py-2.5 flex items-center justify-between gap-2 text-white">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/20">
                      <Code2 size={13} />
                    </span>
                    Projet Pratique IA
                  </span>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-semibold">
                    Livre 68p + Code
                  </span>
                </div>
                <div className="p-4 pb-3">
                  <h2 className="text-[15px] sm:text-base font-extrabold text-[#0B2545] leading-snug">
                    Pack « Mon premier assistant IA » (Chatbot RAG)
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    Guide pratique en 12 chapitres, code source complet FastAPI &amp; Next.js et kit contractuel client prêt à vendre en freelance.
                  </p>
                  <ul className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
                    <li className="flex items-center gap-1.5">
                      <Check size={12} className="text-[#00a86b] shrink-0" />
                      <span>Code source complet FastAPI + Next.js</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <Check size={12} className="text-[#00a86b] shrink-0" />
                      <span>Guide 68 pages + kit contractuel freelance</span>
                    </li>
                  </ul>
                </div>
              </div>
              <div className="px-4 pb-4 pt-3 border-t border-slate-100 space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-base sm:text-[17px] font-black text-[#0B2545]">11 000 FCFA</span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-extrabold text-[#008b58]">
                    ≈ 22 $
                  </span>
                </div>
                <a
                  href="https://mon-assistant.koryxa.fr"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-full bg-[#0B2545] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#00a86b] transition"
                >
                  Découvrir <ArrowRight size={13} />
                </a>
              </div>
            </article>
          </div>
        )}

        {/* 4.5. Ressources gratuites : Hub Mémentos & Feuilles de route 2027 (toujours accessible proprement en bas) */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_2px_14px_rgba(11,37,69,0.05)] space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0B2545] text-emerald-300">
                <Code2 size={20} />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#008b58]">
                    Ressources gratuites · 100 % en ligne
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    4 feuilles de route interactives
                  </span>
                </div>
                <h3 className="mt-1 text-base font-extrabold text-[#0B2545]">
                  Mémentos &amp; Feuilles de route Data, Stats &amp; IA
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  Python (160 fonctions), Data Analyst 2027 (Excel, SQL, Power BI, KPIs métier), Statistiques et AI Engineering 2027.
                </p>
              </div>
            </div>
            <Link
              href="/mementos"
              className="shrink-0 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-[#0B2545] px-5 py-2 text-xs font-bold text-white hover:bg-[#00a86b] transition whitespace-nowrap"
            >
              Ouvrir le Hub <ArrowRight size={14} />
            </Link>
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
            {[
              { label: "Python (160 fonctions)", href: "/memento-python" },
              { label: "Data Analyst 2027", href: "/memento-data-analyst" },
              { label: "Statistiques", href: "/memento-statistiques" },
              { label: "AI Engineering 2027", href: "/memento-ai-engineering" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full border border-slate-200 bg-[#F4F7FA] px-3 py-1 text-[11px] font-bold text-[#0B2545] hover:border-[#00a86b] hover:bg-emerald-50 hover:text-[#008b58] transition"
              >
                {item.label} →
              </Link>
            ))}
          </div>
        </section>

        {/* 5. Direct Trust Bar */}
        <section className="rounded-2xl bg-white px-4 py-3 shadow-[0_2px_10px_rgba(11,37,69,0.04)] text-center">
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-[11px] font-semibold text-slate-600">
            <span className="flex items-center gap-1.5">
              <Smartphone size={13} className="text-[#00a86b]" />
              Wave, Orange Money, MTN, Moov &amp; CB
            </span>
            <span className="flex items-center gap-1.5">
              <LockKeyhole size={13} className="text-[#00a86b]" />
              Accès immédiat à vie
            </span>
            <span className="flex items-center gap-1.5">
              <Award size={13} className="text-[#00a86b]" />
              Certificat KORYXA vérifiable
            </span>
          </div>
        </section>
      </main>

      {/* 6. Footer Minimal */}
      <footer className="border-t border-slate-200/80 bg-white px-4 py-4 pb-24 md:pb-4 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-2">
          <p>© {new Date().getFullYear()} KORYXA — Pôle Formation. Tous droits réservés.</p>
          <div className="flex flex-wrap items-center justify-center gap-4 text-slate-600 font-medium">
            <button
              type="button"
              onClick={openCookiePreferences}
              className="text-slate-500 hover:text-[#0B2545] hover:underline transition"
            >
              Gérer les cookies
            </button>
            <a
              href="https://wa.me/22892092572"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#008b58] font-bold hover:underline"
            >
              Support WhatsApp (+228 92 09 25 72)
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
