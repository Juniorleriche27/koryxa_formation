"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BarChart3,
  BrainCircuit,
  Check,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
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
    icon: BrainCircuit,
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

export default function MinimalStorefront() {
  const [activeTab, setActiveTab] = useState<"courses" | "packs">("courses");
  const [selectedCategory, setSelectedCategory] = useState<"Toutes" | CourseItem["category"]>("Toutes");

  const filteredCourses =
    selectedCategory === "Toutes"
      ? COURSES
      : COURSES.filter((course) => course.category === selectedCategory);

  return (
    <div className="min-h-screen bg-[#faf9f5] text-slate-950 flex flex-col justify-between antialiased selection:bg-[#00a86b]/20 selection:text-slate-950">
      {/* 1. Header Ultra-Compact */}
      <header className="sticky top-0 z-40 border-b border-[#dfe5d8] bg-white/95 backdrop-blur-md px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group" aria-label="KORYXA Formation">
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
            <div className="flex flex-col leading-none">
              <span className="text-lg sm:text-xl font-black tracking-tight text-slate-900">
                KORY<span className="text-[#00a86b]">XA</span>
              </span>
              <span className="text-[10px] font-semibold text-slate-500">Pôle Formation</span>
            </div>
          </Link>

          {/* Profil utilisateur / Connexion + Coach Notifs + Installer l'app */}
          <div className="flex items-center gap-2">
            <NotificationCoachButton compact />
            <InstallAppButton compact />
            <KoryxaUserNav variant="desktop" />
          </div>
        </div>
      </header>

      {/* 2. Main Storefront Container (Above-the-fold optimization) */}
      <main className="flex-1 px-3 py-4 sm:px-6 sm:py-6 lg:py-8 max-w-7xl mx-auto w-full">
        {/* Punchy Hero Strip */}
        <div className="text-center max-w-3xl mx-auto mb-5 sm:mb-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-1 text-xs font-semibold text-[#008b58] mb-3 shadow-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00a86b]" />
            Tarifs Révisés • Paiement Mobile Money &amp; CB
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-black text-slate-900 tracking-tight leading-[1.12]">
            Formations Pratiques Data &amp; IA.
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
            Apprenez directement dans votre navigateur. Projets réels d&apos;entreprises, certifications vérifiables et accès instantané après paiement.
          </p>

          {/* Segmented Switcher : Formations vs Packs vs Challenges */}
          <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-1 rounded-xl bg-slate-200/70 p-1 shadow-inner">
            <button
              type="button"
              onClick={() => setActiveTab("courses")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition-all ${
                activeTab === "courses"
                  ? "bg-white text-slate-950 shadow-xs"
                  : "text-slate-600 hover:text-slate-950"
              }`}
            >
              <Layers3 size={15} className={activeTab === "courses" ? "text-[#00a86b]" : "text-slate-400"} />
              Toutes les Formations ({COURSES.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("packs")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition-all ${
                activeTab === "packs"
                  ? "bg-[#00a86b] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-950"
              }`}
            >
              <Package size={15} className={activeTab === "packs" ? "text-white" : "text-slate-500"} />
              Packs Carrière ({PACKS.length})
              <span className="rounded-full bg-amber-400 text-slate-950 text-[10px] font-black px-1.5 py-0.2">
                -50%
              </span>
            </button>
            <Link
              href="/challenges"
              className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-white hover:text-[#008b58] transition-all"
            >
              <Flame size={15} className="text-amber-600" />
              Challenges
              <span className="rounded-full bg-[#00a86b] text-white text-[10px] font-black px-1.5 py-0.2">
                7 projets
              </span>
            </Link>
            <Link
              href="/histoires"
              className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-white hover:text-[#008b58] transition-all"
            >
              Histoires
              <span className="rounded-full bg-slate-900 text-white text-[10px] font-black px-1.5 py-0.2">
                Nouveau
              </span>
            </Link>
          </div>
        </div>

        {/* 3. View A: 8 Course Cards Grid + Carte Horizontale Découverte */}
        {activeTab === "courses" && (
          <div className="space-y-4 sm:space-y-5">
            {/* Carte Horizontale Découverte 100% Offerte (Pleine largeur sur les 4 colonnes) */}
            <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border-2 border-emerald-500/40 bg-gradient-to-br from-emerald-50/90 via-white to-emerald-50/50 p-5 sm:p-6 md:p-7 shadow-xs hover:shadow-md transition-all">
              <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-5 sm:gap-6">
                {/* Côté gauche : Informations, Analogie & Points forts */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00a86b] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white shadow-xs">
                      <GraduationCap size={14} /> Formation Découverte • 100% Offerte
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-[#008b58]">
                      Accès Libre Sans CB
                    </span>
                  </div>

                  <h2 className="text-lg sm:text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight leading-snug">
                    Starter Pack Data & Python : Les Fondations Expliquées Simplement
                  </h2>
                  <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl">
                    Variables, Tuples, Chaînes de caractères et DataFrames expliqués comme à un enfant de 10 ans.
                    Exécutez votre premier code Python directement dans votre navigateur, sans rien installer.
                  </p>

                  <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-slate-700">
                    <span className="flex items-center gap-1.5">
                      <Check size={14} className="text-[#00a86b] shrink-0" /> Variables & Tuples sans jargon
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Check size={14} className="text-[#00a86b] shrink-0" /> Le DataFrame enfin limpide
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Check size={14} className="text-[#00a86b] shrink-0" /> Mini-laboratoire de code interactif
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Check size={14} className="text-[#00a86b] shrink-0" /> 10 modules pratiques interactifs
                    </span>
                  </div>
                </div>

                {/* Côté droit : Prix 0 FCFA + Bouton CTA */}
                <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between lg:justify-center gap-3 shrink-0 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-emerald-200/70 lg:pl-6">
                  <div className="text-left lg:text-right">
                    <div className="flex items-baseline gap-1.5 lg:justify-end">
                      <span className="text-2xl sm:text-3xl font-black text-[#008b58] tracking-tight">
                        0 FCFA
                      </span>
                      <span className="text-xs sm:text-sm font-extrabold text-[#00a86b]">
                        (0 $)
                      </span>
                      <span className="text-xs sm:text-sm text-slate-400 line-through font-bold">
                        15 000 F
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      Cadeau de bienvenue
                    </span>
                  </div>

                  <Link
                    href="/formation-gratuite"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#00a86b] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#008b58] hover:shadow-md transition-all active:scale-95"
                  >
                    <span>Commencer gratuitement</span>
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </div>

            {/* Filtres rapides par catégorie (Mobile & PC) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
              {(["Toutes", "Fondamentaux", "Analytics & Data", "IA & Ingénierie"] as const).map((cat) => {
                const count = cat === "Toutes" ? COURSES.length : COURSES.filter((c) => c.category === cat).length;
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                      active
                        ? "bg-slate-900 text-white shadow-xs"
                        : "border border-[#dfe5d8] bg-white text-slate-600 hover:border-[#00a86b] hover:text-[#008b58]"
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>

            {/* Grille des cartes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {filteredCourses.map((c) => {
              const Icon = c.icon;
              return (
                <div
                  key={c.id}
                  className="group relative flex flex-col justify-between rounded-2xl border border-[#dfe5d8] bg-white p-4 shadow-xs hover:shadow-md hover:border-[#00a86b] transition-all duration-200"
                >
                  <div>
                    {/* Top Bar : Icon + Category */}
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${c.iconBg} ${c.iconColor}`}>
                        <Icon size={20} />
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        {c.category}
                      </span>
                    </div>

                    {/* Title & Tagline */}
                    <Link href={c.detailUrl} className="block">
                      <h2 className="text-base font-bold text-slate-900 leading-snug group-hover:text-[#008b58] transition-colors">
                        {c.title}
                      </h2>
                    </Link>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {c.tagline}
                    </p>

                    {/* Highlights */}
                    <ul className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
                      {c.highlights.map((h, i) => (
                        <li key={i} className="flex items-center gap-1.5">
                          <Check size={12} className="text-[#00a86b] shrink-0" />
                          <span className="truncate">{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Bottom Pricing & Single Path Action */}
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <div className="flex items-baseline justify-between mb-2.5">
                      <div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-xl font-extrabold text-slate-950 tracking-tight">
                            {c.price}
                          </span>
                          <span className="text-[11px] text-slate-400 line-through font-semibold">
                            {c.oldPrice}
                          </span>
                        </div>
                        <span className="inline-block text-xs font-bold text-[#008b58]">
                          ≈ {c.priceUsd} USD
                        </span>
                      </div>
                      <span className="text-[10px] font-medium text-slate-500">
                        {c.duration}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2">
                      <Link
                        href={c.checkoutUrl}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[#00a86b] px-3 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#008b58] transition-all"
                      >
                        S&apos;inscrire ({c.price} • {c.priceUsd}) <ArrowRight size={15} />
                      </Link>
                      <Link
                        href={c.detailUrl}
                        className="inline-flex min-h-9 w-full items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:border-[#00a86b] hover:bg-white hover:text-[#008b58] transition-all"
                      >
                        Voir le programme détaillé →
                      </Link>
                    </div>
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
                      : "border-[#dfe5d8] bg-white shadow-xs hover:border-[#00a86b]/60"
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

        {/* 4.2. Mise en avant Challenge Décembre 2026 : IA, Données & Rentabilité */}
        <section className="mt-6 rounded-2xl border-2 border-amber-400/50 bg-gradient-to-r from-amber-50/60 via-white to-emerald-50/50 p-4 sm:p-5 shadow-xs">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950">
                  <Flame size={12} /> Challenge Pratique • Accès Auto-rythmé
                </span>
                <span className="text-[11px] font-bold text-[#008b58]">
                  Un jour. Une compétence. Un projet avec l&apos;IA.
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                Challenge IA, Données &amp; Rentabilité (7 projets · 0 code)
              </h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed max-w-3xl">
                Apprenez à exploiter ChatGPT, Gemini &amp; Claude avec Excel/Google Sheets sur 7 vrais fichiers de ventes, marges et clients. Attestation KORYXA incluse.
              </p>
            </div>

            <div className="flex flex-row md:flex-col items-center md:items-end justify-between w-full md:w-auto gap-2.5 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 md:border-l border-amber-200/70 md:pl-5">
              <div className="text-left md:text-right">
                <div className="flex items-baseline gap-1.5 md:justify-end">
                  <span className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
                    5 000 FCFA
                  </span>
                  <span className="text-xs text-slate-400 line-through font-bold">
                    15 000 F
                  </span>
                </div>
                <span className="text-xs font-extrabold text-[#008b58]">
                  ≈ 10 $ USD
                </span>
              </div>
              <Link
                href="/challenges"
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#00a86b] px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#008b58] transition"
              >
                <span>Voir le Challenge</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </section>

        {/* 4.5. Cross-Promo : Pack Mon premier assistant IA (Compact & Non Saturant) */}
        <section className="mt-6 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-white via-emerald-50/40 to-white p-4 sm:p-5 shadow-xs">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  Projet Pratique IA · Accès à vie
                </span>
                <span className="text-[11px] font-bold text-[#008b58]">
                  Paiement unique • Livre 68p + Code Source complet
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                Pack « Mon premier assistant IA » — Créer &amp; Livrer un Chatbot RAG Client
              </h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed max-w-3xl">
                Guide en 12 chapitres, code source FastAPI &amp; Next.js (Cohere), 35 questions d&apos;évaluation et kit contractuel (devis, cahier des charges, PV de recette).
              </p>
            </div>

            <div className="flex flex-row md:flex-col items-center md:items-end justify-between w-full md:w-auto gap-2.5 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 md:border-l border-emerald-200/60 md:pl-5">
              <div className="text-left md:text-right">
                <div className="flex items-baseline gap-1.5 md:justify-end">
                  <span className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
                    11 000 FCFA
                  </span>
                  <span className="text-xs text-slate-400 line-through font-bold">
                    55 000 F
                  </span>
                </div>
                <span className="text-xs font-extrabold text-[#008b58]">
                  ≈ 22 $ USD
                </span>
              </div>
              <a
                href="https://mon-assistant.koryxa.fr"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#00a86b] transition"
              >
                <span>Découvrir le pack</span>
                <ArrowRight size={15} />
              </a>
            </div>
          </div>
        </section>

        {/* 5. Direct Trust Bar (Payment & Sovereign Learning Guarantee) */}
        <section className="mt-6 rounded-2xl border border-[#dfe5d8] bg-white p-3.5 sm:p-4 text-center">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-600">
            <span className="flex items-center gap-1.5">
              <Smartphone size={14} className="text-[#00a86b]" />
              Paiement instantané Wave, Orange Money, MTN, Moov &amp; CB
            </span>
            <span className="hidden sm:inline text-slate-300">•</span>
            <span className="flex items-center gap-1.5">
              <LockKeyhole size={14} className="text-[#00a86b]" />
              Accès immédiat et à vie à votre cockpit d&apos;apprentissage
            </span>
            <span className="hidden sm:inline text-slate-300">•</span>
            <span className="flex items-center gap-1.5">
              <Award size={14} className="text-[#00a86b]" />
              Certificat KORYXA officiel vérifiable en ligne
            </span>
          </div>
        </section>
      </main>

      {/* 6. Footer Minimal */}
      <footer className="border-t border-[#dfe5d8] bg-white px-4 py-4 pb-24 md:pb-4 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-2">
          <p>© {new Date().getFullYear()} KORYXA — Pôle Formation. Tous droits réservés.</p>
          <div className="flex items-center gap-4 text-slate-600 font-medium">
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
