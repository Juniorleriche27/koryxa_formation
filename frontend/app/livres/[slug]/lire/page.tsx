"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, BookOpen, Download, Loader2, Lock, LogIn } from "lucide-react";
import { booksAPI } from "@/lib/api";
import { getFallbackBookBySlug } from "@/lib/booksCatalog";

function DynamicBookInteractiveReaderContent() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const slug = decodeURIComponent(params?.slug || "");
  const dlToken = searchParams.get("dl_token")?.trim() || "";
  const fallback = getFallbackBookBySlug(slug);

  const [title, setTitle] = useState(fallback?.title || "Ouvrage KORYXA");
  const [status, setStatus] = useState<"loading" | "allowed" | "unauthenticated" | "locked">("loading");

  useEffect(() => {
    if (!slug) return;

    booksAPI
      .getBook(slug)
      .then(({ data }) => {
        if (data?.title) setTitle(data.title);
      })
      .catch(() => undefined);

    booksAPI
      .getAccess(slug, dlToken || undefined)
      .then(({ data }) => {
        if (data?.has_access) {
          setStatus("allowed");
        } else if (!data?.authenticated) {
          setStatus("unauthenticated");
        } else {
          setStatus("locked");
        }
      })
      .catch(() => setStatus("locked"));
  }, [slug, dlToken]);

  const tokenQuery = dlToken ? `?dl_token=${encodeURIComponent(dlToken)}` : "";

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-xs text-sm font-bold text-[#0B2545]">
          <Loader2 size={18} className="animate-spin text-[#00A86B]" />
          Vérification de votre accès à l’édition interactive...
        </div>
      </div>
    );
  }

  if (status !== "allowed") {
    return (
      <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <Lock size={22} />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#0B2545]">
            Accès réservé aux lecteurs autorisés
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {status === "unauthenticated"
              ? `Connectez-vous à votre compte KORYXA pour ouvrir l’édition interactive de « ${title} ».`
              : "Votre compte ne dispose pas encore d’un achat confirmé pour ce livre. Finalisez votre commande pour débloquer l’édition interactive et le PDF téléchargeable."}
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            {status === "unauthenticated" ? (
              <Link
                href={`/login?next=${encodeURIComponent(`/livres/${slug}/lire`)}`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0B2545] px-5 text-sm font-bold text-white transition hover:bg-[#133560]"
              >
                <LogIn size={16} /> Se connecter à KORYXA
              </Link>
            ) : (
              <Link
                href={`/checkout?book=${encodeURIComponent(slug)}`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#00A86B] px-5 text-sm font-bold text-white transition hover:bg-[#008B58]"
              >
                <BookOpen size={16} /> Acheter le livre
              </Link>
            )}
            <Link
              href={`/livres/${encodeURIComponent(slug)}`}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-bold text-slate-700 hover:border-[#00A86B]"
            >
              <ArrowLeft size={14} /> Retour à la fiche du livre
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0B2545] overflow-hidden">
      <header className="shrink-0 h-13 border-b border-white/10 bg-[#0B2545] px-3 sm:px-5 flex items-center justify-between gap-3 text-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={dlToken ? `/livres/${encodeURIComponent(slug)}` : "/dashboard"}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <ArrowLeft size={14} /> <span className="hidden sm:inline">{dlToken ? "Retour" : "Mon Espace"}</span>
          </Link>
          <span className="truncate text-xs sm:text-sm font-bold text-white/90">
            {title} — Édition interactive
          </span>
        </div>

        <a
          href={`/api/books/${encodeURIComponent(slug)}/pdf${tokenQuery}`}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[#00A86B] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#008B58]"
        >
          <Download size={14} /> <span className="hidden sm:inline">Télécharger le PDF</span>
          <span className="sm:hidden">PDF</span>
        </a>
      </header>

      <iframe
        title={`${title} — Édition interactive KORYXA`}
        src={`/api/books/${encodeURIComponent(slug)}/interactive${tokenQuery}`}
        className="flex-1 w-full border-0 bg-white"
        sandbox="allow-scripts allow-same-origin"
      />
    </div>
  );
}

export default function DynamicBookInteractiveReaderPage() {
  return (
    <Suspense fallback={null}>
      <DynamicBookInteractiveReaderContent />
    </Suspense>
  );
}
