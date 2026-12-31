"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Archive,
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileUp,
  Flame,
  GraduationCap,
  LockKeyhole,
  Menu,
  PenLine,
  RefreshCw,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { FORMAT_LABELS, THEME_LABELS, TONE_LABELS } from "@/lib/storiesApi";
import KoryxaUserNav from "@/components/auth/KoryxaUserNav";

type AdminStory = {
  id: string;
  version: number;
  title: string;
  hook: string;
  primary_theme: string;
  primary_tone: string;
  narrative_format: string;
  editorial_status: "draft" | "published" | "archived";
  is_featured: boolean;
  word_count: number;
  reading_time_minutes: number;
  imported_at: string;
  published_at: string | null;
  provenance: Record<string, unknown>;
  plot_signature: string;
  internal_summary: string;
  similarity_warnings: { message: string }[];
  is_demo: boolean;
};

type AnalyticsData = {
  include_demo: boolean;
  definitions: Record<string, string>;
  summary: {
    sessions_count: number;
    returning_sessions_count: number;
    stories_opened: number;
    readings_started: number;
    readings_completed: number;
    completion_rate: { numerator: number; denominator: number; rate: number | null };
    active_reading_seconds_total: number;
    avg_active_reading_seconds: number | null;
    likes?: number;
    dislikes?: number;
    like_rate?: { numerator: number; denominator: number; rate: number | null };
    next_episode_requests?: number;
    next_episode_clicks?: number;
    push_subscribers_active?: number | null;
    app_installations?: number;
    shares_initiated: number;
    links_copied: number;
    suggestion_clicks: number;
    free_course_clicks: number;
    free_course_starts: number;
    free_course_click_rate: { numerator: number; denominator: number; rate: number | null };
  };
  funnel?: {
    started: number;
    p25: number;
    p50: number;
    p75: number;
    completed: number;
  };
  by_source?: Array<{ source: string; starts: number }>;
  by_story: Array<{
    story_id: string;
    title: string;
    primary_theme: string;
    narrative_format: string;
    editorial_status: string;
    opens: number;
    starts: number;
    completions: number;
    avg_reading_seconds?: number | null;
    likes?: number;
    dislikes?: number;
    next_episode_requests?: number;
    shares_initiated: number;
    free_course_clicks: number;
    completion_rate: { numerator: number; denominator: number; rate: number | null };
  }>;
  by_theme: Array<{ key: string; stories_count: number; starts: number; completions: number; shares_initiated: number; completion_rate: { numerator: number; denominator: number; rate: number | null } }>;
  by_format: Array<{ key: string; stories_count: number; starts: number; completions: number; shares_initiated: number; completion_rate: { numerator: number; denominator: number; rate: number | null } }>;
};

function formatRate(r?: { numerator: number; denominator: number; rate: number | null } | null) {
  if (!r || r.denominator === 0 || r.rate === null) return `— (0/0)`;
  return `${r.rate}% (${r.numerator}/${r.denominator})`;
}

function formatDuration(seconds?: number | null) {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) return "—";
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
}

const SOURCE_LABELS: Record<string, string> = {
  direct: "Lien direct / WhatsApp",
  stories_discovery: "Catalogue Histoires",
  catalog_list: "Catalogue Histoires",
  featured_banner: "Bannière À la une",
  series_list: "Page Série",
  series_resume: "Reprise Série",
  next_episode: "Épisode suivant",
  story_suggestion: "Suggestion fin de lecture",
  push_notification: "Notification Push",
};

export default function AdminHistoiresPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  const [tab, setTab] = useState<"catalog" | "write" | "studio" | "import" | "analytics">("catalog");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState("");
  const [stories, setStories] = useState<AdminStory[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [includeDemoAnalytics, setIncludeDemoAnalytics] = useState(false);

  const [manualTitle, setManualTitle] = useState("");
  const [manualHook, setManualHook] = useState("");
  const [manualBody, setManualBody] = useState("");
  const [manualTheme, setManualTheme] = useState("couple");
  const [manualTone, setManualTone] = useState("humor");
  const [manualStyle, setManualStyle] = useState<"linear" | "narrative_dialogue" | "chat">("linear");
  const [manualSetting, setManualSetting] = useState("");
  const [manualIsSeries, setManualIsSeries] = useState(false);
  const [manualSeriesId, setManualSeriesId] = useState("");
  const [manualNewSeriesTitle, setManualNewSeriesTitle] = useState("");
  const [manualNewSeriesPremise, setManualNewSeriesPremise] = useState("");
  const [manualEpisodeNumber, setManualEpisodeNumber] = useState("");
  const [adminSeriesList, setAdminSeriesList] = useState<
    Array<{ id: string; title: string; episodes_count: number; max_episode_number: number }>
  >([]);
  const [manualBusy, setManualBusy] = useState(false);

  const [providersStatus, setProvidersStatus] = useState<{
    generation_enabled: boolean;
    daily_limit: number;
    fallback_order: string[];
    providers: Array<{ name: string; configured: boolean; model: string }>;
  } | null>(null);
  const [genTheme, setGenTheme] = useState("couple");
  const [genTone, setGenTone] = useState("humor");
  const [genFormat, setGenFormat] = useState<"linear" | "narrative_dialogue" | "dialogue" | "chat">("linear");
  const [genInstruction, setGenInstruction] = useState("");
  const [genProvider, setGenProvider] = useState("");
  const [studioBusy, setStudioBusy] = useState(false);
  const [studioMessage, setStudioMessage] = useState<string>("");
  const [spicingStoryId, setSpicingStoryId] = useState<string | null>(null);
  const [notifyingStoryId, setNotifyingStoryId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "draft" | "published">("all");

  const [jsonInput, setJsonInput] = useState("");
  const [allowUpgrade, setAllowUpgrade] = useState(false);
  const [importDemoFlag, setImportDemoFlag] = useState(false);
  const [importResult, setImportResult] = useState<Record<string, unknown> | null>(null);
  const [importError, setImportError] = useState("");
  const [busy, setBusy] = useState(false);

  const [editing, setEditing] = useState<AdminStory | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editHook, setEditHook] = useState("");
  const [previewStory, setPreviewStory] = useState<{
    id: string;
    title: string;
    hook: string;
    setting: string;
    narrative_format: string;
    editorial_status: string;
    characters: Array<{ id: string; name: string; role: string }>;
    content_blocks: Array<{ type: string; speaker_id: string | null; text: string }>;
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  async function openPreview(storyId: string) {
    setPreviewLoading(true);
    try {
      const res = await fetch(`/api/admin/stories/stories/${encodeURIComponent(storyId)}`, { cache: "no-store" });
      if (res.ok) {
        setPreviewStory(await res.json());
      }
    } finally {
      setPreviewLoading(false);
    }
  }

  const loadStories = useCallback(async () => {
    const res = await fetch("/api/admin/stories/stories", { cache: "no-store" });
    if (res.status === 401) {
      setAdminEmail(null);
      return;
    }
    if (res.ok) {
      const data = await res.json();
      setStories(data.items || []);
      setLastUpdated(
        new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
      );
    }
  }, []);

  const loadAnalytics = useCallback(async (incDemo: boolean) => {
    const res = await fetch(`/api/admin/stories/analytics?include_demo=${incDemo ? "true" : "false"}`, {
      cache: "no-store",
    });
    if (res.ok) {
      setAnalytics(await res.json());
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/stories-session", { cache: "no-store" })
      .then(async (res) => {
        if (res.ok) {
          const d = await res.json();
          setLoggedIn(Boolean(d?.logged_in));
          setAuthorized(Boolean(d?.authorized));
          setAdminEmail(d?.email || null);
          if (d?.logged_in && d?.authorized && d?.email) {
            await loadStories();
          }
        }
      })
      .finally(() => setAuthChecked(true));
  }, [loadStories]);

  const loadProvidersStatus = useCallback(async () => {
    const res = await fetch("/api/admin/stories/generation-providers", { cache: "no-store" });
    if (res.ok) {
      setProvidersStatus(await res.json());
    }
  }, []);

  const loadAdminSeries = useCallback(async () => {
    const res = await fetch("/api/admin/stories/series", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setAdminSeriesList(data.items || []);
    }
  }, []);

  useEffect(() => {
    if (authorized && tab === "analytics") {
      loadAnalytics(includeDemoAnalytics);
    }
    if (authorized && tab === "studio") {
      loadProvidersStatus();
    }
    if (authorized && tab === "write") {
      loadAdminSeries();
    }
  }, [authorized, tab, includeDemoAnalytics, loadAnalytics, loadProvidersStatus, loadAdminSeries]);

  async function handleNotifyStory(id: string) {
    setNotifyingStoryId(id);
    try {
      const res = await fetch(`/api/admin/stories/stories/${encodeURIComponent(id)}/notify`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data?.detail || "Impossible d'envoyer la notification.");
      } else {
        alert(`Notification envoyée à ${data?.sent ?? 0} abonné(s) actif(s) !`);
      }
    } finally {
      setNotifyingStoryId(null);
    }
  }

  async function handleImport(dryRun: boolean) {
    setImportError("");
    setImportResult(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonInput);
    } catch {
      setImportError("JSON invalide : vérifiez la syntaxe du fichier.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/stories/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          envelope: parsed,
          dry_run: dryRun,
          allow_version_upgrade: allowUpgrade,
          is_demo: importDemoFlag,
        }),
      });
      const data = await res.json().catch(() => ({ detail: "Erreur serveur" }));
      if (!res.ok) {
        setImportError(typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail));
      } else {
        setImportResult(data);
        if (!dryRun && data.success) {
          await loadStories();
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(storyId: string, editorial_status: "draft" | "published" | "archived") {
    await fetch(`/api/admin/stories/stories/${encodeURIComponent(storyId)}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ editorial_status }),
    });
    await loadStories();
  }

  async function bulkUpdateStatus(editorial_status: "published" | "draft") {
    setBulkBusy(true);
    setStudioMessage("");
    try {
      const res = await fetch("/api/admin/stories/stories/bulk-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          editorial_status,
          from_status: editorial_status === "published" ? "draft" : "published",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStudioMessage(
          editorial_status === "published"
            ? `${data.updated_count || 0} histoires publiées d'un coup !`
            : `${data.updated_count || 0} histoires repassées en brouillon.`
        );
        await loadStories();
      } else {
        setStudioMessage(`Erreur action groupée : ${data.detail || "échec"}`);
      }
    } finally {
      setBulkBusy(false);
    }
  }

  async function toggleFeatured(story: AdminStory) {
    await fetch(`/api/admin/stories/stories/${encodeURIComponent(story.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_featured: !story.is_featured }),
    });
    await loadStories();
  }

  async function handleSpiceUp(storyId: string) {
    setSpicingStoryId(storyId);
    setStudioMessage("");
    try {
      const res = await fetch(`/api/admin/stories/stories/${encodeURIComponent(storyId)}/spice-up`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ humor_style: "everyday_african" }),
      });
      const data = await res.json().catch(() => ({ detail: "Erreur serveur" }));
      if (!res.ok) {
        setStudioMessage(`Erreur pimentage : ${typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail)}`);
      } else {
        setStudioMessage(
          `Histoire ${storyId} pimentée (v${data.story?.version}) via ${data.provider_used} (${data.model_used}) — repassée en brouillon pour relecture.`
        );
        await loadStories();
      }
    } finally {
      setSpicingStoryId(null);
    }
  }

  async function handleDeleteStory(storyId: string) {
    if (!window.confirm(`Supprimer définitivement l'histoire ${storyId} ?`)) return;
    const res = await fetch(`/api/admin/stories/stories/${encodeURIComponent(storyId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setStudioMessage(`Histoire ${storyId} supprimée.`);
      await loadStories();
    }
  }

  async function handleResetCatalogue() {
    if (!window.confirm("Remettre tout le catalogue d'histoires à zéro (0) ? Cette action supprime toutes les histoires enregistrées.")) {
      return;
    }
    setBulkBusy(true);
    setStudioMessage("");
    try {
      const res = await fetch("/api/admin/stories/stories/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStudioMessage(`Catalogue remis à zéro (${data.deleted_count || 0} histoires supprimées).`);
        await loadStories();
      } else {
        setStudioMessage(`Erreur remise à zéro : ${data.detail || "échec"}`);
      }
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleSaveManualStory(publishNow: boolean) {
    if (!manualTitle.trim() || manualBody.trim().length < 20) {
      setStudioMessage("Ajoute un titre et au moins quelques phrases pour ton histoire.");
      return;
    }
    setManualBusy(true);
    setStudioMessage("");
    try {
      const res = await fetch("/api/admin/stories/stories/create-manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: manualTitle.trim(),
          hook: manualHook.trim() || null,
          body_text: manualBody.trim(),
          primary_theme: manualTheme,
          primary_tone: manualTone,
          writing_style: manualStyle,
          setting: manualSetting.trim(),
          publish_now: publishNow,
          is_series_episode: manualIsSeries,
          series_id: manualIsSeries && manualSeriesId ? manualSeriesId : null,
          new_series_title: manualIsSeries && !manualSeriesId ? manualNewSeriesTitle.trim() || null : null,
          new_series_premise: manualIsSeries && !manualSeriesId ? manualNewSeriesPremise.trim() : "",
          episode_number: manualIsSeries && manualEpisodeNumber ? Number(manualEpisodeNumber) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStudioMessage(
          publishNow
            ? `Histoire « ${manualTitle.trim()} » enregistrée et publiée immédiatement !`
            : `Histoire « ${manualTitle.trim()} » enregistrée en brouillon !`
        );
        setManualTitle("");
        setManualHook("");
        setManualBody("");
        setManualSetting("");
        setManualEpisodeNumber("");
        await loadStories();
        await loadAdminSeries();
        setTab("catalog");
      } else {
        setStudioMessage(`Erreur enregistrement : ${typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail)}`);
      }
    } finally {
      setManualBusy(false);
    }
  }

  async function handleGenerateStory(e: React.FormEvent) {
    e.preventDefault();
    setStudioBusy(true);
    setStudioMessage("");
    try {
      const res = await fetch("/api/admin/stories/generation-jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theme: genTheme,
          tone: genTone,
          narrative_format: genFormat === "linear" ? "narrative_dialogue" : genFormat,
          writing_style: genFormat === "linear" ? "linear" : "standard",
          idempotency_key: `admin-gen-${Date.now()}`,
          custom_instruction: genInstruction.trim() || null,
          preferred_provider: genProvider || null,
        }),
      });
      const data = await res.json().catch(() => ({ detail: "Erreur serveur" }));
      if (!res.ok) {
        setStudioMessage(`Erreur génération : ${typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail)}`);
      } else if (data.job?.status === "draft_saved") {
        setStudioMessage(
          `Nouvelle histoire ${data.job.generated_story_id} générée en brouillon via ${data.job.provider_name} (${data.job.model_name}) !`
        );
        setGenInstruction("");
        await loadStories();
      } else {
        setStudioMessage(`Statut job : ${data.job?.status} — ${data.job?.error_message || ""}`);
      }
    } finally {
      setStudioBusy(false);
    }
  }

  async function saveEdit() {
    if (!editing) return;
    await fetch(`/api/admin/stories/stories/${encodeURIComponent(editing.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: editTitle, hook: editHook }),
    });
    setEditing(null);
    await loadStories();
  }

  async function handleRefreshAll() {
    setRefreshing(true);
    try {
      await loadStories();
      if (tab === "analytics") await loadAnalytics(includeDemoAnalytics);
      if (tab === "studio") await loadProvidersStatus();
      if (tab === "write") await loadAdminSeries();
    } finally {
      setRefreshing(false);
    }
  }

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
                ? `Le compte ${adminEmail || ""} n'est pas autorisé à accéder au pilotage Histoires.`
                : "Connectez-vous avec votre compte administrateur KORYXA pour accéder au studio Histoires."}
            </p>
          </div>
          <div className="flex flex-col items-center gap-3 pt-1">
            {!loggedIn && <KoryxaUserNav />}
            <a
              href="https://stories.koryxa.fr"
              className="text-xs font-semibold text-slate-500 hover:text-[#0B2545] transition"
            >
              ← Retour sur stories.koryxa.fr
            </a>
          </div>
        </div>
      </div>
    );
  }

  const draftStoriesCount = stories.filter((s) => s.editorial_status === "draft").length;
  const publishedStoriesCount = stories.filter((s) => s.editorial_status === "published").length;

  const navItems: Array<{
    id: typeof tab;
    label: string;
    icon: typeof BookOpen;
    badge?: number | string;
  }> = [
    { id: "catalog", label: "Catalogue", icon: BookOpen, badge: stories.length || undefined },
    { id: "write", label: "Écrire / Coller", icon: PenLine },
    { id: "studio", label: "Studio Humour", icon: Flame },
    { id: "import", label: "Import JSON", icon: Upload },
    { id: "analytics", label: "Pilotage", icon: BarChart3 },
  ];

  const sectionMeta: Record<typeof tab, { title: string; subtitle: string }> = {
    catalog: {
      title: "Catalogue Histoires",
      subtitle: "Gérez vos brouillons, publications, mises en avant et notifications lecteurs.",
    },
    write: {
      title: "Écrire ou coller une histoire",
      subtitle: "Publiez un épisode ou une histoire complète directement dans KORYXA Stories.",
    },
    studio: {
      title: "Studio Humour",
      subtitle: "Générez de nouveaux brouillons éditoriaux et ajustez vos thèmes et formats.",
    },
    import: {
      title: "Import JSON",
      subtitle: "Importez des lots d'histoires structurés avec pré-validation avant mise en ligne.",
    },
    analytics: {
      title: "Pilotage & Audience",
      subtitle: "Lectures, taux de complétion, rétention, partages et conversions vers les formations.",
    },
  };

  const renderSidebar = (onClose?: () => void) => (
    <div className="flex h-full flex-col bg-white">
      {/* Brand header — identique à Admin Formation */}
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

      {/* Switcher Plateforme : Formation | Histoires — identique à Admin Formation */}
      <div className="px-4 pt-4 pb-2">
        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <Link
            href="/admin/formation"
            onClick={onClose}
            className="flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-slate-500 hover:text-[#0B2545] transition"
          >
            <GraduationCap size={13} />
            Formation
          </Link>
          <span className="flex items-center justify-center gap-1.5 rounded-lg bg-white py-1.5 text-[#0B2545] shadow-2xs">
            <BookOpen size={13} className="text-[#008b58]" />
            Histoires
          </span>
        </div>
      </div>

      {/* Navigation verticale Histoires */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Studio Histoires
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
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
                    active ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Pied de sidebar : Santé catalogue Histoires + Compte admin + App publique */}
      <div className="border-t border-slate-200/80 p-4 space-y-3">
        <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-500">Histoires publiées</span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#008b58] tabular-nums">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00a86b]" />
              {publishedStoriesCount} en ligne
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-500">Brouillons</span>
            <span className="font-semibold text-[#0B2545] tabular-nums">{draftStoriesCount} en attente</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="font-semibold text-[#0B2545] truncate">Administrateur</p>
            <p className="text-[11px] text-slate-500 truncate">{adminEmail}</p>
          </div>
          <a
            href="https://stories.koryxa.fr"
            target="_blank"
            rel="noopener noreferrer"
            title="Ouvrir stories.koryxa.fr"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-[#0B2545] hover:text-[#0B2545] transition"
          >
            <ExternalLink size={14} />
          </a>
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
        {/* Topbar sobre et propre — identique à Admin Formation */}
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
                  {sectionMeta[tab].title}
                </h1>
                <p className="hidden sm:block text-xs text-slate-500 truncate">
                  {sectionMeta[tab].subtitle}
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
                onClick={handleRefreshAll}
                disabled={refreshing}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition disabled:opacity-50"
              >
                <RefreshCw size={13} className={refreshing ? "animate-spin text-[#00a86b]" : ""} />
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
          {studioMessage && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-[#008b58]">
              <span>{studioMessage}</span>
              <button
                type="button"
                onClick={() => setStudioMessage("")}
                className="rounded-md p-1 opacity-70 hover:opacity-100"
              >
                <X size={14} />
              </button>
            </div>
          )}

        {/* TAB 1 : CATALOGUE */}
        {tab === "catalog" && (
          <section className="space-y-3">
            {stories.length > 0 && (() => {
              const draftCount = stories.filter((s) => s.editorial_status === "draft").length;
              const pubCount = stories.filter((s) => s.editorial_status === "published").length;
              return (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setStatusFilter("all")}
                      className={`rounded-lg px-3 py-1.5 ${statusFilter === "all" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}
                    >
                      Toutes ({stories.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusFilter("draft")}
                      className={`rounded-lg px-3 py-1.5 ${statusFilter === "draft" ? "bg-amber-600 text-white" : "bg-amber-50 text-amber-800"}`}
                    >
                      Brouillons ({draftCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusFilter("published")}
                      className={`rounded-lg px-3 py-1.5 ${statusFilter === "published" ? "bg-[#00a86b] text-white" : "bg-emerald-50 text-[#008b58]"}`}
                    >
                      Publiées ({pubCount})
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {draftCount > 0 && (
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => bulkUpdateStatus("published")}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#00a86b] px-4 py-2 text-xs font-bold text-white hover:bg-[#008b58] disabled:opacity-50"
                      >
                        <CheckCircle2 size={14} /> {bulkBusy ? "Publication..." : `Tout publier (${draftCount})`}
                      </button>
                    )}
                    {pubCount > 0 && (
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => bulkUpdateStatus("draft")}
                        className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                      >
                        Tout dépublier
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={handleResetCatalogue}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      <Trash2 size={13} /> Remettre à 0
                    </button>
                  </div>
                </div>
              );
            })()}
            {stories.length === 0 ? (
              <div className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-xs text-slate-500">
                Aucune histoire enregistrée. Utilisez l&apos;onglet « Import JSON » pour charger un lot Gemini.
              </div>
            ) : (
              stories
                .filter((s) => (statusFilter === "all" ? true : s.editorial_status === statusFilter))
                .map((s) => (
                <div key={s.id} className="rounded-2xl bg-white p-4 sm:p-5 shadow-[0_2px_14px_rgba(11,37,69,0.06)]">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                        <span className="rounded-md bg-[#F4F7FA] px-2 py-0.5 text-slate-700">{s.id} · v{s.version}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 uppercase ${
                            s.editorial_status === "published"
                              ? "bg-emerald-100 text-[#008b58]"
                              : s.editorial_status === "archived"
                              ? "bg-slate-200 text-slate-600"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {s.editorial_status}
                        </span>
                        <span className="text-slate-500">
                          {THEME_LABELS[s.primary_theme]} · {TONE_LABELS[s.primary_tone]} · {FORMAT_LABELS[s.narrative_format]} · {s.word_count} mots ({s.reading_time_minutes} min)
                        </span>
                        {s.is_demo && <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-700">DÉMO</span>}
                      </div>
                      <h2 className="mt-2 text-base sm:text-lg font-extrabold text-[#0B2545]">{s.title}</h2>
                      <p className="mt-1 text-xs text-slate-600">{s.hook}</p>
                      <details className="mt-2 text-[11px] text-slate-400">
                        <summary className="cursor-pointer font-semibold hover:text-slate-600">
                          Infos internes · Source : {String(s.provenance?.batch_id || s.provenance?.source || "—")}
                        </summary>
                        <p className="mt-1 break-words">{s.plot_signature || "—"}</p>
                      </details>
                      {s.similarity_warnings?.length > 0 && (
                        <p className="mt-1 text-[11px] font-bold text-amber-700">
                          ⚠️ {s.similarity_warnings.map((w) => w.message).join(" | ")}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={previewLoading}
                        onClick={() => openPreview(s.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-[#00a86b]"
                      >
                        <Eye size={13} /> Lire
                      </button>
                      {s.editorial_status !== "published" ? (
                        <button
                          type="button"
                          onClick={() => updateStatus(s.id, "published")}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#00a86b] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#008b58]"
                        >
                          <CheckCircle2 size={13} /> Publier
                        </button>
                      ) : (
                        <>
                          <a
                            href={`https://stories.koryxa.fr/lire/${encodeURIComponent(s.id)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#00a86b]"
                          >
                            <Eye size={13} /> Voir
                          </a>
                          <button
                            type="button"
                            onClick={() => updateStatus(s.id, "draft")}
                            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800"
                          >
                            Dépublier
                          </button>
                          <button
                            type="button"
                            disabled={notifyingStoryId === s.id}
                            onClick={() => handleNotifyStory(s.id)}
                            title="Envoyer une notification push à tous les abonnés"
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#008b58] hover:bg-[#00a86b] hover:text-white transition disabled:opacity-50"
                          >
                            <Bell size={13} /> {notifyingStoryId === s.id ? "Envoi..." : "Notifier"}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleFeatured(s)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                          s.is_featured ? "border-amber-400 bg-amber-50 text-amber-700" : "border-slate-200 text-slate-600"
                        }`}
                      >
                        <Star size={13} /> {s.is_featured ? "En avant" : "Mettre en avant"}
                      </button>
                      <button
                        type="button"
                        disabled={spicingStoryId === s.id}
                        onClick={() => handleSpiceUp(s.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-orange-300 bg-orange-50 px-2.5 py-1.5 text-xs font-bold text-orange-800 hover:bg-orange-100 disabled:opacity-50"
                      >
                        <Flame size={13} /> {spicingStoryId === s.id ? "Pimentage..." : "Pimenter"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(s);
                          setEditTitle(s.title);
                          setEditHook(s.hook);
                        }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700"
                      >
                        Éditer
                      </button>
                      {s.editorial_status !== "archived" && (
                        <button
                          type="button"
                          onClick={() => updateStatus(s.id, "archived")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-500 hover:text-amber-700"
                        >
                          <Archive size={13} /> Archiver
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteStory(s.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={13} /> Supprimer
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {/* TAB ÉCRIRE / COLLER UNE HISTOIRE */}
        {tab === "write" && (
          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-xl font-black text-slate-950">Écrire ou coller une histoire</h2>
              <p className="mt-1 text-xs text-slate-500">
                Écris directement ton histoire ou colle n&apos;importe quel texte ci-dessous (sans JSON). En mode <strong>Histoire linéaire</strong>, chaque paragraphe s&apos;affiche comme un vrai récit fluide.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setManualIsSeries(false)}
                className={`rounded-xl px-4 py-2 text-xs font-bold border transition ${
                  !manualIsSeries
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200/80 bg-[#F4F7FA] text-slate-700"
                }`}
              >
                Histoire autonome
              </button>
              <button
                type="button"
                onClick={() => setManualIsSeries(true)}
                className={`rounded-xl px-4 py-2 text-xs font-bold border transition ${
                  manualIsSeries
                    ? "border-[#00a86b] bg-[#00a86b] text-white"
                    : "border-slate-200/80 bg-[#F4F7FA] text-slate-700"
                }`}
              >
                Épisode d&apos;une série
              </button>
            </div>

            {manualIsSeries && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="text-xs font-bold text-slate-700">
                    Série
                    <select
                      value={manualSeriesId}
                      onChange={(e) => setManualSeriesId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-bold"
                    >
                      <option value="">+ Créer une nouvelle série</option>
                      {adminSeriesList.map((ser) => (
                        <option key={ser.id} value={ser.id}>
                          {ser.title} ({ser.episodes_count} ép.)
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-bold text-slate-700">
                    Numéro d&apos;épisode (optionnel — auto si vide)
                    <input
                      type="number"
                      min={1}
                      value={manualEpisodeNumber}
                      onChange={(e) => setManualEpisodeNumber(e.target.value)}
                      placeholder="Ex : 1, 2, 3..."
                      className="mt-1 w-full rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs"
                    />
                  </label>
                </div>

                {!manualSeriesId && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="text-xs font-bold text-slate-700">
                      Titre de la nouvelle série *
                      <input
                        type="text"
                        value={manualNewSeriesTitle}
                        onChange={(e) => setManualNewSeriesTitle(e.target.value)}
                        placeholder="Ex : Les secrets du 3e étage"
                        className="mt-1 w-full rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="text-xs font-bold text-slate-700">
                      Résumé court de la série (optionnel)
                      <input
                        type="text"
                        value={manualNewSeriesPremise}
                        onChange={(e) => setManualNewSeriesPremise(e.target.value)}
                        placeholder="De quoi parle la série..."
                        className="mt-1 w-full rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="text-xs font-bold text-slate-700">
                Style d&apos;affichage
                <select
                  value={manualStyle}
                  onChange={(e) => setManualStyle(e.target.value as typeof manualStyle)}
                  className="mt-1 w-full rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3 py-2.5 text-xs font-bold"
                >
                  <option value="linear">Histoire linéaire (Récit continu)</option>
                  <option value="narrative_dialogue">Récit &amp; Dialogues (Prénom : texte)</option>
                  <option value="chat">Conversation Chat (Prénom : message)</option>
                </select>
              </label>

              <label className="text-xs font-bold text-slate-700">
                Thème
                <select
                  value={manualTheme}
                  onChange={(e) => setManualTheme(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3 py-2.5 text-xs font-bold"
                >
                  {Object.entries(THEME_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-bold text-slate-700">
                Tonalité
                <select
                  value={manualTone}
                  onChange={(e) => setManualTone(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3 py-2.5 text-xs font-bold"
                >
                  {Object.entries(TONE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="text-xs font-bold text-slate-700">
                Titre de l&apos;histoire *
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Ex : Le jour où j'ai envoyé le mauvais vocal..."
                  className="mt-1 w-full rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3.5 py-2.5 text-sm"
                />
              </label>

              <label className="text-xs font-bold text-slate-700">
                Accroche (optionnel — sinon prise du 1er paragraphe)
                <input
                  type="text"
                  value={manualHook}
                  onChange={(e) => setManualHook(e.target.value)}
                  placeholder="Une phrase courte qui donne envie d'ouvrir..."
                  className="mt-1 w-full rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>

            <label className="block text-xs font-bold text-slate-700">
              Texte de l&apos;histoire * (sépare les paragraphes par une ligne vide)
              <textarea
                rows={12}
                value={manualBody}
                onChange={(e) => setManualBody(e.target.value)}
                placeholder="Colle ou écris ton histoire ici..."
                className="mt-1 w-full rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-4 text-sm leading-relaxed focus:bg-white focus:border-[#00a86b]"
              />
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={manualBusy}
                onClick={() => handleSaveManualStory(false)}
                className="rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:border-[#00a86b] disabled:opacity-50"
              >
                {manualBusy ? "Enregistrement..." : "Enregistrer en brouillon"}
              </button>
              <button
                type="button"
                disabled={manualBusy}
                onClick={() => handleSaveManualStory(true)}
                className="rounded-xl bg-[#00a86b] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#008b58] disabled:opacity-50"
              >
                {manualBusy ? "Publication..." : "Enregistrer et publier maintenant"}
              </button>
            </div>
          </section>
        )}

        {/* TAB STUDIO HUMOUR (Cohere -> Groq -> OpenRouter) */}
        {tab === "studio" && (
          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-xl font-black text-slate-950">Studio Humour (Bascule Groq → Cohere → OpenRouter)</h2>
              <p className="mt-1 text-xs text-slate-500">
                Génère une scène réaliste, croustillante et drôle en brouillon (Groq en priorité, puis bascule automatique sur Cohere et OpenRouter en cas de quota). Zéro appel API côté lecteur.
              </p>
            </div>

            {providersStatus && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`rounded-full px-3 py-1 font-bold ${
                    providersStatus.generation_enabled
                      ? "bg-emerald-100 text-[#008b58]"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {providersStatus.generation_enabled ? "API Active" : "API Désactivée (STORIES_GENERATION_ENABLED=false)"}
                </span>
                {providersStatus.providers.map((p, idx) => (
                  <span
                    key={p.name}
                    className={`rounded-full border px-3 py-1 font-bold ${
                      p.configured
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-slate-50 text-slate-400"
                    }`}
                  >
                    {idx + 1}. {p.name.toUpperCase()} ({p.configured ? p.model : "clé manquante"})
                  </span>
                ))}
              </div>
            )}

            <form onSubmit={handleGenerateStory} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="text-xs font-bold text-slate-700">
                Thème
                <select
                  value={genTheme}
                  onChange={(e) => setGenTheme(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3 py-2.5 text-xs font-bold"
                >
                  {Object.entries(THEME_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-bold text-slate-700">
                Format narratif
                <select
                  value={genFormat}
                  onChange={(e) => setGenFormat(e.target.value as typeof genFormat)}
                  className="mt-1 w-full rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3 py-2.5 text-xs font-bold"
                >
                  <option value="linear">Histoire linéaire (Récit continu)</option>
                  {Object.entries(FORMAT_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-bold text-slate-700">
                Tonalité
                <select
                  value={genTone}
                  onChange={(e) => setGenTone(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3 py-2.5 text-xs font-bold"
                >
                  {Object.entries(TONE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-bold text-slate-700">
                Fournisseur prioritaire (optionnel)
                <select
                  value={genProvider}
                  onChange={(e) => setGenProvider(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3 py-2.5 text-xs font-bold"
                >
                  <option value="">Ordre automatique (Groq → Cohere → OpenRouter)</option>
                  <option value="groq">Groq d&apos;abord (Recommandé)</option>
                  <option value="cohere">Cohere d&apos;abord</option>
                  <option value="openrouter">OpenRouter d&apos;abord</option>
                </select>
              </label>

              <label className="sm:col-span-2 text-xs font-bold text-slate-700">
                Idée ou consigne humoristique (optionnel)
                <input
                  type="text"
                  value={genInstruction}
                  onChange={(e) => setGenInstruction(e.target.value)}
                  placeholder="Ex : Un tonton qui négocie un taxi-moto comme un contrat de la Banque Mondiale..."
                  className="mt-1 w-full rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3.5 py-2.5 text-xs"
                />
              </label>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={studioBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00a86b] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#008b58] disabled:opacity-50"
                >
                  <Flame size={14} /> {studioBusy ? "Génération en cours..." : "Générer une histoire drôle (brouillon)"}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* TAB 2 : IMPORT JSON */}
        {tab === "import" && (
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-black">Importer un lot JSON Gemini (schema_version 1.0)</h2>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3 py-2 text-xs font-bold text-slate-700 hover:border-[#00a86b]">
                <FileUp size={14} /> Charger un fichier .json
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    file.text().then(setJsonInput);
                  }}
                />
              </label>
            </div>

            <textarea
              rows={12}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              placeholder='{"schema_version":"1.0","batch_id":"KXF-B-001","stories":[],"series":[],"batch_manifest":{}}'
              className="w-full rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-3.5 font-mono text-xs"
            />

            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={allowUpgrade} onChange={(e) => setAllowUpgrade(e.target.checked)} />
                Autoriser la mise à jour vers une version supérieure
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={importDemoFlag} onChange={(e) => setImportDemoFlag(e.target.checked)} />
                Marquer ce lot comme démonstration (hors stats réelles)
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy || !jsonInput.trim()}
                onClick={() => handleImport(true)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:border-[#00a86b] disabled:opacity-50"
              >
                Prévisualiser (sans enregistrer)
              </button>
              <button
                type="button"
                disabled={busy || !jsonInput.trim()}
                onClick={() => handleImport(false)}
                className="rounded-xl bg-[#00a86b] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#008b58] disabled:opacity-50"
              >
                Importer le lot (en brouillon)
              </button>
            </div>

            {importError && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-700">{importError}</div>}
            {importResult && (
              <pre className="overflow-x-auto rounded-2xl bg-slate-950 p-4 text-[11px] text-emerald-200">
                {JSON.stringify(importResult, null, 2)}
              </pre>
            )}
          </section>
        )}

        {/* TAB 3 : PILOTAGE */}
        {tab === "analytics" && analytics && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
              <p className="text-xs font-semibold text-slate-600">
                Trafic d&apos;administration exclu. Les taux sans dénominateur affichent <strong>—</strong> (donnée absente).
              </p>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={includeDemoAnalytics}
                  onChange={(e) => setIncludeDemoAnalytics(e.target.checked)}
                />
                Inclure les contenus de démonstration
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {[
                { label: "Sessions lecteurs", value: analytics.summary.sessions_count },
                { label: "Installations de l’app", value: analytics.summary.app_installations ?? 0 },
                { label: "Abonnés Push actifs", value: analytics.summary.push_subscribers_active ?? "—" },
                { label: "Lectures commencées", value: analytics.summary.readings_started },
                { label: "Taux de complétion", value: formatRate(analytics.summary.completion_rate) },
                { label: "Temps moyen / lecture", value: formatDuration(analytics.summary.avg_active_reading_seconds) },
                { label: "Temps actif total", value: formatDuration(analytics.summary.active_reading_seconds_total) },
                {
                  label: "Aimé / Pas aimé",
                  value: `${analytics.summary.likes ?? 0} 👍 · ${analytics.summary.dislikes ?? 0} 👎`,
                },
                { label: "Veulent l’épisode suivant", value: analytics.summary.next_episode_requests ?? 0 },
                { label: "Partages initiés (WhatsApp)", value: analytics.summary.shares_initiated },
                { label: "Liens copiés", value: analytics.summary.links_copied },
                { label: "Passages ép. suivant / Sugg.", value: `${analytics.summary.next_episode_clicks ?? 0} / ${analytics.summary.suggestion_clicks}` },
                { label: "Clics formation gratuite", value: formatRate(analytics.summary.free_course_click_rate) },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-slate-500">{kpi.label}</p>
                  <p className="mt-1.5 text-lg sm:text-xl font-black text-slate-950">{kpi.value}</p>
                </div>
              ))}
            </div>

            {/* Entonnoir de lecture & Sources de trafic */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {analytics.funnel && (
                <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
                  <h3 className="text-base font-black text-slate-950 mb-3">
                    Entonnoir de progression
                  </h3>
                  <div className="space-y-2.5 text-xs">
                    {[
                      { label: "Début de lecture", val: analytics.funnel.started },
                      { label: "25 % lu", val: analytics.funnel.p25 },
                      { label: "50 % lu", val: analytics.funnel.p50 },
                      { label: "75 % lu", val: analytics.funnel.p75 },
                      { label: "100 % terminé", val: analytics.funnel.completed },
                    ].map((step) => {
                      const base = Math.max(1, analytics.funnel?.started || 1);
                      const pct = Math.min(100, Math.round((step.val / base) * 100));
                      return (
                        <div key={step.label} className="space-y-1">
                          <div className="flex justify-between font-bold text-slate-700">
                            <span>{step.label}</span>
                            <span>{step.val}</span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full rounded-full bg-[#00a86b]" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
                <h3 className="text-base font-black text-slate-950 mb-3">
                  Sources de trafic (lectures commencées)
                </h3>
                {analytics.by_source && analytics.by_source.length > 0 ? (
                  <div className="space-y-2">
                    {analytics.by_source.map((src) => (
                      <div
                        key={src.source}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#F4F7FA] px-3.5 py-2 text-xs"
                      >
                        <span className="font-bold text-slate-700">
                          {SOURCE_LABELS[src.source] || src.source}
                        </span>
                        <span className="rounded-full bg-[#0B2545] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                          {src.starts}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Aucune source enregistrée pour le moment.</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 overflow-x-auto">
              <h3 className="text-lg font-black mb-3">Performance par histoire</h3>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3">Histoire</th>
                    <th className="py-2 px-2">Thème</th>
                    <th className="py-2 px-2">Ouvertures</th>
                    <th className="py-2 px-2">Débuts</th>
                    <th className="py-2 px-2">Complétion</th>
                    <th className="py-2 px-2">Temps moy.</th>
                    <th className="py-2 px-2">Aimé / Pas</th>
                    <th className="py-2 px-2">Veulent suite</th>
                    <th className="py-2 px-2">Partages</th>
                    <th className="py-2 pl-2">Clics form.</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.by_story.map((row) => (
                    <tr key={row.story_id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-bold text-slate-900">{row.title}</td>
                      <td className="py-2.5 px-2">{THEME_LABELS[row.primary_theme] || row.primary_theme}</td>
                      <td className="py-2.5 px-2">{row.opens}</td>
                      <td className="py-2.5 px-2">{row.starts}</td>
                      <td className="py-2.5 px-2">{formatRate(row.completion_rate)}</td>
                      <td className="py-2.5 px-2">{formatDuration(row.avg_reading_seconds)}</td>
                      <td className="py-2.5 px-2 whitespace-nowrap">{row.likes ?? 0} 👍 / {row.dislikes ?? 0} 👎</td>
                      <td className="py-2.5 px-2 font-bold text-[#008b58]">{row.next_episode_requests ?? 0}</td>
                      <td className="py-2.5 px-2">{row.shares_initiated}</td>
                      <td className="py-2.5 pl-2">{row.free_course_clicks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Modale aperçu / lecture du brouillon */}
        {previewStory && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
            onClick={() => setPreviewStory(null)}
          >
            <div
              className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl bg-white p-6 space-y-4 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                    {previewStory.editorial_status === "published" ? "Publiée" : "Aperçu brouillon"}
                  </span>
                  <h3 className="mt-1 text-xl font-black text-slate-950">{previewStory.title}</h3>
                  <p className="mt-1 text-xs text-slate-600">{previewStory.hook}</p>
                  {previewStory.setting && (
                    <p className="mt-1 text-[11px] text-slate-400">{previewStory.setting}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewStory(null)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Fermer
                </button>
              </div>

              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                {previewStory.content_blocks.map((blk, idx) => {
                  const sp = previewStory.characters.find((c) => c.id === blk.speaker_id);
                  if (blk.type === "narration") {
                    return (
                      <p key={idx} className="rounded-xl bg-[#F4F7FA] px-4 py-2.5 text-sm italic text-slate-700">
                        {blk.text}
                      </p>
                    );
                  }
                  const isSecond =
                    previewStory.characters.length > 1 &&
                    blk.speaker_id === previewStory.characters[1]?.id;
                  return (
                    <div key={idx} className={`flex flex-col ${isSecond ? "items-end" : "items-start"}`}>
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                          isSecond
                            ? "bg-[#00a86b] text-white"
                            : "bg-slate-100 text-slate-900"
                        }`}
                      >
                        {sp && (
                          <p className={`text-[10px] font-bold mb-0.5 ${isSecond ? "text-emerald-100" : "text-[#008b58]"}`}>
                            {sp.name}
                          </p>
                        )}
                        <p>{blk.text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                {previewStory.editorial_status !== "published" && (
                  <button
                    type="button"
                    onClick={async () => {
                      await updateStatus(previewStory.id, "published");
                      setPreviewStory(null);
                    }}
                    className="rounded-xl bg-[#00a86b] px-4 py-2 text-xs font-bold text-white hover:bg-[#008b58]"
                  >
                    Publier maintenant
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modale d'édition rapide */}
        {editing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onClick={() => setEditing(null)}>
            <div className="w-full max-w-lg rounded-3xl bg-white p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-xl font-black">Éditer {editing.id}</h3>
              <label className="block text-xs font-bold text-slate-700">
                Titre
                <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200/80 px-3 py-2 text-sm" />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Accroche
                <textarea rows={3} value={editHook} onChange={(e) => setEditHook(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200/80 px-3 py-2 text-sm" />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold">
                  Annuler
                </button>
                <button type="button" onClick={saveEdit} className="rounded-xl bg-[#00a86b] px-4 py-2 text-xs font-bold text-white">
                  Enregistrer
                </button>
              </div>
            </div>
          </div>
        )}
        </main>
      </div>
    </div>
  );
}
