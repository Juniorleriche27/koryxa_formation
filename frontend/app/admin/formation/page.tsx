"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  LockKeyhole,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  UserPlus,
  Users,
} from "lucide-react";
import KoryxaUserNav from "@/components/auth/KoryxaUserNav";
import type { BookCatalogItem } from "@/lib/api";

type AdminKpis = {
  total_revenue_xof: number;
  paid_orders_count: number;
  active_course_enrollments: number;
  active_book_entitlements: number;
  abandoned_leads_count: number;
  meta_capi_configured: boolean;
  meta_pixel_id: string;
  books_synced: boolean;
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
  orders: AdminOrder[];
  active_accesses: AdminAccess[];
  leads: AdminLead[];
  books: BookCatalogItem[];
};

const GRANT_CATALOG = {
  course: [
    { slug: "excel-data-analyst", label: "Excel Data Analyst", price: 5000 },
    { slug: "sql-data-analyst", label: "SQL Data Analyst (PostgreSQL)", price: 5000 },
    { slug: "python-data-analyst", label: "Python Data Analyst", price: 8000 },
    { slug: "power-bi-data-analyst", label: "Power BI Data Analyst", price: 8000 },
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

function formatDateTime(iso?: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function AdminFormationPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  const [tab, setTab] = useState<"leads" | "grant" | "sales" | "books">("leads");
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [flash, setFlash] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Filtres
  const [leadFilter, setLeadFilter] = useState<"initiated" | "paid" | "all">("initiated");
  const [searchQuery, setSearchQuery] = useState("");

  // Formulaire d'activation manuelle
  const [grantType, setGrantType] = useState<"course" | "pack" | "book">("course");
  const [grantSlug, setGrantSlug] = useState<string>(GRANT_CATALOG.course[1].slug);
  const [grantEmail, setGrantEmail] = useState("");
  const [grantName, setGrantName] = useState("");
  const [grantPhone, setGrantPhone] = useState("");
  const [grantAmount, setGrantAmount] = useState<string>("5000");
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
      } else {
        const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
        setFlash({
          kind: "err",
          text:
            typeof err.detail === "string"
              ? `Impossible de charger les données : ${err.detail}`
              : "Impossible de charger les données (le serveur API démarre peut-être, cliquez sur Actualiser).",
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
      setFlash({ kind: "err", text: "Saisissez une adresse email valide." });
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
        const capiSent = data?.meta_capi?.sent;
        const capiNote = grantSendCapi
          ? capiSent
            ? " · Meta CAPI Purchase envoyé"
            : " · Meta CAPI non envoyé (vérifier jeton)"
          : "";
        setFlash({
          kind: "ok",
          text: `Accès activé immédiatement pour ${cleanEmail} (${data.content_name || grantSlug})${capiNote}.`,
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
        setFlash({ kind: "ok", text: "Tarif et date de lancement mis à jour immédiatement." });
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
        setFlash({ kind: "ok", text: `Catalogue livres synchronisé dans Supabase (${data.count || 0} ouvrages).` });
        await loadOverview();
      } else {
        setFlash({ kind: "err", text: "Échec de la synchronisation Supabase." });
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
          text: `Contenus formations synchronisés dans Supabase (${courseCount} parcours enrichi${courseCount > 1 ? "s" : ""}).`,
        });
      } else {
        setFlash({ kind: "err", text: "Échec de la synchronisation des contenus formations." });
      }
    } finally {
      setBookBusy(false);
    }
  }

  const filteredLeads = useMemo(() => {
    const leads = overview?.leads || [];
    return leads.filter((l) => (leadFilter === "all" ? true : l.status === leadFilter));
  }, [overview, leadFilter]);

  const filteredAccesses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = overview?.active_accesses || [];
    if (!q) return list;
    return list.filter(
      (a) =>
        a.email.toLowerCase().includes(q) ||
        a.item_title.toLowerCase().includes(q) ||
        a.item_slug.toLowerCase().includes(q)
    );
  }, [overview, searchQuery]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] p-8 text-center text-xs font-bold text-slate-500">
        Vérification de votre session administrateur...
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <main className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-8 shadow-[0_8px_30px_rgba(11,37,69,0.08)] space-y-4 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B2545] px-3 py-1 text-[11px] font-bold text-white">
            <LockKeyhole size={12} /> Administration Formation
          </span>
          <h1 className="text-2xl font-black text-[#0B2545]">Connexion KORYXA requise</h1>
          <p className="text-xs text-slate-500">
            Connecte-toi avec ton compte KORYXA habituel. L&apos;accès utilise la même autorisation sécurisée que l&apos;admin Histoires.
          </p>
          <Link
            href="/login?next=/admin/formation"
            className="block w-full rounded-full bg-[#00a86b] py-3 text-sm font-bold text-white hover:bg-[#008b58]"
          >
            Se connecter avec KORYXA
          </Link>
        </div>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-8 shadow-[0_8px_30px_rgba(11,37,69,0.08)] space-y-4 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-[11px] font-bold text-red-700">
            <LockKeyhole size={12} /> Accès refusé
          </span>
          <h1 className="text-2xl font-black text-[#0B2545]">Compte non autorisé</h1>
          <p className="text-xs text-slate-600">
            Le compte connecté (<strong>{adminEmail}</strong>) n&apos;est pas autorisé dans l&apos;administration KORYXA.
          </p>
          <Link
            href="/"
            className="inline-block rounded-full border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700 hover:border-[#00a86b]"
          >
            Retour sur formation.koryxa.fr
          </Link>
        </div>
      </main>
    );
  }

  const kpis = overview?.kpis;

  return (
    <main className="min-h-screen bg-[#F4F7FA] text-[#0B2545] p-3.5 sm:p-6 lg:p-8 pb-24 md:pb-12 font-sans">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* En-tête + Bascule Admin Formation / Admin Histoires */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center rounded-full bg-white p-1 shadow-[0_2px_10px_rgba(11,37,69,0.06)] border border-slate-200/70 gap-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B2545] px-4 py-1.5 text-xs font-extrabold text-white">
                <GraduationCap size={14} /> Admin Formation
              </span>
              <Link
                href="/admin/histoires"
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold text-slate-600 hover:bg-[#F4F7FA] hover:text-[#0B2545] transition"
              >
                <BookOpen size={14} /> Admin Histoires
              </Link>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadOverview}
                disabled={loading}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:border-[#00a86b] hover:text-[#008b58] transition disabled:opacity-50"
              >
                <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Actualiser
              </button>
              <KoryxaUserNav variant="desktop" />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#008b58]"
              >
                <ArrowLeft size={14} /> Voir le portail public formation.koryxa.fr
              </Link>
              <h1 className="mt-1 text-2xl sm:text-3xl font-black tracking-tight text-[#0B2545]">
                Pilotage Formation &amp; Livres
              </h1>
            </div>
            {kpis && (
              <span
                className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold ${
                  kpis.meta_capi_configured
                    ? "bg-emerald-50 border border-emerald-200 text-[#008b58]"
                    : "bg-amber-50 border border-amber-200 text-amber-800"
                }`}
              >
                <ShieldCheck size={13} />
                Meta CAPI : {kpis.meta_capi_configured ? `Actif (${kpis.meta_pixel_id})` : "Non configuré"}
              </span>
            )}
          </div>

          {/* 4 KPIs principaux */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-white p-4 shadow-[0_2px_12px_rgba(11,37,69,0.05)]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Revenus encaissés</p>
              <p className="mt-1.5 text-xl sm:text-2xl font-black text-[#0B2545]">
                {(kpis?.total_revenue_xof ?? 0).toLocaleString("fr-FR")} <span className="text-xs font-bold">FCFA</span>
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[#008b58]">
                {kpis?.paid_orders_count ?? 0} ventes payées
              </p>
            </div>

            <div className="rounded-2xl bg-white p-4 shadow-[0_2px_12px_rgba(11,37,69,0.05)]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Paniers abandonnés</p>
              <p className="mt-1.5 text-xl sm:text-2xl font-black text-amber-600">
                {kpis?.abandoned_leads_count ?? 0}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                À relancer sur WhatsApp
              </p>
            </div>

            <div className="rounded-2xl bg-white p-4 shadow-[0_2px_12px_rgba(11,37,69,0.05)]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Accès formations</p>
              <p className="mt-1.5 text-xl sm:text-2xl font-black text-[#0B2545]">
                {kpis?.active_course_enrollments ?? 0}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                Inscriptions actives
              </p>
            </div>

            <div className="rounded-2xl bg-white p-4 shadow-[0_2px_12px_rgba(11,37,69,0.05)]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Accès livres</p>
              <p className="mt-1.5 text-xl sm:text-2xl font-black text-[#0B2545]">
                {kpis?.active_book_entitlements ?? 0}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                Ouvrages débloqués
              </p>
            </div>
          </div>

          {/* 4 Onglets de travail */}
          <div className="flex items-center gap-1 overflow-x-auto rounded-2xl bg-white shadow-[0_2px_12px_rgba(11,37,69,0.06)] p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[
              { id: "leads", label: `Paniers abandonnés (${kpis?.abandoned_leads_count ?? 0})`, icon: MessageCircle },
              { id: "grant", label: "Activer un accès (+ CAPI)", icon: UserPlus },
              { id: "sales", label: `Ventes & Accès (${overview?.active_accesses.length ?? 0})`, icon: Users },
              { id: "books", label: `Livres & Tarifs (${overview?.books.length ?? 0})`, icon: ShoppingBag },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as typeof tab)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition whitespace-nowrap ${
                    tab === t.id
                      ? "bg-[#0B2545] text-white shadow-xs"
                      : "text-slate-600 hover:bg-[#F4F7FA] hover:text-[#0B2545]"
                  }`}
                >
                  <Icon size={14} /> {t.label}
                </button>
              );
            })}
          </div>
        </header>

        {flash && (
          <div
            className={`rounded-2xl border px-4 py-3 text-xs font-bold ${
              flash.kind === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            {flash.text}
          </div>
        )}

        {/* ONGLET 1 : Paniers abandonnés & Relance WhatsApp */}
        {tab === "leads" && (
          <section className="rounded-2xl bg-white p-4 sm:p-6 shadow-[0_2px_14px_rgba(11,37,69,0.06)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B2545]">
                  Tentatives de paiement &amp; relance WhatsApp
                </h2>
                <p className="text-xs text-slate-500">
                  Chaque personne qui renseigne son numéro Mobile Money sur <code>/checkout</code> apparaît ici avec sa source publicitaire (UTM).
                </p>
              </div>
              <div className="inline-flex rounded-full bg-[#F4F7FA] p-1 gap-1">
                {(
                  [
                    { id: "initiated", label: "À relancer" },
                    { id: "paid", label: "Payés" },
                    { id: "all", label: "Tous" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLeadFilter(f.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      leadFilter === f.id ? "bg-[#0B2545] text-white" : "text-slate-600 hover:text-[#0B2545]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredLeads.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center">
                <p className="text-sm font-bold text-[#0B2545]">Aucune tentative dans ce filtre pour le moment.</p>
                <p className="mt-1 text-xs text-slate-500">
                  Dès qu&apos;un visiteur lancera un paiement sur <code>/checkout</code>, sa fiche apparaîtra ici en temps réel avec son bouton WhatsApp.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredLeads.map((lead) => (
                  <div
                    key={lead.purchase_attempt_id}
                    className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                            lead.status === "paid"
                              ? "bg-emerald-100 text-[#008b58]"
                              : lead.status === "failed"
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {lead.status === "paid" ? "Payé" : lead.status === "failed" ? "Échoué" : "Abandonné"}
                        </span>
                        <span className="text-sm font-extrabold text-[#0B2545]">
                          {lead.customer_name || "Client sans nom"}
                        </span>
                        {lead.customer_phone && (
                          <span className="text-xs font-bold text-[#008b58]">{lead.customer_phone}</span>
                        )}
                      </div>

                      <p className="text-xs font-bold text-slate-700">
                        {lead.product_title || lead.item_slug} ·{" "}
                        <span className="text-[#0B2545]">{lead.amount.toLocaleString("fr-FR")} FCFA</span>
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        {lead.learner_email && <span>{lead.learner_email}</span>}
                        <span>{formatDateTime(lead.created_at)}</span>
                        {(lead.utm_source || lead.utm_campaign) && (
                          <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 font-semibold text-slate-700">
                            Pub : {[lead.utm_source, lead.utm_campaign].filter(Boolean).join(" / ")}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {lead.whatsapp_recovery_url && lead.status !== "paid" && (
                        <a
                          href={lead.whatsapp_recovery_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#00a86b] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#008b58] transition"
                        >
                          <MessageCircle size={13} /> Relancer WhatsApp →
                        </a>
                      )}
                      {lead.status !== "paid" && lead.learner_email && (
                        <button
                          type="button"
                          onClick={() => {
                            const t = lead.item_type === "book" ? "book" : lead.item_type === "pack" ? "pack" : "course";
                            setGrantType(t);
                            setGrantSlug(lead.item_slug);
                            setGrantEmail(lead.learner_email || "");
                            setGrantName(lead.customer_name || "");
                            setGrantPhone(lead.customer_phone || "");
                            setGrantAmount(String(lead.amount || 0));
                            setTab("grant");
                          }}
                          className="inline-flex h-9 items-center justify-center rounded-full border border-slate-200 bg-white px-3.5 text-xs font-bold text-[#0B2545] hover:border-[#0B2545] transition"
                        >
                          Activer manuellement
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ONGLET 2 : Activation manuelle (+ remontée Meta CAPI) */}
        {tab === "grant" && (
          <section className="rounded-2xl bg-white p-5 sm:p-6 shadow-[0_2px_14px_rgba(11,37,69,0.06)] max-w-2xl space-y-5">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2545]">
                Activer un accès manuel (WhatsApp / Europe / Virement)
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Débloque instantanément une formation, un pack ou un livre sur le compte client et remonte la vente à Meta Conversions API.
              </p>
            </div>

            <form onSubmit={submitManualGrant} className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "course", label: "Formation (8)" },
                    { id: "pack", label: "Pack -50% (3)" },
                    { id: "book", label: "Livre (2)" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleGrantTypeChange(t.id)}
                    className={`h-10 rounded-xl text-xs font-extrabold transition border ${
                      grantType === t.id
                        ? "border-[#0B2545] bg-[#0B2545] text-white"
                        : "border-slate-200 bg-[#F4F7FA] text-slate-700 hover:border-[#0B2545]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <label className="block space-y-1.5 text-xs font-bold text-slate-700">
                Produit à débloquer
                <select
                  value={grantSlug}
                  onChange={(e) => handleGrantSlugChange(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-xs sm:text-sm font-bold text-[#0B2545]"
                >
                  {GRANT_CATALOG[grantType].map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.label} — {item.price.toLocaleString("fr-FR")} FCFA
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1.5 text-xs font-bold text-slate-700">
                  Email du client *
                  <input
                    type="email"
                    required
                    value={grantEmail}
                    onChange={(e) => setGrantEmail(e.target.value)}
                    placeholder="client@gmail.com"
                    className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0B2545]"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-bold text-slate-700">
                  Montant encaissé (FCFA)
                  <input
                    type="number"
                    min={0}
                    value={grantAmount}
                    onChange={(e) => setGrantAmount(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-bold text-[#0B2545]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1.5 text-xs font-bold text-slate-700">
                  Nom complet (optionnel, booste Meta CAPI)
                  <input
                    type="text"
                    value={grantName}
                    onChange={(e) => setGrantName(e.target.value)}
                    placeholder="Ex: Théodora Lawson"
                    className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0B2545]"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-bold text-slate-700">
                  Téléphone WhatsApp (optionnel, booste Meta CAPI)
                  <input
                    type="tel"
                    value={grantPhone}
                    onChange={(e) => setGrantPhone(e.target.value)}
                    placeholder="Ex: +336... ou +22890..."
                    className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0B2545]"
                  />
                </label>
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={grantSendCapi}
                  onChange={(e) => setGrantSendCapi(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#00a86b]"
                />
                <span className="text-xs leading-relaxed text-[#0B2545]">
                  <strong>Remonter cette vente (`Purchase`) à Meta Conversions API</strong> — recommandé pour que l&apos;algorithme Meta apprenne aussi de tes ventes WhatsApp / Europe.
                </span>
              </label>

              <button
                type="submit"
                disabled={grantBusy}
                className="inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#00a86b] px-6 text-sm font-extrabold text-white shadow-xs hover:bg-[#008b58] transition disabled:opacity-60"
              >
                <CheckCircle2 size={16} />
                {grantBusy ? "Activation en cours..." : "Activer l’accès maintenant"}
              </button>
            </form>
          </section>
        )}

        {/* ONGLET 3 : Ventes & Accès actifs */}
        {tab === "sales" && (
          <section className="space-y-4">
            <div className="rounded-2xl bg-white p-4 sm:p-6 shadow-[0_2px_14px_rgba(11,37,69,0.06)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0B2545]">
                    Accès actifs ({filteredAccesses.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Formations et livres actuellement débloqués dans les espaces clients.
                  </p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher un email ou produit..."
                    className="h-9 w-full rounded-full border border-slate-200 bg-[#F4F7FA] pl-9 pr-4 text-xs text-[#0B2545]"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 pr-3">Client</th>
                      <th className="py-2.5 pr-3">Type</th>
                      <th className="py-2.5 pr-3">Produit</th>
                      <th className="py-2.5 pr-3">Source</th>
                      <th className="py-2.5">Activé le</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAccesses.map((acc) => (
                      <tr key={`${acc.item_type}-${acc.id}`} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 pr-3 font-bold text-[#0B2545]">{acc.email || "—"}</td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                              acc.item_type === "book"
                                ? "bg-indigo-50 text-indigo-700"
                                : "bg-emerald-50 text-[#008b58]"
                            }`}
                          >
                            {acc.item_type === "book" ? "Livre" : "Formation"}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-slate-700">{acc.item_title}</td>
                        <td className="py-2.5 pr-3 text-slate-500">{acc.access_source}</td>
                        <td className="py-2.5 text-slate-500 whitespace-nowrap">{formatDateTime(acc.granted_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Historique des commandes payées */}
            <div className="rounded-2xl bg-white p-4 sm:p-6 shadow-[0_2px_14px_rgba(11,37,69,0.06)] space-y-3">
              <div className="flex items-center gap-2">
                <CreditCard size={16} className="text-[#008b58]" />
                <h3 className="text-sm sm:text-base font-extrabold text-[#0B2545]">
                  Dernières commandes ({overview?.orders.length ?? 0})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      <th className="py-2 pr-3">Client</th>
                      <th className="py-2 pr-3">Produit</th>
                      <th className="py-2 pr-3">Montant</th>
                      <th className="py-2 pr-3">Statut</th>
                      <th className="py-2">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(overview?.orders || []).slice(0, 40).map((ord) => (
                      <tr key={`${ord.item_type}-${ord.id}`} className="hover:bg-[#F8FAFC]">
                        <td className="py-2 pr-3 font-bold text-[#0B2545]">{ord.learner_email || "—"}</td>
                        <td className="py-2 pr-3 text-slate-700">{ord.item_title}</td>
                        <td className="py-2 pr-3 font-extrabold text-[#0B2545] whitespace-nowrap">
                          {Number(ord.amount || 0).toLocaleString("fr-FR")} {ord.currency}
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                              ord.status === "paid"
                                ? "bg-emerald-50 text-[#008b58]"
                                : ord.status === "failed"
                                ? "bg-red-50 text-red-700"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {ord.status}
                          </span>
                        </td>
                        <td className="py-2 text-slate-500 whitespace-nowrap">
                          {formatDateTime(ord.paid_at || ord.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ONGLET 4 : Livres & Tarifs */}
        {tab === "books" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B2545]">
                  Gestion des ouvrages &amp; prix de lancement
                </h2>
                <p className="text-xs text-slate-500">
                  Modifie tes prix de lancement ou dates sans toucher au code, et resynchronise Supabase en 1 clic.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={triggerCoursesSync}
                  disabled={bookBusy}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-extrabold text-[#0B2545] hover:border-[#00a86b] hover:text-[#008b58] transition disabled:opacity-50"
                >
                  <RefreshCw size={13} className={bookBusy ? "animate-spin" : ""} /> Synchroniser les formations
                </button>
                <button
                  type="button"
                  onClick={triggerBooksSync}
                  disabled={bookBusy}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0B2545] px-4 text-xs font-extrabold text-white hover:bg-[#00a86b] transition disabled:opacity-50"
                >
                  <RefreshCw size={13} className={bookBusy ? "animate-spin" : ""} /> Synchroniser les livres
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(overview?.books || []).map((book) => {
                const isEditing = editingBookSlug === book.slug;
                return (
                  <div
                    key={book.slug}
                    className="rounded-2xl bg-white p-4 sm:p-5 shadow-[0_2px_14px_rgba(11,37,69,0.06)] flex flex-col gap-4"
                  >
                    <div className="flex gap-4">
                      <img
                        src={book.cover_url}
                        alt={book.title}
                        className="h-28 w-auto rounded-lg border border-slate-200 object-contain shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-[#008b58]">
                          {book.pricing.is_launch_active ? "Prix lancement actif" : "Tarif normal"}
                        </span>
                        <h3 className="text-sm sm:text-base font-extrabold text-[#0B2545] leading-snug">
                          {book.title}
                        </h3>
                        <p className="text-xs font-black text-[#0B2545]">
                          Actuel : {book.pricing.current_price.toLocaleString("fr-FR")} FCFA{" "}
                          <span className="text-slate-400 line-through font-bold">
                            {book.pricing.regular_price.toLocaleString("fr-FR")} F
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Fin lancement : {book.pricing.launch_ends_at.slice(0, 10)}
                        </p>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="space-y-3 border-t border-slate-100 pt-3">
                        <div className="grid grid-cols-2 gap-2.5">
                          <label className="text-[11px] font-bold text-slate-600 space-y-1">
                            Prix lancement (FCFA)
                            <input
                              type="number"
                              value={editLaunchPrice}
                              onChange={(e) => setEditLaunchPrice(e.target.value)}
                              className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs font-bold text-[#0B2545]"
                            />
                          </label>
                          <label className="text-[11px] font-bold text-slate-600 space-y-1">
                            Prix normal (FCFA)
                            <input
                              type="number"
                              value={editRegularPrice}
                              onChange={(e) => setEditRegularPrice(e.target.value)}
                              className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs font-bold text-[#0B2545]"
                            />
                          </label>
                        </div>
                        <label className="block text-[11px] font-bold text-slate-600 space-y-1">
                          Date de fin du prix lancement
                          <input
                            type="date"
                            value={editLaunchEndsAt}
                            onChange={(e) => setEditLaunchEndsAt(e.target.value)}
                            className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs font-bold text-[#0B2545]"
                          />
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => saveBookPricing(book.slug)}
                            disabled={bookBusy}
                            className="inline-flex h-9 items-center justify-center rounded-full bg-[#00a86b] px-4 text-xs font-extrabold text-white hover:bg-[#008b58]"
                          >
                            Enregistrer
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingBookSlug(null)}
                            className="inline-flex h-9 items-center justify-center rounded-full border border-slate-200 px-4 text-xs font-bold text-slate-600"
                          >
                            Annuler
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          onClick={() => startEditBook(book)}
                          className="inline-flex h-9 items-center justify-center rounded-full border border-slate-200 px-4 text-xs font-bold text-[#0B2545] hover:border-[#0B2545] transition"
                        >
                          Modifier prix / date
                        </button>
                        <Link
                          href={`/livres/${encodeURIComponent(book.slug)}`}
                          target="_blank"
                          className="inline-flex h-9 items-center justify-center rounded-full bg-[#F4F7FA] px-4 text-xs font-bold text-slate-700 hover:text-[#008b58] transition"
                        >
                          Voir la fiche →
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
