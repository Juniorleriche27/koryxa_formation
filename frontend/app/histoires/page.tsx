"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Copy,
  Film,
  Layers3,
  MessageCircle,
  Search,
  Share2,
  Shuffle,
} from "lucide-react";
import StoriesShell from "@/components/stories/StoriesShell";
import StoryNotifyBanner from "@/components/stories/StoryNotifyBanner";
import SantaHatBadge, { FestiveSnowCap } from "@/components/ui/SantaHatBadge";
import {
  FORMAT_LABELS,
  SeriesSummary,
  StoryCard,
  THEME_LABELS,
  TONE_LABELS,
  fetchDiscoverStory,
  fetchPublishedSeries,
  fetchPublishedStories,
  fetchStoryRecommendations,
  getOrCreateStorySessionId,
  trackStoryEvent,
} from "@/lib/storiesApi";

const THEME_GRADIENTS: Record<string, string> = {
  couple: "from-rose-600 to-pink-500",
  work: "from-[#0B2545] to-blue-700",
  family: "from-amber-600 to-orange-500",
  money: "from-emerald-700 to-[#00a86b]",
  neighborhood: "from-teal-700 to-cyan-600",
  friendship: "from-indigo-700 to-violet-600",
  digital_life: "from-sky-700 to-blue-600",
  transport: "from-slate-800 to-slate-600",
  commerce: "from-emerald-800 to-teal-600",
  studies: "from-blue-800 to-indigo-600",
  social_appearances: "from-fuchsia-700 to-pink-600",
  collective_life: "from-[#0B2545] to-emerald-700",
};

const QUICK_PILLS = [
  { key: "", label: "Toutes" },
  { key: "couple", label: "Couple" },
  { key: "work", label: "Travail" },
  { key: "family", label: "Famille" },
  { key: "money", label: "Argent" },
  { key: "neighborhood", label: "Voisinage" },
  { key: "friendship", label: "Amitié" },
  { key: "digital_life", label: "Vie numérique" },
  { key: "transport", label: "Transport" },
  { key: "studies", label: "Études" },
];

function StoryCardItem({
  story,
  slot,
  recVersion,
}: {
  story: StoryCard;
  slot: string;
  recVersion?: string;
}) {
  const cardRef = useRef<HTMLAnchorElement | null>(null);
  const impressedRef = useRef(false);
  const [copied, setCopied] = useState(false);

  const shareStoryUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/histoires/${encodeURIComponent(story.id)}`
      : `https://formation.koryxa.fr/histoires/${encodeURIComponent(story.id)}`;

  function handleShareCard(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    trackStoryEvent({
      event_name: "share_initiated",
      story_id: story.id,
      series_id: story.series_id,
      navigation_source: "stories_discovery",
      metadata: { channel: "whatsapp_card" },
    });
    const text = `*${story.title}* — KORYXA Histoires\n\n_${story.hook}_\n\nLire la suite gratuitement :\n${shareStoryUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  async function handleCopyCard(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(shareStoryUrl);
      setCopied(true);
      trackStoryEvent({
        event_name: "link_copied",
        story_id: story.id,
        series_id: story.series_id,
        navigation_source: "stories_discovery",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    const el = cardRef.current;
    if (!el || impressedRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !impressedRef.current) {
          impressedRef.current = true;
          trackStoryEvent({
            event_name: "card_impression",
            story_id: story.id,
            series_id: story.series_id,
            navigation_source: "stories_discovery",
            suggestion_slot: slot,
            recommendation_version: recVersion ?? null,
          });
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [story.id, story.series_id, slot, recVersion]);

  const gradient = THEME_GRADIENTS[story.primary_theme] || "from-[#0B2545] to-[#00a86b]";

  return (
    <Link
      ref={cardRef}
      href={`/histoires/${encodeURIComponent(story.id)}?source=${encodeURIComponent(slot)}`}
      onClick={() =>
        trackStoryEvent({
          event_name: "story_clicked",
          story_id: story.id,
          series_id: story.series_id,
          navigation_source: "stories_discovery",
          suggestion_slot: slot,
          recommendation_version: recVersion ?? null,
        })
      }
      className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-[0_2px_14px_rgba(11,37,69,0.06)] hover:shadow-[0_10px_28px_rgba(11,37,69,0.12)] hover:-translate-y-0.5 transition-all duration-200"
    >
      {/* Bandeau visuel couleur par thème (style carte app moderne) */}
      <div className={`bg-gradient-to-r ${gradient} px-4 py-2.5 flex items-center justify-between text-white`}>
        <span className="text-[11px] font-bold tracking-wide">
          {THEME_LABELS[story.primary_theme] || story.primary_theme}
        </span>
        <div className="flex items-center gap-2 text-[10px] font-semibold text-white/90">
          <span className="rounded-full bg-white/20 px-2 py-0.5 backdrop-blur-xs">
            {FORMAT_LABELS[story.narrative_format] || story.narrative_format}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock size={11} /> {story.reading_time_minutes} min
          </span>
        </div>
      </div>

      {/* Corps blanc épuré */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h3 className="text-[15px] sm:text-base font-bold text-[#0B2545] leading-snug group-hover:text-[#008b58] transition-colors">
            {story.title}
          </h3>
          <p className="mt-1.5 text-xs text-slate-600 line-clamp-2 leading-relaxed">
            {story.hook}
          </p>
        </div>

        <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] font-semibold">
          <span className="text-slate-400">
            {TONE_LABELS[story.primary_tone] || story.primary_tone}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCard}
              title="Copier le lien"
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-[#00a86b] hover:text-[#008b58] transition"
            >
              {copied ? <Check size={12} className="text-[#00a86b]" /> : <Copy size={12} />}
              <span className="hidden sm:inline">{copied ? "Copié" : "Lien"}</span>
            </button>
            <button
              type="button"
              onClick={handleShareCard}
              title="Partager sur WhatsApp"
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#008b58] hover:bg-[#00a86b] hover:text-white transition"
            >
              <Share2 size={12} /> Partager
            </button>
            <span className="inline-flex items-center gap-1 font-bold text-[#00a86b] group-hover:translate-x-0.5 transition-transform">
              Lire <ArrowRight size={13} />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function StoriesDiscoveryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [theme, setTheme] = useState(searchParams.get("theme") || "");
  const [narrativeFormat, setNarrativeFormat] = useState("");
  const [length, setLength] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [discovering, setDiscovering] = useState(false);

  const [stories, setStories] = useState<StoryCard[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);

  const [recommended, setRecommended] = useState<StoryCard[]>([]);
  const [recVersion, setRecVersion] = useState("rules-v1.0");
  const [seriesList, setSeriesList] = useState<SeriesSummary[]>([]);

  useEffect(() => {
    const sid = getOrCreateStorySessionId();
    fetchStoryRecommendations(sid, undefined, 4)
      .then((res) => {
        setRecommended(res.items || []);
        setRecVersion(res.recommendation_version || "rules-v1.0");
        if (res.items?.length) {
          trackStoryEvent({
            event_name: "selection_displayed",
            navigation_source: "stories_discovery",
            suggestion_slot: "editorial_selection",
            recommendation_version: res.recommendation_version,
            metadata: { count: res.items.length },
          });
        }
      })
      .catch(() => {});

    fetchPublishedSeries()
      .then((res) => setSeriesList(res.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublishedStories({
      theme: theme || undefined,
      narrative_format: narrativeFormat || undefined,
      length: length || undefined,
      q: query.trim() || undefined,
      page,
      page_size: 12,
    })
      .then((res) => {
        if (!active) return;
        setStories(page === 1 ? res.items : (prev) => [...prev, ...res.items]);
        setTotal(res.total);
        setHasMore(res.has_more);
      })
      .catch(() => {
        if (!active) return;
        if (page === 1) setStories([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [theme, narrativeFormat, length, query, page]);

  async function handleDiscover() {
    setDiscovering(true);
    try {
      const story = await fetchDiscoverStory(getOrCreateStorySessionId());
      if (story) {
        router.push(`/histoires/${encodeURIComponent(story.id)}?source=discover_cta`);
      }
    } finally {
      setDiscovering(false);
    }
  }

  function resetAll() {
    setTheme("");
    setNarrativeFormat("");
    setLength("");
    setQuery("");
    setPage(1);
  }

  const isFiltered = Boolean(theme || narrativeFormat || length || query.trim());
  const heroStory = !isFiltered ? recommended[0] || stories[0] : null;

  return (
    <StoriesShell
      activeTheme={theme}
      onSelectTheme={(t) => {
        setTheme(t);
        setPage(1);
      }}
      searchValue={query}
      onSearchChange={(q) => {
        setQuery(q);
        setPage(1);
      }}
    >
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Barre de recherche compacte sur mobile */}
        <div className="md:hidden relative">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Rechercher une histoire..."
            className="w-full rounded-full bg-white pl-11 pr-4 py-2.5 text-sm text-[#0B2545] placeholder:text-slate-400 shadow-[0_2px_10px_rgba(11,37,69,0.06)] focus:outline-none focus:ring-2 focus:ring-[#00a86b]"
          />
        </div>

        {/* Pilules de filtres horizontales défilables au pouce (style Mixx) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {QUICK_PILLS.map((p) => {
            const active = theme === p.key && !narrativeFormat && !length;
            return (
              <button
                key={p.key || "all"}
                type="button"
                onClick={() => {
                  setTheme(p.key);
                  setNarrativeFormat("");
                  setLength("");
                  setPage(1);
                }}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all ${
                  active
                    ? "bg-[#0B2545] text-white shadow-sm"
                    : "bg-white text-slate-700 border border-slate-200/80 hover:border-[#0B2545]"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Carte Bannière « À la une » (style carte flagship Solimi / Mixx) */}
        {heroStory && (
          <div className="relative pt-2">
            <SantaHatBadge className="-top-4 -left-3 sm:-top-5 sm:-left-4 w-12 h-12 sm:w-14 sm:h-14" />
            <Link
              href={`/histoires/${encodeURIComponent(heroStory.id)}?source=featured_banner`}
              className="block relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B2545] via-[#103663] to-[#008b58] p-5 sm:p-7 text-white shadow-[0_12px_32px_rgba(11,37,69,0.2)] group"
            >
              <FestiveSnowCap />
              <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-[#00a86b]/30 blur-2xl" />
              <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="max-w-xl">
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <span className="rounded-full bg-[#00a86b] px-2.5 py-0.5 text-white">
                      À la une
                    </span>
                    <span className="text-emerald-200">
                      {THEME_LABELS[heroStory.primary_theme] || heroStory.primary_theme} · {heroStory.reading_time_minutes} min
                    </span>
                  </div>
                  <h1 className="mt-2.5 text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
                    {heroStory.title}
                  </h1>
                  <p className="mt-1.5 text-xs sm:text-sm text-slate-200 line-clamp-2 leading-relaxed">
                    {heroStory.hook}
                  </p>
                </div>
                <span className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-extrabold text-[#0B2545] shadow-md group-hover:bg-emerald-50 transition shrink-0">
                  <Film size={14} className="text-[#00a86b]" /> Lire maintenant <ArrowRight size={14} />
                </span>
              </div>
            </Link>
          </div>
        )}

        {/* Grille d'accès rapides 4 icônes (style Solimi / Mixx) */}
        <div className="grid grid-cols-4 gap-2.5 sm:gap-4">
          <button
            type="button"
            onClick={handleDiscover}
            disabled={discovering}
            className="flex flex-col items-center gap-1.5 rounded-2xl bg-white p-3 shadow-[0_2px_10px_rgba(11,37,69,0.05)] hover:shadow-md transition"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-[#008b58]">
              <Shuffle size={18} />
            </span>
            <span className="text-[11px] font-bold text-[#0B2545] text-center leading-tight">
              {discovering ? "..." : "Surprendre"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNarrativeFormat(narrativeFormat === "chat" ? "" : "chat");
              setPage(1);
            }}
            className={`flex flex-col items-center gap-1.5 rounded-2xl p-3 shadow-[0_2px_10px_rgba(11,37,69,0.05)] transition ${
              narrativeFormat === "chat" ? "bg-[#0B2545] text-white" : "bg-white text-[#0B2545] hover:shadow-md"
            }`}
          >
            <span className={`flex h-10 w-10 items-center justify-center rounded-full ${narrativeFormat === "chat" ? "bg-white/15 text-emerald-300" : "bg-sky-100 text-sky-700"}`}>
              <MessageCircle size={18} />
            </span>
            <span className="text-[11px] font-bold text-center leading-tight">Chats</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLength(length === "short" ? "" : "short");
              setPage(1);
            }}
            className={`flex flex-col items-center gap-1.5 rounded-2xl p-3 shadow-[0_2px_10px_rgba(11,37,69,0.05)] transition ${
              length === "short" ? "bg-[#0B2545] text-white" : "bg-white text-[#0B2545] hover:shadow-md"
            }`}
          >
            <span className={`flex h-10 w-10 items-center justify-center rounded-full ${length === "short" ? "bg-white/15 text-amber-300" : "bg-amber-100 text-amber-700"}`}>
              <BookOpen size={18} />
            </span>
            <span className="text-[11px] font-bold text-center leading-tight">Express</span>
          </button>

          <a
            href="#series"
            className="flex flex-col items-center gap-1.5 rounded-2xl bg-white p-3 shadow-[0_2px_10px_rgba(11,37,69,0.05)] hover:shadow-md transition"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
              <Layers3 size={18} />
            </span>
            <span className="text-[11px] font-bold text-[#0B2545] text-center leading-tight">Séries</span>
          </a>
        </div>

        {/* Bannière d'activation des alertes nouveaux épisodes / histoires */}
        <StoryNotifyBanner contextLabel="les séries et nouvelles histoires KORYXA" />

        {/* Séries à épisodes */}
        {seriesList.length > 0 && !isFiltered && (
          <section id="series" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2545]">Séries à épisodes</h2>
              <span className="text-xs font-semibold text-slate-400">
                {seriesList.length} série{seriesList.length > 1 ? "s" : ""}
              </span>
            </div>
            <div
              className={
                seriesList.length === 1
                  ? "grid grid-cols-1 gap-3.5"
                  : "grid grid-cols-1 md:grid-cols-2 gap-3.5"
              }
            >
              {seriesList.map((ser) => (
                <Link
                  key={ser.id}
                  href={`/histoires/series/${encodeURIComponent(ser.id)}`}
                  className={`group rounded-2xl bg-white shadow-[0_2px_14px_rgba(11,37,69,0.06)] hover:shadow-md transition border-l-4 border-[#00a86b] ${
                    seriesList.length === 1
                      ? "p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      : "p-4 flex flex-col justify-between"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-[#008b58]">
                      <Layers3 size={12} /> {ser.published_episodes_count} épisode{ser.published_episodes_count > 1 ? "s" : ""} publié{ser.published_episodes_count > 1 ? "s" : ""}
                    </span>
                    <h3 className="mt-2 font-serif text-lg sm:text-xl font-black text-[#0B2545] group-hover:text-[#008b58]">
                      {ser.title}
                    </h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-slate-600 line-clamp-2 leading-relaxed">
                      {ser.premise}
                    </p>
                  </div>
                  <div
                    className={
                      seriesList.length === 1
                        ? "shrink-0 flex flex-wrap items-center gap-2"
                        : "mt-3 flex flex-wrap items-center justify-between gap-2"
                    }
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const url = `${window.location.origin}/histoires/series/${encodeURIComponent(ser.id)}`;
                        const txt = `*${ser.title}* — Série KORYXA\n\n_${ser.premise}_\n\nLire les épisodes gratuitement :\n${url}`;
                        window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, "_blank", "noopener,noreferrer");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-[#008b58] hover:bg-[#00a86b] hover:text-white transition"
                    >
                      <Share2 size={13} /> Partager
                    </button>
                    <span
                      className={
                        seriesList.length === 1
                          ? "inline-flex items-center justify-center gap-1.5 rounded-full bg-[#0B2545] px-5 py-2.5 text-xs font-bold text-white group-hover:bg-[#00a86b] transition w-fit"
                          : "inline-flex items-center gap-1 text-xs font-bold text-[#00a86b]"
                      }
                    >
                      Voir les épisodes <ArrowRight size={13} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Feed principal d'histoires */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B2545]">
              {isFiltered ? `Résultats (${total})` : "Dernières histoires"}
            </h2>
            {isFiltered && (
              <button
                type="button"
                onClick={resetAll}
                className="text-xs font-bold text-[#00a86b] hover:underline"
              >
                Tout afficher
              </button>
            )}
          </div>

          {loading && stories.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-44 rounded-2xl bg-white shadow-xs animate-pulse" />
              ))}
            </div>
          ) : stories.length === 0 ? (
            <div className="rounded-2xl bg-white p-8 text-center shadow-[0_2px_14px_rgba(11,37,69,0.06)]">
              <p className="text-sm font-bold text-[#0B2545]">Aucune histoire publiée pour ce filtre.</p>
              <p className="mt-1 text-xs text-slate-500">
                Essaie une autre catégorie ou publie tes brouillons depuis l&apos;administration.
              </p>
              {isFiltered && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="mt-4 rounded-full bg-[#0B2545] px-5 py-2 text-xs font-bold text-white"
                >
                  Voir toutes les histoires
                </button>
              )}
            </div>
          ) : (
            <>
              <div
                className={
                  stories.length === 1
                    ? "grid grid-cols-1 gap-3.5"
                    : stories.length === 2
                    ? "grid grid-cols-1 md:grid-cols-2 gap-3.5"
                    : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5"
                }
              >
                {stories.map((s) => (
                  <StoryCardItem key={s.id} story={s} slot="catalog_list" recVersion={recVersion} />
                ))}
              </div>

              {hasMore && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-full bg-[#0B2545] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#00a86b] transition disabled:opacity-50"
                  >
                    {loading ? "Chargement..." : "Charger plus d'histoires"}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </StoriesShell>
  );
}

export default function HistoiresPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center text-xs font-bold text-slate-500">
          Chargement des histoires...
        </div>
      }
    >
      <StoriesDiscoveryContent />
    </Suspense>
  );
}
