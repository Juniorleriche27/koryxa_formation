"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Copy,
  Film,
  Flame,
  GraduationCap,
  Layers3,
  Pause,
  Play,
  RotateCcw,
  Share2,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import StoryNotifyBanner from "@/components/stories/StoryNotifyBanner";
import {
  FORMAT_LABELS,
  StoryCard,
  StoryCharacter,
  StoryDetail,
  THEME_LABELS,
  TONE_LABELS,
  fetchStoryRecommendations,
  getOrCreateStorySessionId,
  trackStoryEvent,
} from "@/lib/storiesApi";

const AVATAR_COLORS = [
  "bg-emerald-600 text-white",
  "bg-blue-600 text-white",
  "bg-amber-600 text-white",
  "bg-purple-600 text-white",
  "bg-rose-600 text-white",
  "bg-teal-600 text-white",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getToneTheme(tone: string) {
  switch (tone) {
    case "light_suspense":
      return {
        stageBg: "bg-slate-950 text-slate-100 border-slate-800",
        narrationCls: "bg-slate-900/90 border-slate-800 text-slate-200 italic",
        bubbleLeft: "bg-slate-800 text-slate-100 border-slate-700",
        bubbleRight: "bg-[#00a86b] text-white border-[#00a86b]",
        mutedText: "text-slate-400",
      };
    case "tenderness":
      return {
        stageBg: "bg-[#fffaf2] text-slate-900 border-amber-200/80",
        narrationCls: "bg-white border-amber-200/70 text-slate-700 italic",
        bubbleLeft: "bg-white text-slate-900 border-amber-200/70",
        bubbleRight: "bg-emerald-700 text-white border-emerald-700",
        mutedText: "text-slate-500",
      };
    case "social_irony":
      return {
        stageBg: "bg-slate-50 text-slate-950 border-slate-300",
        narrationCls: "bg-white border-slate-200 text-slate-700 italic",
        bubbleLeft: "bg-white text-slate-950 border-slate-200",
        bubbleRight: "bg-slate-900 text-white border-slate-900",
        mutedText: "text-slate-500",
      };
    default:
      return {
        stageBg: "bg-white text-slate-950 border-slate-200/80",
        narrationCls: "bg-[#F4F7FA] border-slate-200/80 text-slate-700 italic",
        bubbleLeft: "bg-[#F4F7FA] text-slate-900 border-slate-200/80",
        bubbleRight: "bg-[#00a86b] text-white border-[#00a86b]",
        mutedText: "text-slate-500",
      };
  }
}

export default function StoryReader({
  story,
  navigationSource = "direct",
}: {
  story: StoryDetail;
  navigationSource?: string;
}) {
  const [viewMode, setViewMode] = useState<"scene" | "classic">("scene");
  const [revealedCount, setRevealedCount] = useState(1);
  const [autoPlay, setAutoPlay] = useState(false);
  const [speed, setSpeed] = useState<1 | 1.5>(1);
  const [typingSpeaker, setTypingSpeaker] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [reaction, setReaction] = useState<"liked" | "disliked" | null>(null);
  const [requestedNext, setRequestedNext] = useState(false);
  const [suggestions, setSuggestions] = useState<StoryCard[]>([]);
  const [recVersion, setRecVersion] = useState<string>("rules-v1.0");

  useEffect(() => {
    try {
      const savedReact = window.localStorage.getItem(`koryxa_story_react_${story.id}`);
      if (savedReact === "liked" || savedReact === "disliked") setReaction(savedReact);
      if (window.localStorage.getItem(`koryxa_story_nextreq_${story.id}`) === "1") {
        setRequestedNext(true);
      }
    } catch {
      // ignore
    }
  }, [story.id]);

  const handleReaction = (choice: "liked" | "disliked") => {
    if (reaction === choice) return;
    setReaction(choice);
    try {
      window.localStorage.setItem(`koryxa_story_react_${story.id}`, choice);
    } catch {
      // ignore
    }
    trackStoryEvent({
      event_name: choice === "liked" ? "story_liked" : "story_disliked",
      story_id: story.id,
      series_id: story.series_id,
      navigation_source: navigationSource,
    });
  };

  const handleRequestNextEpisode = () => {
    if (requestedNext) return;
    setRequestedNext(true);
    try {
      window.localStorage.setItem(`koryxa_story_nextreq_${story.id}`, "1");
    } catch {
      // ignore
    }
    trackStoryEvent({
      event_name: "next_episode_requested",
      story_id: story.id,
      series_id: story.series_id,
      navigation_source: navigationSource,
    });
  };

  const startedRef = useRef(false);
  const completedRef = useRef(false);
  const sentMilestonesRef = useRef<Set<number>>(new Set());
  const activeSecondsRef = useRef(0);
  const stageBottomRef = useRef<HTMLDivElement | null>(null);

  const charMap = useMemo(() => {
    const map = new Map<string, { char: StoryCharacter; color: string; side: "left" | "right" }>();
    story.characters.forEach((c, idx) => {
      map.set(c.id, {
        char: c,
        color: AVATAR_COLORS[idx % AVATAR_COLORS.length],
        side: idx % 2 === 1 ? "right" : "left",
      });
    });
    return map;
  }, [story.characters]);

  const totalBlocks = story.content_blocks.length;
  const toneTheme = getToneTheme(story.primary_tone);
  const isFinished = viewMode === "classic" || revealedCount >= totalBlocks;

  // Charger les recommandations sans IA
  useEffect(() => {
    const sessionId = getOrCreateStorySessionId();
    fetchStoryRecommendations(sessionId, story.id, 4)
      .then((res) => {
        setSuggestions(res.items || []);
        setRecVersion(res.recommendation_version || "rules-v1.0");
      })
      .catch(() => undefined);
  }, [story.id]);

  // Enregistrement reading_started + heartbeat actif (uniquement quand l'onglet est visible)
  useEffect(() => {
    if (!startedRef.current) {
      startedRef.current = true;
      trackStoryEvent({
        event_name: "reading_started",
        story_id: story.id,
        series_id: story.series_id,
        navigation_source: navigationSource,
        progress_milestone: Math.round((1 / Math.max(1, totalBlocks)) * 100),
      });
    }

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        activeSecondsRef.current += 5;
        trackStoryEvent({
          event_name: "active_reading_heartbeat",
          story_id: story.id,
          series_id: story.series_id,
          active_reading_seconds: 5,
          last_block_index: revealedCount - 1,
        });
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [story.id, story.series_id, navigationSource, totalBlocks, revealedCount]);

  // Suivi des paliers 25 / 50 / 75 / 100 %
  const reportProgress = useCallback(
    (pct: number, blockIdx: number) => {
      for (const milestone of [25, 50, 75]) {
        if (pct >= milestone && !sentMilestonesRef.current.has(milestone)) {
          sentMilestonesRef.current.add(milestone);
          trackStoryEvent({
            event_name: "reading_progress",
            story_id: story.id,
            series_id: story.series_id,
            progress_milestone: milestone,
            last_block_index: blockIdx,
          });
        }
      }
      if (pct >= 100 && !completedRef.current) {
        completedRef.current = true;
        trackStoryEvent({
          event_name: "reading_completed",
          story_id: story.id,
          series_id: story.series_id,
          progress_milestone: 100,
          active_reading_seconds: Math.max(3, activeSecondsRef.current),
          last_block_index: blockIdx,
        });
      }
    },
    [story.id, story.series_id],
  );

  // En Mode Scène, met à jour la progression à chaque bloc révélé
  useEffect(() => {
    if (viewMode !== "scene") return;
    const pct = Math.round((revealedCount / Math.max(1, totalBlocks)) * 100);
    reportProgress(pct, revealedCount - 1);
  }, [viewMode, revealedCount, totalBlocks, reportProgress]);

  // En Mode Classique, gère aussi les histoires courtes déjà entièrement visibles à l'écran
  useEffect(() => {
    if (viewMode !== "classic") return;
    const handleScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 60) {
        // Histoire courte entièrement visible : validation après 3 secondes de lecture active
        return;
      }
      const pct = Math.min(100, Math.round((window.scrollY / docHeight) * 100));
      reportProgress(pct, totalBlocks - 1);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    const shortStoryTimer = setTimeout(() => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 60 && document.visibilityState === "visible") {
        reportProgress(100, totalBlocks - 1);
      }
    }, 3000);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      clearTimeout(shortStoryTimer);
    };
  }, [viewMode, totalBlocks, reportProgress]);

  // Avancer au bloc suivant (avec micro-effet "est en train d'écrire..." en format chat)
  const advanceScene = useCallback(() => {
    if (revealedCount >= totalBlocks) {
      setAutoPlay(false);
      return;
    }
    const nextBlock = story.content_blocks[revealedCount];
    if (story.narrative_format === "chat" && nextBlock?.speaker_id) {
      const speaker = charMap.get(nextBlock.speaker_id)?.char.name || "Quelqu'un";
      setTypingSpeaker(speaker);
      setTimeout(() => {
        setTypingSpeaker(null);
        setRevealedCount((prev) => Math.min(totalBlocks, prev + 1));
      }, 420);
    } else {
      setRevealedCount((prev) => Math.min(totalBlocks, prev + 1));
    }
  }, [revealedCount, totalBlocks, story.content_blocks, story.narrative_format, charMap]);

  // Lecture automatique (Mode Vidéo-Texte ▶)
  useEffect(() => {
    if (!autoPlay || viewMode !== "scene") return;
    if (revealedCount >= totalBlocks) {
      setAutoPlay(false);
      return;
    }
    const current = story.content_blocks[revealedCount - 1];
    const words = current ? current.text.split(/\s+/).length : 12;
    const delayMs = Math.max(1500, Math.min(4800, Math.round((words * 210) / speed)));
    const timer = setTimeout(advanceScene, delayMs);
    return () => clearTimeout(timer);
  }, [autoPlay, viewMode, revealedCount, totalBlocks, story.content_blocks, speed, advanceScene]);

  // Raccourcis clavier (Espace / Flèche droite)
  useEffect(() => {
    if (viewMode !== "scene") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "Space" || e.code === "ArrowRight") {
        e.preventDefault();
        advanceScene();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode, advanceScene]);

  // Auto-scroll doux vers la dernière réplique révélée en mode Scène
  useEffect(() => {
    if (viewMode === "scene" && revealedCount > 1) {
      stageBottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [revealedCount, typingSpeaker, viewMode]);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/histoires/${encodeURIComponent(story.id)}`
      : `https://formation.koryxa.fr/histoires/${encodeURIComponent(story.id)}`;

  const handleWhatsappShare = () => {
    trackStoryEvent({
      event_name: "share_initiated",
      story_id: story.id,
      series_id: story.series_id,
      metadata: { channel: "whatsapp" },
    });
    const seriesPrefix = story.series ? `${story.series.title} · ` : "";
    const text = `*${seriesPrefix}${story.title}* — KORYXA Histoires\n\n_${story.hook}_\n\nLire la suite gratuitement :\n${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      trackStoryEvent({
        event_name: "link_copied",
        story_id: story.id,
        series_id: story.series_id,
      });
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const visibleBlocks =
    viewMode === "classic" ? story.content_blocks : story.content_blocks.slice(0, revealedCount);

  return (
    <article className="mx-auto max-w-3xl">
      {/* Barre supérieure épurée */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href={story.series ? `/histoires/series/${encodeURIComponent(story.series.id)}` : "/histoires"}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 shadow-2xs hover:border-[#00a86b] hover:text-[#008b58] transition"
        >
          <ArrowLeft size={14} /> {story.series ? "Tous les épisodes" : "Retour"}
        </Link>
        <button
          type="button"
          onClick={handleWhatsappShare}
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-[#008b58] hover:bg-[#00a86b] hover:text-white transition"
        >
          <Share2 size={13} /> Partager
        </button>
      </div>

      {/* En-tête éditorial centré et structuré */}
      <header className="mt-3.5 relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B2545] via-[#10345E] to-[#174D5C] px-5 py-7 sm:px-8 sm:py-9 text-center text-white shadow-[0_10px_30px_rgba(11,37,69,0.16)]">
        <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#00a86b]/25 blur-2xl" />
        <div className="relative flex flex-col items-center">
          {story.series ? (
            <Link
              href={`/histoires/series/${encodeURIComponent(story.series.id)}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/35 bg-white/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200 hover:bg-white/20 transition"
            >
              <Layers3 size={12} /> {story.series.title} · Épisode {story.episode_number}
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
              {THEME_LABELS[story.primary_theme] || story.primary_theme}
            </span>
          )}

          <h1 className="mt-3.5 font-serif text-2xl sm:text-4xl font-black tracking-tight text-white leading-snug max-w-2xl">
            {story.title}
          </h1>

          <p className="mt-2.5 text-sm sm:text-base text-slate-200/95 leading-relaxed max-w-xl">
            {story.hook}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] font-semibold text-slate-300">
            <span>{THEME_LABELS[story.primary_theme] || story.primary_theme}</span>
            <span className="opacity-50">·</span>
            <span>{TONE_LABELS[story.primary_tone] || story.primary_tone}</span>
            <span className="opacity-50">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-200">
              <Clock size={11} /> {story.reading_time_minutes} min de lecture
            </span>
            {story.setting && (
              <>
                <span className="opacity-50">·</span>
                <span>{story.setting}</span>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Barre de lecture compacte sur 1 seule ligne */}
      <div className="mt-3.5 flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-2.5 py-2 shadow-xs">
        <div className="inline-flex rounded-xl bg-slate-100 p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("scene")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              viewMode === "scene"
                ? "bg-[#00a86b] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            <Film size={13} /> Scène
          </button>
          <button
            type="button"
            onClick={() => {
              setAutoPlay(false);
              setViewMode("classic");
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              viewMode === "classic"
                ? "bg-[#0B2545] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            <BookOpen size={13} /> Classique
          </button>
        </div>

        {viewMode === "scene" && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (revealedCount >= totalBlocks) {
                  setRevealedCount(1);
                  setAutoPlay(true);
                } else {
                  setAutoPlay((p) => !p);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B2545] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#00a86b] transition"
            >
              {autoPlay ? <Pause size={12} /> : <Play size={12} />}
              <span>{autoPlay ? "Pause" : revealedCount >= totalBlocks ? "Rejouer" : "Auto"}</span>
            </button>
            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 1 ? 1.5 : 1))}
              className="rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-extrabold text-slate-700 hover:border-[#00a86b]"
              title="Vitesse de défilement"
            >
              {speed}x
            </button>
            {revealedCount > 1 && (
              <button
                type="button"
                onClick={() => {
                  setAutoPlay(false);
                  setRevealedCount(1);
                }}
                aria-label="Recommencer"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <RotateCcw size={13} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Zone de lecture / Scène interactive */}
      <section
        className={`mt-4 rounded-3xl border p-4 sm:p-7 shadow-sm transition-colors ${toneTheme.stageBg}`}
      >
        {/* Barre de progression segmentée façon Stories en Mode Scène */}
        {viewMode === "scene" && (
          <div className="mb-5 flex gap-1" aria-label="Progression de la scène">
            {story.content_blocks.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                  i < revealedCount ? "bg-[#00a86b]" : "bg-slate-300/40"
                }`}
              />
            ))}
          </div>
        )}

        {/* Distribution des personnages (badges discrets) */}
        {story.characters.length > 0 && (
          <div className="mb-5 flex flex-wrap items-center gap-2 pb-4 border-b border-current/10">
            {story.characters.map((ch) => {
              const info = charMap.get(ch.id);
              return (
                <span
                  key={ch.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 text-[11px] font-bold"
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-black ${
                      info?.color || "bg-slate-700 text-white"
                    }`}
                  >
                    {getInitials(ch.name)}
                  </span>
                  <span>{ch.name}</span>
                  {ch.role && <span className={`font-normal ${toneTheme.mutedText}`}>· {ch.role}</span>}
                </span>
              );
            })}
          </div>
        )}

        {/* Blocs de contenu (texte pur échappé par React, zéro HTML injecté) */}
        <div className="space-y-3.5">
          {visibleBlocks.map((block) => {
            if (block.type === "narration") {
              return (
                <div
                  key={block.order_index}
                  className={`rounded-2xl border px-4 py-3.5 text-sm sm:text-[15px] leading-relaxed ${toneTheme.narrationCls}`}
                >
                  {block.text}
                </div>
              );
            }

            const speakerInfo = block.speaker_id ? charMap.get(block.speaker_id) : undefined;
            const speakerName = speakerInfo?.char.name || "Intervenant";
            const isRight = story.narrative_format === "chat" && speakerInfo?.side === "right";

            return (
              <div
                key={block.order_index}
                className={`flex items-end gap-2.5 ${isRight ? "flex-row-reverse" : ""}`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-black shadow-xs ${
                    speakerInfo?.color || "bg-slate-700 text-white"
                  }`}
                >
                  {getInitials(speakerName)}
                </span>
                <div
                  className={`max-w-[85%] rounded-2xl border px-4 py-3 shadow-xs ${
                    isRight
                      ? `${toneTheme.bubbleRight} rounded-br-sm`
                      : `${toneTheme.bubbleLeft} rounded-bl-sm`
                  }`}
                >
                  <p
                    className={`text-[11px] font-extrabold mb-1 ${
                      isRight ? "text-white/85" : "text-[#008b58]"
                    }`}
                  >
                    {speakerName}
                  </p>
                  <p className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-line">
                    {block.text}
                  </p>
                </div>
              </div>
            );
          })}

          {/* Micro-indicateur "est en train d'écrire..." en format Chat */}
          {typingSpeaker && (
            <div className="flex items-center gap-2 text-xs font-semibold text-[#00a86b] pl-2">
              <span>{typingSpeaker} est en train d&apos;écrire</span>
              <span className="inline-flex gap-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00a86b] animate-bounce" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#00a86b] animate-bounce [animation-delay:120ms]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#00a86b] animate-bounce [animation-delay:240ms]" />
              </span>
            </div>
          )}
          <div ref={stageBottomRef} />
        </div>

        {/* Bouton Tap-to-Advance en Mode Scène */}
        {viewMode === "scene" && revealedCount < totalBlocks && (
          <div className="mt-6 pt-4 border-t border-current/10 flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              type="button"
              onClick={advanceScene}
              className="inline-flex min-h-12 w-full sm:w-auto flex-1 items-center justify-center gap-2 rounded-2xl bg-[#00a86b] px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#008b58] active:scale-[0.99] transition"
            >
              <span>Suite ({revealedCount}/{totalBlocks})</span>
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setRevealedCount(totalBlocks);
              }}
              className={`text-xs font-bold underline underline-offset-2 ${toneTheme.mutedText} hover:text-[#00a86b]`}
            >
              Tout afficher d&apos;un coup
            </button>
          </div>
        )}
      </section>

      {/* Actions de fin : Réaction (Aimé/Pas aimé), Demande d'épisode suivant, Incitation forte au partage */}
      {isFinished && (
        <section className="mt-6 space-y-5">
          {/* 1. Avis lecteur & Demande de suite */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs space-y-5">
            <div className="text-center">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#008b58]">
                {story.series ? `Fin de l’épisode ${story.episode_number}` : "Fin de l’histoire"}
              </p>
              <h2 className="mt-1 font-serif text-xl sm:text-2xl font-black text-[#0B2545]">
                Tu as aimé {story.series ? "cet épisode" : "cette histoire"} ?
              </h2>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => handleReaction("liked")}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2 text-xs sm:text-sm font-bold transition ${
                    reaction === "liked"
                      ? "bg-[#00a86b] text-white shadow-md"
                      : "border border-slate-200 bg-[#F4F7FA] text-[#0B2545] hover:border-[#00a86b] hover:text-[#008b58]"
                  }`}
                >
                  <ThumbsUp size={15} /> {reaction === "liked" ? "J’ai aimé !" : "J’ai aimé"}
                </button>
                <button
                  type="button"
                  onClick={() => handleReaction("disliked")}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2 text-xs sm:text-sm font-bold transition ${
                    reaction === "disliked"
                      ? "bg-slate-800 text-white shadow-md"
                      : "border border-slate-200 bg-[#F4F7FA] text-slate-600 hover:border-slate-400"
                  }`}
                >
                  <ThumbsDown size={15} /> {reaction === "disliked" ? "Avis noté" : "Pas trop aimé"}
                </button>
              </div>
            </div>

            {/* Demande d'épisode suivant (si série sans épisode suivant publié, ou fin d'histoire) */}
            {!story.next_episode && (
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 text-center">
                <p className="text-xs sm:text-sm font-extrabold text-[#0B2545]">
                  {story.series
                    ? `Tu veux lire l’épisode ${(story.episode_number || 1) + 1} rapidement ?`
                    : "Tu veux une suite à cette histoire ?"}
                </p>
                <button
                  type="button"
                  onClick={handleRequestNextEpisode}
                  disabled={requestedNext}
                  className={`mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 py-2 text-xs sm:text-sm font-bold transition ${
                    requestedNext
                      ? "bg-[#00a86b] text-white cursor-default"
                      : "bg-[#0B2545] text-white hover:bg-[#00a86b] shadow-sm"
                  }`}
                >
                  {requestedNext ? <Check size={15} /> : <Flame size={15} />}
                  {requestedNext
                    ? "Demande enregistrée ! Active les alertes ci-dessous."
                    : story.series
                    ? `Je veux l’épisode ${(story.episode_number || 1) + 1} !`
                    : "Je veux la suite !"}
                </button>
              </div>
            )}

            {/* 2. Incitation forte au partage */}
            <div className="rounded-2xl bg-gradient-to-br from-[#0B2545] via-[#10345E] to-[#007A50] p-5 text-white text-center">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-200">
                Fais découvrir l’histoire
              </p>
              <h3 className="mt-1 font-serif text-lg sm:text-xl font-black text-white">
                Partage {story.series ? "cet épisode" : "cette histoire"} à un proche !
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-200 max-w-md mx-auto leading-relaxed">
                Envoie le lien sur WhatsApp ou dans un groupe pour voir ce qu’ils pensent de cette fin. C’est gratuit et sans inscription !
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleWhatsappShare}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#00a86b] px-5 py-2 text-xs sm:text-sm font-bold text-white shadow-md hover:bg-[#008b58] transition"
                >
                  <Share2 size={15} /> Partager sur WhatsApp
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-white/20 transition"
                >
                  {copied ? <Check size={15} className="text-emerald-300" /> : <Copy size={15} />}
                  {copied ? "Lien copié !" : "Copier le lien"}
                </button>
              </div>
            </div>

            {/* Navigation entre épisodes publiés d'une série */}
            {(story.previous_episode || story.next_episode) && (
              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                {story.previous_episode ? (
                  <Link
                    href={`/histoires/${encodeURIComponent(story.previous_episode.id)}?source=series_nav`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#008b58]"
                  >
                    <ArrowLeft size={14} /> Ép. {story.previous_episode.episode_number} : {story.previous_episode.title}
                  </Link>
                ) : (
                  <span />
                )}
                {story.next_episode && (
                  <Link
                    href={`/histoires/${encodeURIComponent(story.next_episode.id)}?source=next_episode`}
                    onClick={() =>
                      trackStoryEvent({
                        event_name: "next_episode_clicked",
                        story_id: story.next_episode!.id,
                        series_id: story.series_id,
                      })
                    }
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-[#00a86b] transition"
                  >
                    <span>Épisode suivant (Ép. {story.next_episode.episode_number})</span>
                    <ArrowRight size={14} />
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Alerte notifications pour les prochains épisodes et histoires */}
          <StoryNotifyBanner
            contextLabel={
              story.series
                ? `les prochains épisodes de « ${story.series.title} »`
                : "les nouvelles histoires KORYXA"
            }
          />

          {/* Invitation discrète et séparée du récit vers la formation gratuite */}
          <aside className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00a86b]/15 text-[#008b58]">
                <GraduationCap size={20} />
              </span>
              <div>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                  Découvrir aussi KORYXA Formation (100 % gratuit pour commencer)
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Testez nos 10 modules pratiques Data &amp; Python directement dans votre navigateur, sans inscription payante.
                </p>
              </div>
            </div>
            <Link
              href="/formation-gratuite?source=stories_footer"
              onClick={() =>
                trackStoryEvent({
                  event_name: "free_course_clicked",
                  story_id: story.id,
                  series_id: story.series_id,
                  navigation_source: "story_end_banner",
                })
              }
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#00a86b] px-4 py-2 text-xs font-bold text-white hover:bg-[#008b58] transition"
            >
              Essayer gratuitement <ArrowRight size={14} />
            </Link>
          </aside>

          {/* Suggestions d'autres histoires (moteur sans IA) */}
          {suggestions.length > 0 && (
            <div className="pt-2">
              <h3 className="text-base font-extrabold text-slate-950">À lire ensuite</h3>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {suggestions.map((item, idx) => (
                  <Link
                    key={item.id}
                    href={`/histoires/${encodeURIComponent(item.id)}?source=story_suggestion`}
                    onClick={() =>
                      trackStoryEvent({
                        event_name: "suggestion_opened",
                        story_id: item.id,
                        series_id: item.series_id,
                        navigation_source: "story_end_suggestions",
                        suggestion_slot: `end_rec_${idx + 1}`,
                        recommendation_version: recVersion,
                      })
                    }
                    className="group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs hover:border-[#00a86b] hover:shadow-md transition"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[#008b58]">
                        {item.recommendation_reason || THEME_LABELS[item.primary_theme]}
                      </span>
                      <span className="text-slate-400">{item.reading_time_minutes} min</span>
                    </div>
                    <h4 className="mt-2 text-sm font-extrabold text-slate-950 group-hover:text-[#008b58] transition">
                      {item.title}
                    </h4>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">{item.hook}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </article>
  );
}
