"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Clock,
  Film,
  Layers3,
  Search,
  Shuffle,
} from "lucide-react";
import StoriesShell from "@/components/stories/StoriesShell";
import {
  FORMAT_LABELS,
  LENGTH_LABELS,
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
      className="group flex flex-col justify-between rounded-2xl border border-[#dfe5d8] bg-white p-4 sm:p-5 shadow-xs hover:border-[#00a86b] hover:shadow-md transition"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[#008b58]">
              {THEME_LABELS[story.primary_theme] || story.primary_theme}
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
              {FORMAT_LABELS[story.narrative_format] || story.narrative_format}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-slate-400">
            <Clock size={11} /> {story.reading_time_minutes} min
          </span>
        </div>

        <h3 className="mt-3 font-serif text-lg font-extrabold text-slate-950 leading-snug group-hover:text-[#008b58] transition">
          {story.title}
        </h3>
        <p className="mt-1.5 text-xs text-slate-600 line-clamp-3 leading-relaxed">
          {story.hook}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold">
        <span className="text-slate-500">
          {story.recommendation_reason || TONE_LABELS[story.primary_tone] || story.primary_tone}
        </span>
        <span className="inline-flex items-center gap-1 text-[#008b58] group-hover:translate-x-0.5 transition">
          <Film size={13} /> Lire <ArrowRight size={13} />
        </span>
      </div>
    </Link>
  );
}

function StoriesDiscoveryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [theme, setTheme] = useState(searchParams.get("theme") || "");
  const [tone, setTone] = useState("");
  const [length, setLength] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const [stories, setStories] = useState<StoryCard[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);

  const [recommended, setRecommended] = useState<StoryCard[]>([]);
  const [recVersion, setRecVersion] = useState("rules-v1.0");
  const [seriesList, setSeriesList] = useState<SeriesSummary[]>([]);

  // Sélection éditoriale / recommandations + séries
  useEffect(() => {
    const sid = getOrCreateStorySessionId();
    fetchStoryRecommendations(sid, undefined, 3)
      .then((res) => {
        setRecommended(res.items || []);
        setRecVersion(res.recommendation_version || "rules-v1.0");
        if (res.items && res.items.length > 0) {
          trackStoryEvent({
            event_name: "selection_displayed",
            navigation_source: "stories_discovery",
            suggestion_slot: "editorial_hero",
            recommendation_version: res.recommendation_version,
            metadata: { count: res.items.length },
          });
        }
      })
      .catch(() => undefined);

    fetchPublishedSeries()
      .then((res) => setSeriesList(res.items || []))
      .catch(() => undefined);
  }, []);

  // Liste paginée filtrée
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchPublishedStories({
      theme: theme || undefined,
      tone: tone || undefined,
      length: length || undefined,
      q: query.trim() || undefined,
      page,
      page_size: 9,
    })
      .then((res) => {
        if (cancelled) return;
        setStories(res.items);
        setTotal(res.total);
        setHasMore(res.has_more);
      })
      .catch(() => {
        if (!cancelled) setStories([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [theme, tone, length, query, page]);

  async function handleDiscoverOne() {
    const story = await fetchDiscoverStory(getOrCreateStorySessionId());
    if (story) {
      router.push(`/histoires/${encodeURIComponent(story.id)}?source=hero_discover`);
    }
  }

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
      {/* Hero compact */}
      <section className="rounded-3xl border border-[#dfe5d8] bg-white p-5 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-[11px] font-bold text-[#008b58]">
              <Film size={13} /> Lecture interactive &amp; Mode Scène
            </span>
            <h1 className="mt-2.5 font-serif text-2xl sm:text-4xl font-black tracking-tight text-slate-950">
              Histoires du quotidien à lire, vivre et partager.
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
              Humour, couple, bureau, voisinage et séries à épisodes. Accès libre sans compte, en Mode Scène animé ou en lecture classique.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDiscoverOne}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#00a86b] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#008b58] transition"
          >
            <Shuffle size={15} /> Découvrir une histoire
          </button>
        </div>

        {/* Recherche mobile + Filtres rapides */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div className="relative md:hidden">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Rechercher..."
              className="w-full rounded-xl border border-[#dfe5d8] bg-[#faf9f5] pl-8 pr-3 py-2 text-xs font-medium"
            />
          </div>

          <select
            aria-label="Filtrer par thème"
            value={theme}
            onChange={(e) => {
              setTheme(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#dfe5d8] bg-[#faf9f5] px-3 py-2 text-xs font-bold text-slate-700"
          >
            <option value="">Tous les thèmes</option>
            {Object.entries(THEME_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrer par tonalité"
            value={tone}
            onChange={(e) => {
              setTone(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#dfe5d8] bg-[#faf9f5] px-3 py-2 text-xs font-bold text-slate-700"
          >
            <option value="">Toutes les tonalités</option>
            {Object.entries(TONE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrer par longueur"
            value={length}
            onChange={(e) => {
              setLength(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#dfe5d8] bg-[#faf9f5] px-3 py-2 text-xs font-bold text-slate-700"
          >
            <option value="">Toutes les durées</option>
            {Object.entries(LENGTH_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          {(theme || tone || length || query) && (
            <button
              type="button"
              onClick={() => {
                setTheme("");
                setTone("");
                setLength("");
                setQuery("");
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:text-[#008b58]"
            >
              Réinitialiser les filtres
            </button>
          )}
        </div>
      </section>

      {/* Sélection éditoriale / Recommandée (quand aucun filtre actif) */}
      {!theme && !tone && !length && !query && recommended.length > 0 && (
        <section className="mt-8">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <h2 className="font-serif text-xl font-black text-slate-950">Sélection pour vous</h2>
            <span className="text-[11px] font-bold text-slate-400">Sans compte requis</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recommended.map((story, idx) => (
              <StoryCardItem
                key={story.id}
                story={story}
                slot={`recommended_${idx + 1}`}
                recVersion={recVersion}
              />
            ))}
          </div>
        </section>
      )}

      {/* Séries à épisodes */}
      {seriesList.length > 0 && !query && (
        <section id="series" className="mt-8">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <h2 className="font-serif text-xl font-black text-slate-950 flex items-center gap-2">
              <Layers3 size={18} className="text-[#00a86b]" /> Séries à épisodes
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {seriesList.map((ser) => (
              <Link
                key={ser.id}
                href={`/histoires/series/${encodeURIComponent(ser.id)}`}
                className="group rounded-2xl border border-[#dfe5d8] bg-white p-5 shadow-xs hover:border-[#00a86b] hover:shadow-md transition"
              >
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-white">
                    Série · {ser.published_episodes_count} épisode{ser.published_episodes_count > 1 ? "s" : ""}
                  </span>
                  {ser.is_demo && <span className="text-amber-700">Démo</span>}
                </div>
                <h3 className="mt-3 font-serif text-lg font-extrabold text-slate-950 group-hover:text-[#008b58] transition">
                  {ser.title}
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                  {ser.premise}
                </p>
                <p className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#008b58]">
                  Voir les épisodes <ArrowRight size={13} />
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Dernières publications (paginées) */}
      <section className="mt-8">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <h2 className="font-serif text-xl font-black text-slate-950">
            {theme || tone || length || query ? `Résultats (${total})` : "Dernières publications"}
          </h2>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-48 rounded-2xl border border-[#dfe5d8] bg-white animate-pulse" />
            ))}
          </div>
        ) : stories.length === 0 ? (
          <div className="rounded-2xl border border-[#dfe5d8] bg-white p-8 text-center">
            <p className="text-sm font-bold text-slate-900">Aucune histoire publiée ne correspond à ces critères.</p>
            <p className="mt-1 text-xs text-slate-500">
              Essayez un autre thème ou importez un lot JSON depuis l&apos;administration.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {stories.map((story, idx) => (
                <StoryCardItem key={story.id} story={story} slot={`feed_${page}_${idx + 1}`} />
              ))}
            </div>

            {(page > 1 || hasMore) && (
              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-xl border border-[#dfe5d8] bg-white px-4 py-2 text-xs font-bold text-slate-700 disabled:opacity-40"
                >
                  ← Précédent
                </button>
                <span className="text-xs font-bold text-slate-500">Page {page}</span>
                <button
                  type="button"
                  disabled={!hasMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-xl border border-[#dfe5d8] bg-white px-4 py-2 text-xs font-bold text-slate-700 disabled:opacity-40"
                >
                  Suivant →
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </StoriesShell>
  );
}

export default function HistoiresPage() {
  return (
    <Suspense fallback={null}>
      <StoriesDiscoveryContent />
    </Suspense>
  );
}
