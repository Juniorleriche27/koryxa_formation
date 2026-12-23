"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Layers3, Play } from "lucide-react";
import StoriesShell from "@/components/stories/StoriesShell";
import { API_BASE_URL } from "@/lib/api";
import { SeriesDetail, getOrCreateStorySessionId } from "@/lib/storiesApi";

export default function SeriesDetailPage() {
  const params = useParams();
  const seriesId = String(params?.id || "");
  const [series, setSeries] = useState<SeriesDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundErr, setNotFoundErr] = useState(false);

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
            <section className="mt-4 rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-0.5 text-white">
                  <Layers3 size={12} /> Série · {series.episodes.length} épisode{series.episodes.length > 1 ? "s" : ""} publié{series.episodes.length > 1 ? "s" : ""}
                </span>
                {series.is_demo && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800">Démo</span>
                )}
              </div>

              <h1 className="mt-3 font-serif text-2xl sm:text-4xl font-black text-slate-950">
                {series.title}
              </h1>
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{series.premise}</p>
              {series.setting && (
                <p className="mt-2 text-xs font-semibold text-slate-400">📍 {series.setting}</p>
              )}

              <div className="mt-5">
                <Link
                  href={`/histoires/${encodeURIComponent(series.resume_story_id)}?source=series_resume`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#00a86b] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#008b58] transition"
                >
                  <Play size={15} />
                  {series.episodes.some((e) => e.reader_progress_pct > 0)
                    ? "Reprendre la série"
                    : "Commencer l'épisode 1"}
                </Link>
              </div>
            </section>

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
