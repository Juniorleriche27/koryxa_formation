"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  GraduationCap,
  LayoutDashboard,
  LockKeyhole,
  Menu,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Target,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import KoryxaUserNav from "@/components/auth/KoryxaUserNav";
import type { BookCatalogItem } from "@/lib/api";

type CourseSyncInfo = {
  synced?: boolean;
  modules?: number;
  lessons?: number;
  exercises?: number;
  quizzes?: number;
};

type AdminKpis = {
  total_revenue_xof: number;
  revenue_7d_xof?: number;
  revenue_30d_xof?: number;
  courses_revenue_xof?: number;
  books_revenue_xof?: number;
  avg_order_value_xof?: number;
  paid_orders_count: number;
  total_users_count?: number;
  new_users_7d?: number;
  new_users_30d?: number;
  active_course_enrollments: number;
  active_book_entitlements: number;
  manual_grants_count?: number;
  abandoned_leads_count: number;
  total_leads_count?: number;
  recoverable_revenue_xof?: number;
  checkout_conversion_pct?: number;
  validated_modules_count?: number;
  quiz_attempts_count?: number;
  quiz_avg_score?: number;
  quiz_pass_rate_pct?: number;
  certificates_count?: number;
  projects_submitted_count?: number;
  push_subscribers_count?: number;
  meta_capi_configured: boolean;
  meta_pixel_id: string;
  books_synced: boolean;
  courses_sync?: {
    synced?: boolean;
    courses?: Record<string, CourseSyncInfo>;
  };
};

type DailyPoint = {
  date: string;
  label: string;
  revenue_xof: number;
  orders: number;
  leads: number;
  signups: number;
};

type AcquisitionSource = {
  source: string;
  campaign: string;
  leads_count: number;
  paid_count: number;
  abandoned_count: number;
  conversion_rate_pct: number;
  revenue_xof: number;
  recoverable_xof: number;
};

type ProductPerf = {
  item_type: string;
  item_slug: string;
  item_title: string;
  paid_sales: number;
  revenue_xof: number;
  active_accesses: number;
  abandoned_leads: number;
};

type LearnerRow = {
  email: string;
  name: string;
  joined_at?: string;
  courses_count: number;
  books_count: number;
  courses: string[];
  modules_validated: number;
  quiz_attempts: number;
  quiz_avg_score: number | null;
  total_spent_xof: number;
  last_activity?: string;
};

type AdminOrder = {
  id: string;
  learner_email?: string;
  amount: number;
  currency: string;
  status: string;
  payment_method?: string;
  payment_reference?: string;
  paid_at?: string;
  created_at?: string;
  item_type: string;
  item_slug: string;
  item_title: string;
};

type AdminAccess = {
  id: string;
  item_type: string;
  item_slug: string;
  item_title: string;
  email: string;
  name?: string;
  access_source: string;
  granted_at?: string;
};

type AdminLead = {
  purchase_attempt_id: string;
  learner_email?: string;
  customer_name?: string;
  customer_phone?: string;
  item_type: string;
  item_slug: string;
  product_title?: string;
  amount: number;
  currency: string;
  status: "initiated" | "paid" | "failed";
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  fbclid?: string;
  created_at: string;
  updated_at: string;
  whatsapp_recovery_url?: string | null;
};

type OverviewResponse = {
  kpis: AdminKpis;
  daily_series?: DailyPoint[];
  acquisition_sources?: AcquisitionSource[];
  product_breakdown?: ProductPerf[];
  learners?: LearnerRow[];
  orders: AdminOrder[];
  active_accesses: AdminAccess[];
  leads: AdminLead[];
  books: BookCatalogItem[];
};

type AdminSection = "overview" | "acquisition" | "learners" | "sales" | "grant" | "catalog";

const GRANT_CATALOG = {
  course: [
    { slug: "excel-data-analyst", label: "Excel Data Analyst", price: 5000 },
    { slug: "sql-data-analyst", label: "SQL Data Analyst (PostgreSQL)", price: 5000 },
    { slug: "power-bi-data-analyst", label: "Power BI Data Analyst", price: 8000 },
    { slug: "python-data-analyst", label: "Python Data Analyst", price: 8000 },
    { slug: "statistics-data-science-python", label: "Statistiques & Data Science avec Python", price: 8000 },
    { slug: "machine-learning-python", label: "Machine Learning avec Python", price: 12000 },
    { slug: "data-engineering-python-sql", label: "Data Engineering avec Python et SQL", price: 12000 },
    { slug: "llm-rag", label: "LLM RAG Developer", price: 12000 },
  ],
  pack: [
    { slug: "full-stack-data-analyst", label: "Pack Full-Stack Data Analyst (3 formations)", price: 15000 },
    { slug: "data-scientist-ai-engineer", label: "Pack Data Scientist & IA (4 formations)", price: 25000 },
    { slug: "data-ultimate-all-access", label: "Pack Ultime All-Access (8 formations)", price: 35000 },
  ],
  book: [
    { slug: "nextstep-business-pack-4-livres", label: "De l’idée à l’entreprise en 4 étapes (Coffret 4 livres)", price: 5000 },
    { slug: "statistique-appliquee-entreprise", label: "La statistique en entreprise (PDF + 4 simulateurs)", price: 2000 },
  ],
} as const;

function formatXof(value?: number | null) {
  return `${Math.round(Number(value || 0)).toLocaleString("fr-FR")} FCFA`;
}

function formatDateTime(iso?: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatShortDate(iso?: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function exportRowsToCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>) {
  const escapeCell = (cell: string | number | null | undefined) => {
    const str = String(cell ?? "");
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(escapeCell).join(";"), ...rows.map((r) => r.map(escapeCell).join(";"))].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminFormationPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  const [section, setSection] = useState<AdminSection>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [flash, setFlash] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Graphique 14j metric switch
  const [chartMetric, setChartMetric] = useState<"revenue_xof" | "leads" | "signups">("revenue_xof");

  // Filtres
  const [leadFilter, setLeadFilter] = useState<"initiated" | "paid" | "all">("initiated");
  const [orderFilter, setOrderFilter] = useState<"all" | "paid" | "pending" | "failed">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Activation manuelle
  const [grantType, setGrantType] = useState<"course" | "pack" | "book">("course");
  const [grantSlug, setGrantSlug] = useState<string>(GRANT_CATALOG.course[0].slug);
  const [grantEmail, setGrantEmail] = useState("");
  const [grantName, setGrantName] = useState("");
  const [grantPhone, setGrantPhone] = useState("");
  const [grantAmount, setGrantAmount] = useState<string>(String(GRANT_CATALOG.course[0].price));
  const [grantSendCapi, setGrantSendCapi] = useState(true);
  const [grantBusy, setGrantBusy] = useState(false);

  // Édition tarifs livres
  const [editingBookSlug, setEditingBookSlug] = useState<string | null>(null);
  const [editLaunchPrice, setEditLaunchPrice] = useState("");
  const [editRegularPrice, setEditRegularPrice] = useState("");
  const [editLaunchEndsAt, setEditLaunchEndsAt] = useState("");
  const [bookBusy, setBookBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/formation/overview", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as OverviewResponse;
        setOverview(data);
        setLastUpdated(
          new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
        );
      } else {
        const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
        setFlash({
          kind: "err",
          text:
            typeof err.detail === "string"
              ? `Impossible de charger les indicateurs : ${err.detail}`
              : "Le serveur API démarre peut-être encore, cliquez sur Actualiser dans quelques secondes.",
        });
      }
    } catch {
      setFlash({
        kind: "err",
        text: "Serveur API momentanément injoignable. Cliquez sur Actualiser dans quelques secondes.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/stories-session", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { logged_in?: boolean; authorized?: boolean; email?: string | null }) => {
        setLoggedIn(Boolean(data.logged_in));
        setAuthorized(Boolean(data.authorized));
        setAdminEmail(data.email || null);
      })
      .catch(() => {
        setLoggedIn(false);
        setAuthorized(false);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (authorized) {
      loadOverview();
    }
  }, [authorized, loadOverview]);

  const handleGrantTypeChange = (nextType: "course" | "pack" | "book") => {
    setGrantType(nextType);
    const first = GRANT_CATALOG[nextType][0];
    setGrantSlug(first.slug);
    setGrantAmount(String(first.price));
  };

  const handleGrantSlugChange = (nextSlug: string) => {
    setGrantSlug(nextSlug);
    const found = GRANT_CATALOG[grantType].find((item) => item.slug === nextSlug);
    if (found) setGrantAmount(String(found.price));
  };

  async function submitManualGrant(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = grantEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setFlash({ kind: "err", text: "Veuillez saisir une adresse email valide." });
      return;
    }
    setGrantBusy(true);
    setFlash(null);
    try {
      const res = await fetch("/api/admin/formation/grant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          learner_email: cleanEmail,
          item_type: grantType,
          item_slug: grantSlug,
          amount_paid: Number(grantAmount || 0),
          currency: "XOF",
          customer_name: grantName.trim() || null,
          customer_phone: grantPhone.trim() || null,
          send_meta_purchase: grantSendCapi,
        }),
      });
      const data = await res.json().catch(() => ({ detail: "Erreur serveur" }));
      if (!res.ok) {
        setFlash({
          kind: "err",
          text: typeof data.detail === "string" ? data.detail : "Impossible d'activer cet accès.",
        });
      } else {
        const capiNote = grantSendCapi
          ? data?.meta_capi?.sent
            ? " · Vente transmise à Meta CAPI"
            : " · Meta CAPI non envoyé"
          : "";
        setFlash({
          kind: "ok",
          text: `Accès activé pour ${cleanEmail} (${data.content_name || grantSlug})${capiNote}.`,
        });
        setGrantEmail("");
        setGrantName("");
        setGrantPhone("");
        await loadOverview();
      }
    } finally {
      setGrantBusy(false);
    }
  }

  function startEditBook(book: BookCatalogItem) {
    setEditingBookSlug(book.slug);
    setEditLaunchPrice(String(book.pricing.launch_price));
    setEditRegularPrice(String(book.pricing.regular_price));
    setEditLaunchEndsAt(book.pricing.launch_ends_at.slice(0, 10));
  }

  async function saveBookPricing(slug: string) {
    setBookBusy(true);
    setFlash(null);
    try {
      const res = await fetch(`/api/admin/formation/books/${encodeURIComponent(slug)}/pricing`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          launch_price_amount: Number(editLaunchPrice),
          regular_price_amount: Number(editRegularPrice),
          launch_ends_at: editLaunchEndsAt ? `${editLaunchEndsAt}T23:59:59+00:00` : undefined,
        }),
      });
      if (!res.ok) {
        setFlash({ kind: "err", text: "Erreur lors de la mise à jour du tarif." });
      } else {
        setFlash({ kind: "ok", text: "Tarif et date de fin de lancement mis à jour." });
        setEditingBookSlug(null);
        await loadOverview();
      }
    } finally {
      setBookBusy(false);
    }
  }

  async function triggerBooksSync() {
    setBookBusy(true);
    setFlash(null);
    try {
      const res = await fetch("/api/admin/formation/books/sync", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.synced) {
        setFlash({ kind: "ok", text: `Catalogue livres synchronisé (${data.count || 0} ouvrages).` });
        await loadOverview();
      } else {
        setFlash({ kind: "err", text: "Échec de la synchronisation des livres." });
      }
    } finally {
      setBookBusy(false);
    }
  }

  async function triggerCoursesSync() {
    setBookBusy(true);
    setFlash(null);
    try {
      const res = await fetch("/api/admin/formation/courses/sync", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.synced) {
        const courseCount = Object.keys(data.courses || {}).length;
        setFlash({
          kind: "ok",
          text: `Contenus pédagogiques synchronisés dans Supabase (${courseCount} parcours mis à jour).`,
        });
        await loadOverview();
      } else {
        setFlash({ kind: "err", text: "Échec de la synchronisation des formations." });
      }
    } finally {
      setBookBusy(false);
    }
  }

  const kpis = overview?.kpis;
  const dailySeries = overview?.daily_series || [];
  const acquisitionSources = overview?.acquisition_sources || [];
  const productBreakdown = overview?.product_breakdown || [];
  const learners = overview?.learners || [];

  const filteredLeads = useMemo(() => {
    const leads = overview?.leads || [];
    return leads.filter((l) => (leadFilter === "all" ? true : l.status === leadFilter));
  }, [overview, leadFilter]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (overview?.orders || []).filter((o) => {
      if (orderFilter !== "all" && o.status !== orderFilter) return false;
      if (!q) return true;
      return (
        (o.learner_email || "").toLowerCase().includes(q) ||
        o.item_title.toLowerCase().includes(q) ||
        (o.payment_reference || "").toLowerCase().includes(q)
      );
    });
  }, [overview, orderFilter, searchQuery]);

  const filteredLearners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return learners;
    return learners.filter(
      (l) =>
        l.email.toLowerCase().includes(q) ||
        l.name.toLowerCase().includes(q) ||
        l.courses.some((c) => c.toLowerCase().includes(q))
    );
  }, [learners, searchQuery]);

  // ── Écran de chargement auth ──
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-6 antialiased">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-4 text-sm font-medium text-slate-600 shadow-xs">
          <RefreshCw size={16} className="animate-spin text-[#00a86b]" />
          <span>Vérification de votre session administrateur…</span>
        </div>
      </div>
    );
  }

  // ── Écran d'accès refusé / connexion requise ──
  if (!loggedIn || !authorized) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-6 antialiased">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-[#0B2545]">
            <LockKeyhole size={22} />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-[#0B2545] tracking-tight">
              Administration KORYXA
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {loggedIn
                ? `Le compte ${adminEmail || ""} n'est pas autorisé à accéder au pilotage de la plateforme.`
                : "Connectez-vous avec votre compte administrateur KORYXA pour accéder au pilotage."}
            </p>
          </div>
          <div className="flex flex-col items-center gap-3 pt-1">
            {!loggedIn && <KoryxaUserNav />}
            <Link
              href="/"
              className="text-xs font-semibold text-slate-500 hover:text-[#0B2545] transition"
            >
              ← Retour sur formation.koryxa.fr
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number | string;
  }> = [
    { id: "overview", label: "Vue d’ensemble", icon: LayoutDashboard },
    {
      id: "acquisition",
      label: "Acquisition & Paniers",
      icon: Target,
      badge: kpis?.abandoned_leads_count ? kpis.abandoned_leads_count : undefined,
    },
    { id: "learners", label: "Apprenants & Pédagogie", icon: Users, badge: learners.length || undefined },
    { id: "sales", label: "Ventes & Transactions", icon: CreditCard },
    { id: "grant", label: "Activer un accès", icon: UserPlus },
    { id: "catalog", label: "Catalogue & Tarifs", icon: BookOpen },
  ];

  const sectionMeta: Record<AdminSection, { title: string; subtitle: string }> = {
    overview: {
      title: "Tableau de bord",
      subtitle: "Suivi en temps réel de l'activité commerciale, publicitaire et pédagogique.",
    },
    acquisition: {
      title: "Acquisition & Paniers abandonnés",
      subtitle: "Performances de vos campagnes Meta / UTM et relances clients en un clic.",
    },
    learners: {
      title: "Apprenants & Suivi pédagogique",
      subtitle: "Progression par compte, validations de modules, résultats aux QCM et achats.",
    },
    sales: {
      title: "Ventes & Transactions",
      subtitle: "Historique complet des commandes formations et livres, avec export comptable.",
    },
    grant: {
      title: "Activation manuelle & Meta CAPI",
      subtitle: "Débloquez un accès payé hors ligne (WhatsApp / virement) et remontez la vente à Meta.",
    },
    catalog: {
      title: "Catalogue & Tarifs",
      subtitle: "Gestion des prix de lancement des livres et synchronisation des 8 formations.",
    },
  };

  const chartMax = Math.max(
    1,
    ...dailySeries.map((p) => Number(p[chartMetric] || 0))
  );

  const syncedCoursesCount = Object.values(kpis?.courses_sync?.courses || {}).filter(
    (c) => c.synced
  ).length;
  const totalCoursesReady = Math.min(8, syncedCoursesCount + 1); // +1 pour SQL Data Analyst

  const totalRev = Math.max(1, kpis?.total_revenue_xof || 0);
  const coursesSharePct = Math.round(((kpis?.courses_revenue_xof || 0) / totalRev) * 100);
  const booksSharePct = kpis?.total_revenue_xof ? 100 - coursesSharePct : 0;

  const renderSidebar = (onClose?: () => void) => (
    <div className="flex h-full flex-col bg-white">
      {/* Brand header */}
      <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
        <Link href="/admin/formation" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white p-1">
            <Image
              src="/assets/brand/koryxa-formation-logo.webp"
              alt="KORYXA"
              width={28}
              height={28}
              className="h-full w-full object-contain"
            />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-tight text-[#0B2545]">KORYXA</p>
            <p className="text-[11px] font-medium text-slate-500">Administration</p>
          </div>
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X size={17} />
          </button>
        )}
      </div>

      {/* Switcher Plateforme : Formation | Histoires */}
      <div className="px-4 pt-4 pb-2">
        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <span className="flex items-center justify-center gap-1.5 rounded-lg bg-white py-1.5 text-[#0B2545] shadow-2xs">
            <GraduationCap size={13} className="text-[#008b58]" />
            Formation
          </span>
          <Link
            href="/admin/histoires"
            onClick={onClose}
            className="flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-slate-500 hover:text-[#0B2545] transition"
          >
            <BookOpen size={13} />
            Histoires
          </Link>
        </div>
      </div>

      {/* Navigation verticale principale */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Pilotage
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setSearchQuery("");
                onClose?.();
              }}
              className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] transition ${
                active
                  ? "bg-[#0B2545] font-semibold text-white shadow-2xs"
                  : "font-medium text-slate-600 hover:bg-slate-100 hover:text-[#0B2545]"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon size={16} className={active ? "text-emerald-300 shrink-0" : "text-slate-400 shrink-0"} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                    active
                      ? "bg-white/15 text-white"
                      : item.id === "acquisition"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Pied de sidebar : Santé CAPI + Compte admin + Site public */}
      <div className="border-t border-slate-200/80 p-4 space-y-3">
        <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-500">Meta Pixel &amp; CAPI</span>
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                kpis?.meta_capi_configured ? "text-[#008b58]" : "text-amber-700"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  kpis?.meta_capi_configured ? "bg-[#00a86b]" : "bg-amber-500"
                }`}
              />
              {kpis?.meta_capi_configured ? "Connecté" : "À vérifier"}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-500">Catalogue cours</span>
            <span className="font-semibold text-[#0B2545] tabular-nums">{totalCoursesReady} / 8 prêts</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="font-semibold text-[#0B2545] truncate">Administrateur</p>
            <p className="text-[11px] text-slate-500 truncate">{adminEmail}</p>
          </div>
          <Link
            href="/"
            target="_blank"
            title="Ouvrir formation.koryxa.fr"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-[#0B2545] hover:text-[#0B2545] transition"
          >
            <ExternalLink size={14} />
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-slate-900 flex antialiased">
      {/* Tiroir mobile */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-[#0B1528]/50 backdrop-blur-xs"
          onClick={() => setMobileNavOpen(false)}
        >
          <div className="h-full w-72 shadow-xl" onClick={(e) => e.stopPropagation()}>
            {renderSidebar(() => setMobileNavOpen(false))}
          </div>
        </div>
      )}

      {/* Sidebar fixe desktop */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200/80 bg-white">
        <div className="sticky top-0 h-screen">{renderSidebar()}</div>
      </aside>

      {/* Zone de travail principale */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar sobre et propre */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                aria-label="Ouvrir le menu"
              >
                <Menu size={18} />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#0B2545] truncate">
                  {sectionMeta[section].title}
                </h1>
                <p className="hidden sm:block text-xs text-slate-500 truncate">
                  {sectionMeta[section].subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {lastUpdated && (
                <span className="hidden md:inline text-xs text-slate-400">
                  Mis à jour à {lastUpdated}
                </span>
              )}
              <button
                type="button"
                onClick={loadOverview}
                disabled={loading}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition disabled:opacity-50"
              >
                <RefreshCw size={13} className={loading ? "animate-spin text-[#00a86b]" : ""} />
                <span>Actualiser</span>
              </button>
              <div className="hidden sm:flex items-center gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 h-9 text-xs font-medium text-[#008b58]">
                <span className="h-2 w-2 rounded-full bg-[#00a86b]" />
                <span className="max-w-[160px] truncate">{adminEmail}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Contenu principal */}
        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          {/* Message flash */}
          {flash && (
            <div
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
                flash.kind === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-[#008b58]"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              <span>{flash.text}</span>
              <button
                type="button"
                onClick={() => setFlash(null)}
                className="rounded-md p-1 hover:bg-black/5"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 1 : VUE D'ENSEMBLE EXECUTIVE                           */}
          {/* ============================================================== */}
          {section === "overview" && (
            <div className="space-y-6">
              {/* Ligne 1 : 4 KPIs Business & Revenus */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">Chiffre d’affaires encaissé</span>
                    <TrendingUp size={16} className="text-[#00a86b]" />
                  </div>
                  <p className="text-2xl font-bold tracking-tight text-[#0B2545] tabular-nums">
                    {formatXof(kpis?.total_revenue_xof)}
                  </p>
                  <p className="text-xs text-slate-500">
                    30 derniers jours :{" "}
                    <span className="font-semibold text-[#0B2545] tabular-nums">
                      {formatXof(kpis?.revenue_30d_xof)}
                    </span>{" "}
                    · {kpis?.paid_orders_count ?? 0} ventes
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">Revenu récupérable (paniers)</span>
                    <MessageCircle size={16} className="text-amber-600" />
                  </div>
                  <p className="text-2xl font-bold tracking-tight text-amber-700 tabular-nums">
                    {formatXof(kpis?.recoverable_revenue_xof)}
                  </p>
                  <p className="text-xs text-slate-500">
                    <span className="font-semibold text-[#0B2545]">{kpis?.abandoned_leads_count ?? 0}</span>{" "}
                    prospects à relancer sur WhatsApp
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">Taux de conversion paiement</span>
                    <Target size={16} className="text-sky-600" />
                  </div>
                  <p className="text-2xl font-bold tracking-tight text-[#0B2545] tabular-nums">
                    {(kpis?.checkout_conversion_pct ?? 0).toFixed(1)} %
                  </p>
                  <p className="text-xs text-slate-500">
                    Panier moyen :{" "}
                    <span className="font-semibold text-[#0B2545] tabular-nums">
                      {formatXof(kpis?.avg_order_value_xof)}
                    </span>
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">Comptes inscrits</span>
                    <Users size={16} className="text-[#0B2545]" />
                  </div>
                  <p className="text-2xl font-bold tracking-tight text-[#0B2545] tabular-nums">
                    {(kpis?.total_users_count ?? 0).toLocaleString("fr-FR")}
                  </p>
                  <p className="text-xs text-slate-500">
                    <span className="font-semibold text-[#008b58]">+{kpis?.new_users_7d ?? 0}</span> sur 7 j ·{" "}
                    <span className="font-semibold text-[#0B2545]">+{kpis?.new_users_30d ?? 0}</span> sur 30 j
                  </p>
                </div>
              </div>

              {/* Ligne 2 : 4 KPIs Pédagogie & Engagement */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Accès actifs (Formations / Livres)</p>
                    <p className="mt-1 text-xl font-bold text-[#0B2545] tabular-nums">
                      {kpis?.active_course_enrollments ?? 0}{" "}
                      <span className="text-slate-300 font-normal">/</span>{" "}
                      {kpis?.active_book_entitlements ?? 0}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      dont {kpis?.manual_grants_count ?? 0} activés manuellement
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#008b58]">
                    <GraduationCap size={19} />
                  </span>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Modules validés &amp; Projets</p>
                    <p className="mt-1 text-xl font-bold text-[#0B2545] tabular-nums">
                      {kpis?.validated_modules_count ?? 0}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {kpis?.projects_submitted_count ?? 0} projets finaux déposés
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                    <Activity size={19} />
                  </span>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Score moyen aux QCM</p>
                    <p className="mt-1 text-xl font-bold text-[#0B2545] tabular-nums">
                      {(kpis?.quiz_avg_score ?? 0).toFixed(1)}{" "}
                      <span className="text-xs font-medium text-slate-400">/ 20</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {(kpis?.quiz_pass_rate_pct ?? 0).toFixed(0)} % de réussite ({kpis?.quiz_attempts_count ?? 0} essais)
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                    <BarChart3 size={19} />
                  </span>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Certificats &amp; Push actifs</p>
                    <p className="mt-1 text-xl font-bold text-[#0B2545] tabular-nums">
                      {kpis?.certificates_count ?? 0}{" "}
                      <span className="text-slate-300 font-normal">/</span>{" "}
                      {kpis?.push_subscribers_count ?? 0}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      certificats délivrés · abonnés rappels
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <Award size={19} />
                  </span>
                </div>
              </div>

              {/* Graphique 14 jours + Répartition Revenus & Santé technique */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Graphique évolution 14 jours */}
                <div className="lg:col-span-8 rounded-2xl border border-slate-200/80 bg-white p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-bold text-[#0B2545]">Évolution sur les 14 derniers jours</h2>
                      <p className="text-xs text-slate-500">Suivi quotidien de votre traction commerciale et organique.</p>
                    </div>
                    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
                      {(
                        [
                          ["revenue_xof", "Revenus"],
                          ["leads", "Paiements initiés"],
                          ["signups", "Inscriptions"],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setChartMetric(key)}
                          className={`rounded-md px-2.5 py-1 transition ${
                            chartMetric === key
                              ? "bg-white font-semibold text-[#0B2545] shadow-2xs"
                              : "text-slate-500 hover:text-[#0B2545]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="h-48 flex items-end gap-1.5 sm:gap-2 pt-4">
                    {dailySeries.map((pt) => {
                      const val = Number(pt[chartMetric] || 0);
                      const heightPct = val > 0 ? Math.max(8, Math.round((val / chartMax) * 100)) : 3;
                      return (
                        <div key={pt.date} className="flex-1 flex flex-col items-center gap-1.5 group">
                          <div className="relative w-full flex items-end justify-center h-36">
                            <span className="pointer-events-none absolute -top-6 hidden group-hover:block whitespace-nowrap rounded-md bg-[#0B2545] px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm z-10">
                              {chartMetric === "revenue_xof" ? formatXof(val) : val}
                            </span>
                            <div
                              className={`w-full max-w-[28px] rounded-t-md transition-all duration-300 ${
                                val > 0
                                  ? chartMetric === "revenue_xof"
                                    ? "bg-[#00a86b] group-hover:bg-[#008b58]"
                                    : chartMetric === "leads"
                                    ? "bg-amber-500 group-hover:bg-amber-600"
                                    : "bg-[#0B2545] group-hover:bg-slate-800"
                                  : "bg-slate-100"
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-medium text-slate-400 tabular-nums">
                            {pt.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Colonne droite : Mix Revenus + Santé du tracking */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-4">
                    <h2 className="text-sm font-bold text-[#0B2545]">Répartition du chiffre d’affaires</h2>
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-600">Formations &amp; Packs</span>
                          <span className="font-semibold text-[#0B2545] tabular-nums">
                            {formatXof(kpis?.courses_revenue_xof)} ({coursesSharePct} %)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full rounded-full bg-[#0B2545]" style={{ width: `${coursesSharePct}%` }} />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-600">Livres &amp; Coffrets</span>
                          <span className="font-semibold text-[#008b58] tabular-nums">
                            {formatXof(kpis?.books_revenue_xof)} ({booksSharePct} %)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full rounded-full bg-[#00a86b]" style={{ width: `${booksSharePct}%` }} />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
                    <h2 className="text-sm font-bold text-[#0B2545]">Suivi technique &amp; Publicité</h2>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-600">Pixel Meta</span>
                        <span className="font-mono font-semibold text-[#0B2545]">
                          {kpis?.meta_pixel_id || "2655419228310777"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-600">API Conversions (serveur)</span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            kpis?.meta_capi_configured ? "text-[#008b58]" : "text-amber-700"
                          }`}
                        >
                          <ShieldCheck size={13} />
                          {kpis?.meta_capi_configured ? "Actif" : "Inactif"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-600">Synchro Supabase (8 cours)</span>
                        <span className="font-semibold text-[#008b58]">
                          {totalCoursesReady} / 8 synchronisés
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1">
                        <span className="text-slate-600">Rappels Push apprenants</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#0B2545]">
                          <Bell size={12} className="text-slate-400" />
                          {kpis?.push_subscribers_count ?? 0} abonnés
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Performance par produit */}
              <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#0B2545]">Performance par offre</h2>
                    <p className="text-xs text-slate-500">
                      Comparez vos formations et livres selon les ventes, les accès actifs et les paniers abandonnés.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection("grant")}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0B2545] px-3 text-xs font-semibold text-white hover:bg-[#00a86b] transition"
                  >
                    <UserPlus size={13} /> Activer un client
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                        <th className="py-2.5 px-5">Offre</th>
                        <th className="py-2.5 px-4">Catégorie</th>
                        <th className="py-2.5 px-4 text-right">Accès actifs</th>
                        <th className="py-2.5 px-4 text-right">Ventes payées</th>
                        <th className="py-2.5 px-4 text-right">Paniers en attente</th>
                        <th className="py-2.5 px-5 text-right">Chiffre d’affaires</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {productBreakdown.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            Les performances par offre apparaîtront ici dès les premières inscriptions ou ventes.
                          </td>
                        </tr>
                      ) : (
                        productBreakdown.map((p) => (
                          <tr key={`${p.item_type}-${p.item_slug}`} className="hover:bg-[#F8FAFC]">
                            <td className="py-3 px-5 font-semibold text-[#0B2545]">{p.item_title}</td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                  p.item_type === "book"
                                    ? "bg-emerald-50 text-[#008b58]"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {p.item_type === "book" ? "Livre" : "Formation"}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-[#0B2545] tabular-nums">
                              {p.active_accesses}
                            </td>
                            <td className="py-3 px-4 text-right text-slate-600 tabular-nums">{p.paid_sales}</td>
                            <td className="py-3 px-4 text-right tabular-nums">
                              {p.abandoned_leads > 0 ? (
                                <span className="font-semibold text-amber-700">{p.abandoned_leads}</span>
                              ) : (
                                <span className="text-slate-400">0</span>
                              )}
                            </td>
                            <td className="py-3 px-5 text-right font-semibold text-[#0B2545] tabular-nums">
                              {formatXof(p.revenue_xof)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 2 : ACQUISITION META / UTM & PANIERS ABANDONNÉS        */}
          {/* ============================================================== */}
          {section === "acquisition" && (
            <div className="space-y-6">
              {/* Tableau Attribution Sources & Campagnes Meta */}
              <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100">
                  <h2 className="text-sm font-bold text-[#0B2545]">
                    Performances par source &amp; campagne publicitaire (UTM / Meta)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Identifiez quelles campagnes génèrent des paiements réels et lesquelles créent surtout des paniers abandonnés.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                        <th className="py-2.5 px-5">Source</th>
                        <th className="py-2.5 px-4">Campagne</th>
                        <th className="py-2.5 px-4 text-right">Tentatives</th>
                        <th className="py-2.5 px-4 text-right">Payés</th>
                        <th className="py-2.5 px-4 text-right">Conversion</th>
                        <th className="py-2.5 px-4 text-right">Récupérable</th>
                        <th className="py-2.5 px-5 text-right">CA attribué</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {acquisitionSources.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400">
                            Aucune tentative de paiement enregistrée pour le moment. Dès que vos pubs Meta tourneront, chaque campagne remontera automatiquement ici.
                          </td>
                        </tr>
                      ) : (
                        acquisitionSources.map((src, idx) => (
                          <tr key={`${src.source}-${src.campaign}-${idx}`} className="hover:bg-[#F8FAFC]">
                            <td className="py-3 px-5 font-semibold text-[#0B2545]">{src.source}</td>
                            <td className="py-3 px-4 text-slate-600">{src.campaign}</td>
                            <td className="py-3 px-4 text-right tabular-nums">{src.leads_count}</td>
                            <td className="py-3 px-4 text-right font-semibold text-[#008b58] tabular-nums">
                              {src.paid_count}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold tabular-nums">
                              {src.conversion_rate_pct.toFixed(1)} %
                            </td>
                            <td className="py-3 px-4 text-right text-amber-700 font-medium tabular-nums">
                              {formatXof(src.recoverable_xof)}
                            </td>
                            <td className="py-3 px-5 text-right font-semibold text-[#0B2545] tabular-nums">
                              {formatXof(src.revenue_xof)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Paniers abandonnés & Relances WhatsApp */}
              <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#0B2545]">Relance des paniers abandonnés</h2>
                    <p className="text-xs text-slate-500">
                      Contactez directement sur WhatsApp les prospects qui ont lancé un paiement sans le finaliser.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
                      {(
                        [
                          ["initiated", "À relancer"],
                          ["paid", "Payés"],
                          ["all", "Tous"],
                        ] as const
                      ).map(([k, lbl]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setLeadFilter(k)}
                          className={`rounded-md px-2.5 py-1 transition ${
                            leadFilter === k
                              ? "bg-white font-semibold text-[#0B2545] shadow-2xs"
                              : "text-slate-500 hover:text-[#0B2545]"
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        exportRowsToCsv(
                          "koryxa_paniers_abandonnes.csv",
                          ["Date", "Nom", "Email", "Téléphone", "Offre", "Montant", "Statut", "Source", "Campagne"],
                          filteredLeads.map((l) => [
                            l.created_at,
                            l.customer_name,
                            l.learner_email,
                            l.customer_phone,
                            l.product_title || l.item_slug,
                            l.amount,
                            l.status,
                            l.utm_source || (l.fbclid ? "Meta" : "Direct"),
                            l.utm_campaign || "",
                          ])
                        )
                      }
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download size={13} /> Export CSV
                    </button>
                  </div>
                </div>

                {filteredLeads.length === 0 ? (
                  <div className="py-12 text-center text-sm text-slate-400">
                    Aucun prospect dans ce filtre pour l’instant.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredLeads.map((lead) => (
                      <div
                        key={lead.purchase_attempt_id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8FAFC]"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                lead.status === "paid"
                                  ? "bg-emerald-50 text-[#008b58]"
                                  : lead.status === "failed"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-amber-50 text-amber-800"
                              }`}
                            >
                              {lead.status === "paid"
                                ? "Payé"
                                : lead.status === "failed"
                                ? "Échoué"
                                : "À relancer"}
                            </span>
                            <span className="text-sm font-semibold text-[#0B2545]">
                              {lead.customer_name || lead.learner_email || "Prospect"}
                            </span>
                            <span className="text-xs text-slate-400">
                              · {formatDateTime(lead.created_at)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            <span className="font-medium text-[#0B2545]">
                              {lead.product_title || lead.item_slug}
                            </span>{" "}
                            · <span className="font-semibold">{formatXof(lead.amount)}</span>
                            {lead.customer_phone ? ` · ${lead.customer_phone}` : ""}
                            {lead.learner_email ? ` · ${lead.learner_email}` : ""}
                          </p>
                          {(lead.utm_source || lead.utm_campaign || lead.fbclid) && (
                            <p className="text-[11px] text-slate-400">
                              Origine : {lead.utm_source || "Meta"}
                              {lead.utm_campaign ? ` · ${lead.utm_campaign}` : ""}
                              {lead.fbclid ? " · Clic pub Meta suivi" : ""}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {lead.whatsapp_recovery_url && lead.status === "initiated" && (
                            <a
                              href={lead.whatsapp_recovery_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#00a86b] px-3.5 text-xs font-semibold text-white hover:bg-[#008b58] transition"
                            >
                              <MessageCircle size={14} /> Relancer WhatsApp
                            </a>
                          )}
                          {lead.status !== "paid" && lead.learner_email && (
                            <button
                              type="button"
                              onClick={() => {
                                const t =
                                  lead.item_type === "book" || lead.item_type === "pack"
                                    ? (lead.item_type as "book" | "pack")
                                    : "course";
                                setGrantType(t);
                                setGrantSlug(lead.item_slug);
                                setGrantEmail(lead.learner_email || "");
                                setGrantName(lead.customer_name || "");
                                setGrantPhone(lead.customer_phone || "");
                                setGrantAmount(String(lead.amount || 0));
                                setSection("grant");
                              }}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0B2545] hover:border-[#0B2545] transition"
                            >
                              <CheckCircle2 size={14} /> Activer
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 3 : APPRENANTS & PÉDAGOGIE                             */}
          {/* ============================================================== */}
          {section === "learners" && (
            <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0B2545]">
                    Annuaire &amp; progression des apprenants ({filteredLearners.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Suivez les accès débloqués, l’avancement des modules et les scores moyens aux QCM.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Rechercher un nom ou email…"
                      className="h-9 w-60 rounded-lg border border-slate-200 bg-[#F8FAFC] pl-8 pr-3 text-xs text-[#0B2545] outline-none focus:border-[#00a86b] focus:bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      exportRowsToCsv(
                        "koryxa_apprenants.csv",
                        ["Nom", "Email", "Formations", "Livres", "Modules validés", "Score QCM moyen", "Dépensé FCFA", "Inscription"],
                        filteredLearners.map((l) => [
                          l.name,
                          l.email,
                          l.courses.join(" | "),
                          l.books_count,
                          l.modules_validated,
                          l.quiz_avg_score ?? "",
                          l.total_spent_xof,
                          l.joined_at,
                        ])
                      )
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download size={13} /> Export CSV
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                      <th className="py-2.5 px-5">Apprenant</th>
                      <th className="py-2.5 px-4">Parcours actifs</th>
                      <th className="py-2.5 px-4 text-right">Livres</th>
                      <th className="py-2.5 px-4 text-right">Modules validés</th>
                      <th className="py-2.5 px-4 text-right">QCM moyen</th>
                      <th className="py-2.5 px-4 text-right">Total payé</th>
                      <th className="py-2.5 px-5 text-right">Dernière activité</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLearners.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-400">
                          Aucun apprenant trouvé.
                        </td>
                      </tr>
                    ) : (
                      filteredLearners.map((l) => (
                        <tr key={l.email} className="hover:bg-[#F8FAFC]">
                          <td className="py-3 px-5">
                            <p className="font-semibold text-[#0B2545]">{l.name || "Apprenant"}</p>
                            <p className="text-[11px] text-slate-500">{l.email}</p>
                          </td>
                          <td className="py-3 px-4">
                            {l.courses.length > 0 ? (
                              <div className="flex flex-wrap gap-1 max-w-xs">
                                {l.courses.slice(0, 3).map((c) => (
                                  <span
                                    key={c}
                                    className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-[#008b58]"
                                  >
                                    {c}
                                  </span>
                                ))}
                                {l.courses.length > 3 && (
                                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                    +{l.courses.length - 3}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">Aucun cours actif</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-600">{l.books_count}</td>
                          <td className="py-3 px-4 text-right font-semibold text-[#0B2545] tabular-nums">
                            {l.modules_validated}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums">
                            {l.quiz_avg_score !== null ? (
                              <span className="font-semibold text-[#008b58]">{l.quiz_avg_score}/20</span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-[#0B2545] tabular-nums">
                            {formatXof(l.total_spent_xof)}
                          </td>
                          <td className="py-3 px-5 text-right text-slate-500 whitespace-nowrap">
                            {formatShortDate(l.last_activity || l.joined_at)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 4 : VENTES & TRANSACTIONS                              */}
          {/* ============================================================== */}
          {section === "sales" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#0B2545]">
                      Journal des commandes ({filteredOrders.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Toutes les commandes Formations et Livres (Mobile Money, CB et activations manuelles).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
                      {(
                        [
                          ["all", "Toutes"],
                          ["paid", "Payées"],
                          ["pending", "En attente"],
                          ["failed", "Échouées"],
                        ] as const
                      ).map(([k, lbl]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setOrderFilter(k)}
                          className={`rounded-md px-2.5 py-1 transition ${
                            orderFilter === k
                              ? "bg-white font-semibold text-[#0B2545] shadow-2xs"
                              : "text-slate-500 hover:text-[#0B2545]"
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <div className="relative">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Email, produit, référence…"
                        className="h-8 w-52 rounded-lg border border-slate-200 bg-[#F8FAFC] pl-8 pr-3 text-xs text-[#0B2545] outline-none focus:border-[#00a86b] focus:bg-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        exportRowsToCsv(
                          "koryxa_ventes.csv",
                          ["Date", "Client", "Type", "Produit", "Montant", "Devise", "Statut", "Référence"],
                          filteredOrders.map((o) => [
                            o.paid_at || o.created_at,
                            o.learner_email,
                            o.item_type,
                            o.item_title,
                            o.amount,
                            o.currency,
                            o.status,
                            o.payment_reference || "",
                          ])
                        )
                      }
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download size={13} /> Export CSV
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                        <th className="py-2.5 px-5">Client</th>
                        <th className="py-2.5 px-4">Offre</th>
                        <th className="py-2.5 px-4">Référence</th>
                        <th className="py-2.5 px-4 text-right">Montant</th>
                        <th className="py-2.5 px-4">Statut</th>
                        <th className="py-2.5 px-5 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-slate-400">
                            Aucune commande dans ce filtre.
                          </td>
                        </tr>
                      ) : (
                        filteredOrders.map((ord) => (
                          <tr key={`${ord.item_type}-${ord.id}`} className="hover:bg-[#F8FAFC]">
                            <td className="py-3 px-5 font-semibold text-[#0B2545]">
                              {ord.learner_email || "—"}
                            </td>
                            <td className="py-3 px-4 text-slate-700">{ord.item_title}</td>
                            <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                              {ord.payment_reference ? ord.payment_reference.slice(0, 22) : "—"}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-[#0B2545] tabular-nums">
                              {formatXof(ord.amount)}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  ord.status === "paid"
                                    ? "bg-emerald-50 text-[#008b58]"
                                    : ord.status === "failed"
                                    ? "bg-rose-50 text-rose-700"
                                    : "bg-amber-50 text-amber-800"
                                }`}
                              >
                                {ord.status === "paid"
                                  ? "Payée"
                                  : ord.status === "failed"
                                  ? "Échouée"
                                  : "En attente"}
                              </span>
                            </td>
                            <td className="py-3 px-5 text-right text-slate-500 whitespace-nowrap">
                              {formatDateTime(ord.paid_at || ord.created_at)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 5 : ACTIVATION MANUELLE + META CAPI                    */}
          {/* ============================================================== */}
          {section === "grant" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={submitManualGrant}
                className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-6 space-y-5"
              >
                <div>
                  <h2 className="text-base font-bold text-[#0B2545]">Débloquer un accès client</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Utile lorsqu’un client règle directement sur WhatsApp, par virement ou Mobile Money direct.
                  </p>
                </div>

                {/* Type d'offre */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Type d’offre</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["course", "Formation"],
                        ["pack", "Pack -50 %"],
                        ["book", "Livre"],
                      ] as const
                    ).map(([t, label]) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handleGrantTypeChange(t)}
                        className={`h-10 rounded-xl border text-xs font-semibold transition ${
                          grantType === t
                            ? "border-[#0B2545] bg-[#0B2545] text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Produit exact */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Offre à activer</label>
                  <select
                    value={grantSlug}
                    onChange={(e) => handleGrantSlugChange(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm font-medium text-[#0B2545] outline-none focus:border-[#00a86b] focus:bg-white"
                  >
                    {GRANT_CATALOG[grantType].map((item) => (
                      <option key={item.slug} value={item.slug}>
                        {item.label} ({item.price.toLocaleString("fr-FR")} FCFA)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Email du client *</label>
                    <input
                      type="email"
                      required
                      value={grantEmail}
                      onChange={(e) => setGrantEmail(e.target.value)}
                      placeholder="client@gmail.com"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm text-[#0B2545] outline-none focus:border-[#00a86b] focus:bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Montant encaissé (FCFA)</label>
                    <input
                      type="number"
                      min={0}
                      value={grantAmount}
                      onChange={(e) => setGrantAmount(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm font-semibold text-[#0B2545] tabular-nums outline-none focus:border-[#00a86b] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Nom complet (optionnel)</label>
                    <input
                      type="text"
                      value={grantName}
                      onChange={(e) => setGrantName(e.target.value)}
                      placeholder="Ex. Kofi Mensah"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm text-[#0B2545] outline-none focus:border-[#00a86b] focus:bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Téléphone WhatsApp (optionnel)</label>
                    <input
                      type="tel"
                      value={grantPhone}
                      onChange={(e) => setGrantPhone(e.target.value)}
                      placeholder="+225 07…"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm text-[#0B2545] outline-none focus:border-[#00a86b] focus:bg-white"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={grantSendCapi}
                    onChange={(e) => setGrantSendCapi(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#00a86b]"
                  />
                  <div className="text-xs">
                    <p className="font-semibold text-[#0B2545]">
                      Remonter cette vente à Meta Conversions API (Purchase)
                    </p>
                    <p className="mt-0.5 text-slate-600">
                      Permet à l’algorithme Meta d’apprendre de vos ventes WhatsApp et d’attirer davantage de vrais acheteurs.
                    </p>
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={grantBusy}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#00a86b] text-sm font-semibold text-white hover:bg-[#008b58] transition disabled:opacity-50"
                >
                  <CheckCircle2 size={16} />
                  {grantBusy ? "Activation en cours…" : "Activer l’accès immédiatement"}
                </button>
              </form>

              <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4">
                <h3 className="text-sm font-bold text-[#0B2545]">Ce que fait l’activation automatique</h3>
                <ul className="space-y-3 text-xs text-slate-600 leading-relaxed">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#00a86b]" />
                    <span>
                      Crée ou rattache le compte client dans Supabase et ouvre son accès à vie dans{" "}
                      <strong className="text-[#0B2545]">Mon Espace</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#00a86b]" />
                    <span>
                      Si cet email figurait dans vos <strong className="text-[#0B2545]">paniers abandonnés</strong>,
                      sa ligne passe automatiquement en statut <em>Payé</em>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#00a86b]" />
                    <span>
                      Envoie un événement <strong className="text-[#0B2545]">Purchase</strong> chiffré (SHA-256) à
                      Meta avec ses cookies d’attribution d’origine (`_fbp` / `_fbc`) s’ils existent.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 6 : CATALOGUE & TARIFS                                 */}
          {/* ============================================================== */}
          {section === "catalog" && (
            <div className="space-y-6">
              {/* Synchronisation Supabase */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-bold text-[#0B2545]">Synchronisation du catalogue Supabase</h2>
                  <p className="text-xs text-slate-500">
                    Mettez à jour instantanément vos 8 formations (leçons, exercices, QCM) ou vos ouvrages numériques.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={triggerCoursesSync}
                    disabled={bookBusy}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#0B2545] hover:border-[#00a86b] hover:text-[#008b58] transition disabled:opacity-50"
                  >
                    <RefreshCw size={13} className={bookBusy ? "animate-spin" : ""} />
                    Synchroniser les formations
                  </button>
                  <button
                    type="button"
                    onClick={triggerBooksSync}
                    disabled={bookBusy}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0B2545] px-3.5 text-xs font-semibold text-white hover:bg-[#00a86b] transition disabled:opacity-50"
                  >
                    <RefreshCw size={13} className={bookBusy ? "animate-spin" : ""} />
                    Synchroniser les livres
                  </button>
                </div>
              </div>

              {/* Gestion des livres & prix de lancement */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {(overview?.books || []).map((book) => {
                  const isEditing = editingBookSlug === book.slug;
                  return (
                    <div
                      key={book.slug}
                      className="rounded-2xl border border-slate-200/80 bg-white p-5 flex flex-col gap-4"
                    >
                      <div className="flex gap-4">
                        <img
                          src={book.cover_url}
                          alt={book.title}
                          className="h-28 w-auto rounded-lg border border-slate-200 object-contain shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#008b58]">
                            {book.pricing.is_launch_active ? "Prix de lancement actif" : "Tarif normal"}
                          </span>
                          <h3 className="text-base font-bold text-[#0B2545] leading-snug">
                            {book.title}
                          </h3>
                          <p className="text-sm font-bold text-[#0B2545] tabular-nums">
                            {formatXof(book.pricing.current_price)}{" "}
                            <span className="text-xs font-normal text-slate-400 line-through">
                              {book.pricing.regular_price.toLocaleString("fr-FR")} F
                            </span>
                          </p>
                          <p className="text-xs text-slate-500">
                            Fin lancement : {book.pricing.launch_ends_at.slice(0, 10)}
                          </p>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="border-t border-slate-100 pt-4 space-y-3">
                          <div className="grid grid-cols-3 gap-2.5">
                            <label className="space-y-1">
                              <span className="text-[11px] font-medium text-slate-500">Lancement (F)</span>
                              <input
                                type="number"
                                value={editLaunchPrice}
                                onChange={(e) => setEditLaunchPrice(e.target.value)}
                                className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-[#0B2545]"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] font-medium text-slate-500">Normal (F)</span>
                              <input
                                type="number"
                                value={editRegularPrice}
                                onChange={(e) => setEditRegularPrice(e.target.value)}
                                className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-[#0B2545]"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] font-medium text-slate-500">Fin promo</span>
                              <input
                                type="date"
                                value={editLaunchEndsAt}
                                onChange={(e) => setEditLaunchEndsAt(e.target.value)}
                                className="h-9 w-full rounded-lg border border-slate-200 px-2 text-xs font-semibold text-[#0B2545]"
                              />
                            </label>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={bookBusy}
                              onClick={() => saveBookPricing(book.slug)}
                              className="h-9 rounded-lg bg-[#00a86b] px-4 text-xs font-semibold text-white hover:bg-[#008b58] transition"
                            >
                              Enregistrer
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingBookSlug(null)}
                              className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              Annuler
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => startEditBook(book)}
                            className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-[#0B2545] hover:border-[#00a86b] hover:text-[#008b58] transition"
                          >
                            Modifier tarif / date
                          </button>
                          <Link
                            href={`/livres/${encodeURIComponent(book.slug)}`}
                            target="_blank"
                            className="inline-flex h-9 items-center gap-1 rounded-lg bg-slate-50 px-3.5 text-xs font-medium text-slate-600 hover:text-[#0B2545] transition"
                          >
                            Voir la page <ExternalLink size={12} />
                          </Link>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* État des 8 formations */}
              <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#0B2545]">Catalogue des 8 formations certifiantes</h3>
                  <span className="text-xs font-semibold text-[#008b58]">8 / 8 publiées avec Labo interactif</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px bg-slate-100">
                  {GRANT_CATALOG.course.map((c) => {
                    const syncInfo = kpis?.courses_sync?.courses?.[c.slug];
                    const mods = syncInfo?.modules || (c.slug === "python-data-analyst" ? 8 : 12);
                    const qcm = syncInfo?.quizzes || mods * 6;
                    return (
                      <div key={c.slug} className="bg-white p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#008b58]">
                            <ShoppingBag size={11} /> {c.price.toLocaleString("fr-FR")} FCFA
                          </span>
                          <span className="h-2 w-2 rounded-full bg-[#00a86b]" title="En ligne" />
                        </div>
                        <p className="text-xs font-bold text-[#0B2545] leading-snug">{c.label}</p>
                        <p className="text-[11px] text-slate-500">
                          {mods} modules · {qcm} QCM · Labo live
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
