"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock, Copy, Layers3, Play, Share2 } from "lucide-react";
import StoriesShell from "@/components/stories/StoriesShell";
import StoryNotifyBanner from "@/components/stories/StoryNotifyBanner";
import { API_BASE_URL } from "@/lib/api";
import { SeriesDetail, getOrCreateStorySessionId } from "@/lib/storiesApi";

export default function SeriesDetailPage() {
  const params = useParams();
  const seriesId = String(params?.id || "");
  const [series, setSeries] = useState<SeriesDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundErr, setNotFoundErr] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!seriesId) return;
    const sid = getOrCreateStorySessionId();
    fetch(
      `${API_BASE_URL}/stories/series/${encodeURIComponent(seriesId)}?session_id=${encodeURIComponent(sid)}`,
      { cache: "no-store" },
    )
      .then(async (res) => {
        if (!res.ok) {
          setNotFoundErr(true);
          return;
        }
        setSeries((await res.json()) as SeriesDetail);
      })
      .catch(() => setNotFoundErr(true))
      .finally(() => setLoading(false));
  }, [seriesId]);

  return (
    <StoriesShell>
      <div className="mx-auto max-w-4xl">
        <Link
          href="/histoires"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#008b58]"
        >
          <ArrowLeft size={14} /> Retour aux histoires
        </Link>

        {loading ? (
          <div className="mt-6 h-56 rounded-3xl border border-slate-200/80 bg-white animate-pulse" />
        ) : notFoundErr || !series ? (
          <div className="mt-6 rounded-3xl border border-slate-200/80 bg-white p-8 text-center">
            <h1 className="font-serif text-xl font-black text-slate-950">Série introuvable</h1>
            <p className="mt-2 text-xs text-slate-600">
              Cette série n&apos;existe pas ou n&apos;est pas encore publiée.
            </p>
          </div>
        ) : (
          <>
            <section className="mt-4 relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B2545] via-[#10345E] to-[#174D5C] px-6 py-8 sm:px-10 sm:py-10 text-center text-white shadow-[0_10px_30px_rgba(11,37,69,0.16)]">
              <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#00a86b]/25 blur-2xl" />
              <div className="relative flex flex-col items-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/35 bg-white/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                  <Layers3 size={12} /> Série KORYXA · {series.episodes.length} épisode{series.episodes.length > 1 ? "s" : ""} publié{series.episodes.length > 1 ? "s" : ""}
                </span>

                <h1 className="mt-4 font-serif text-2xl sm:text-4xl font-black text-white leading-tight max-w-2xl">
                  {series.title}
                </h1>
                <p className="mt-3 text-sm sm:text-base text-slate-200/95 leading-relaxed max-w-xl">
                  {series.premise}
                </p>
                {series.setting && (
                  <p className="mt-2 text-xs font-semibold text-emerald-200/80">{series.setting}</p>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  <Link
                    href={`/histoires/${encodeURIComponent(series.resume_story_id)}?source=series_resume`}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#00a86b] px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md hover:bg-[#008b58] transition"
                  >
                    <Play size={15} />
                    {series.episodes.some((e) => e.reader_progress_pct > 0)
                      ? "Reprendre la série"
                      : "Commencer l’épisode 1"}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}/histoires/series/${encodeURIComponent(series.id)}`;
                      const txt = `*${series.title}* — Série KORYXA\n\n_${series.premise}_\n\nLire les épisodes gratuitement :\n${url}`;
                      window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, "_blank", "noopener,noreferrer");
                    }}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition"
                  >
                    <Share2 size={14} /> Partager
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          `${window.location.origin}/histoires/series/${encodeURIComponent(series.id)}`,
                        );
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      } catch {
                        // ignore
                      }
                    }}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition"
                  >
                    {copied ? <Check size={14} className="text-emerald-300" /> : <Copy size={14} />}
                    {copied ? "Lien copié" : "Copier le lien"}
                  </button>
                </div>
              </div>
            </section>

            <div className="mt-4">
              <StoryNotifyBanner contextLabel={`la série « ${series.title} » et les nouvelles histoires`} />
            </div>

            <section className="mt-6 space-y-3">
              <h2 className="font-serif text-xl font-black text-slate-950">Épisodes publiés</h2>
              {series.episodes.map((ep) => (
                <Link
                  key={ep.id}
                  href={`/histoires/${encodeURIComponent(ep.id)}?source=series_list`}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs hover:border-[#00a86b] hover:shadow-md transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] font-bold">
                      <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[#008b58]">
                        Épisode {ep.episode_number}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Clock size={11} /> {ep.reading_time_minutes} min
                      </span>
                      {ep.reader_completed && (
                        <span className="inline-flex items-center gap-1 text-[#008b58]">
                          <CheckCircle2 size={12} /> Lu
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 font-serif text-lg font-extrabold text-slate-950 group-hover:text-[#008b58]">
                      {ep.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">{ep.hook}</p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white group-hover:bg-[#00a86b] transition w-fit">
                    Lire <ArrowRight size={13} />
                  </span>
                </Link>
              ))}
            </section>
          </>
        )}
      </div>
    </StoriesShell>
  );
}
