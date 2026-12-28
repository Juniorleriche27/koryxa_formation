"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, MessageSquare, RotateCcw, Send, User, X } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { aiAPI, getApiErrorMessage } from "@/lib/api";

interface Message {
  role: "user" | "assistant";
  message: string;
}

interface AIAssistantProps {
  moduleId: string;
  moduleTitle: string;
  courseSlug?: string;
  courseTitle?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SUGGESTIONS_BY_COURSE: Record<string, string[]> = {
  "sql-data-analyst": [
    "Résume-moi les notions clés de ce module SQL",
    "Donne-moi un exemple concret sur les tables ventes et produits",
    "Aide-moi à démarrer l'exercice sans me donner la réponse directe",
  ],
  "python-data-analyst": [
    "Résume-moi les concepts clés de ce module Python",
    "Donne-moi un exemple commenté avec Pandas",
    "Quelles sont les erreurs classiques à éviter ici ?",
  ],
  "excel-data-analyst": [
    "Explique-moi simplement les formules clés de ce module",
    "Donne-moi un cas pratique Excel étape par étape",
    "Quelle erreur éviter dans mes tableaux ou TCD ?",
  ],
  "power-bi-data-analyst": [
    "Explique-moi le concept clé Power BI / DAX de ce module",
    "Comment structurer proprement mon modèle en étoile ?",
    "Donne-moi un exemple concret de mesure DAX",
  ],
  "statistics-data-science-python": [
    "Explique-moi simplement la notion statistique de ce module",
    "Comment interpréter correctement le résultat dans un cas métier ?",
    "Donne-moi un exemple Python simple et commenté",
  ],
  "machine-learning-python": [
    "Explique-moi l'algorithme ou la méthode de ce module",
    "Comment éviter le surapprentissage et le data leakage ?",
    "Donne-moi un exemple propre avec scikit-learn",
  ],
  "data-engineering-python-sql": [
    "Explique-moi l'architecture du pipeline dans ce module",
    "Comment rendre ce traitement fiable et idempotent ?",
    "Quelles bonnes pratiques appliquer en production ?",
  ],
  "llm-rag": [
    "Explique-moi simplement ce mécanisme RAG",
    "Comment améliorer la pertinence des passages récupérés ?",
    "Quels risques de sécurité ou d'hallucination surveiller ?",
  ],
};

const DEFAULT_SUGGESTIONS = [
  "Résume-moi l'essentiel de ce module",
  "Donne-moi un exemple concret et simple",
  "Guide-moi étape par étape sur l'exercice",
];

export default function AIAssistant({
  moduleId,
  moduleTitle,
  courseSlug = "python-data-analyst",
  courseTitle = "KORYXA Formation",
  open,
  onOpenChange,
}: AIAssistantProps) {
  const [history, setHistory] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setHistory([]);
    setInput("");
    setLoading(false);
  }, [moduleId]);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [history, loading, open]);

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => inputRef.current?.focus(), 220);
      return () => clearTimeout(timer);
    }
  }, [open]);

  const sendMessage = async (rawText?: string) => {
    const question = (rawText ?? input).trim();
    if (!question || loading) return;
    setInput("");
    const userMsg: Message = { role: "user", message: question };
    const nextHistory = [...history, userMsg];
    setHistory(nextHistory);
    setLoading(true);

    try {
      const compactHistory = nextHistory.slice(-10).map((m) => ({
        role: m.role,
        message: m.message.slice(0, 1800),
      }));
      const res = await aiAPI.chat(moduleId, question.slice(0, 1900), compactHistory, courseSlug);
      const answer = String(res.data?.answer || "").trim() || "Je n'ai pas pu formuler de réponse. Réessaie.";
      setHistory((prev) => [...prev, { role: "assistant", message: answer }]);
    } catch (err) {
      const detail = getApiErrorMessage(err);
      setHistory((prev) => [
        ...prev,
        {
          role: "assistant",
          message: `Le Tuteur rencontre un souci temporaire (${detail}). Réessaie dans quelques secondes.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const suggestions = SUGGESTIONS_BY_COURSE[courseSlug] || DEFAULT_SUGGESTIONS;

  const panelBody = (
    <div className="flex h-full w-full flex-col overflow-hidden bg-white">
      {/* En-tête fixe du panneau */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 bg-[#F8FAFC] px-4 py-3.5 shrink-0">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B2545] text-sm font-black tracking-tight text-white shadow-2xs">
            K
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-extrabold text-[#0B2545] leading-tight">Tuteur KORYXA</p>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#008b58] truncate max-w-[140px]">
                Spécialisé
              </span>
            </div>
            <p
              className="truncate text-[11px] font-medium text-slate-500 mt-0.5"
              title={`${courseTitle} · ${moduleTitle}`}
            >
              {moduleTitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setHistory([])}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-[#0B2545] transition"
              title="Nouvelle discussion"
            >
              <RotateCcw size={15} />
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-[#0B2545] transition"
            title="Fermer le panneau"
            aria-label="Fermer le Tuteur"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Zone des messages : SEULE cette zone défile */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 min-h-0">
        {history.length === 0 && (
          <div className="space-y-4 py-2">
            <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#008b58]">
                {courseTitle}
              </p>
              <p className="mt-1.5 text-sm font-bold text-[#0B2545] leading-snug">
                Je connais tes leçons et exercices de ce module.
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Pose une question sur une notion, colle une erreur ou demande un indice sur un exercice tout en gardant le cours sous les yeux.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                Questions rapides
              </p>
              {suggestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 hover:border-[#00a86b] hover:bg-emerald-50/50 hover:text-[#0B2545] transition"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {history.map((msg, i) => (
          <div key={i} className={`flex gap-2.5 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
            <div
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                msg.role === "user"
                  ? "bg-[#00a86b] text-white"
                  : "bg-[#0B2545] text-white"
              }`}
            >
              {msg.role === "user" ? <User size={13} /> : "K"}
            </div>

            <div
              className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed ${
                msg.role === "user"
                  ? "bg-[#0B2545] text-white rounded-tr-sm font-medium"
                  : "bg-[#F8FAFC] text-slate-800 border border-slate-200/80 rounded-tl-sm"
              }`}
            >
              {msg.role === "assistant" ? (
                <div className="space-y-2 break-words [&_p]:my-1 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-4 [&_strong]:font-bold [&_strong]:text-[#0B2545] [&_h3]:text-sm [&_h3]:font-extrabold [&_h3]:text-[#0B2545] [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-[#0B1528] [&_pre]:p-3 [&_pre]:text-xs [&_pre]:text-slate-100 [&_code]:rounded [&_code]:bg-slate-200/80 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[11px] [&_code]:text-[#0B2545] [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-slate-100">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.message}</ReactMarkdown>
                </div>
              ) : (
                <p className="whitespace-pre-wrap break-words">{msg.message}</p>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0B2545] text-[11px] font-black text-white">
              K
            </div>
            <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-slate-500">
              <Loader2 size={14} className="animate-spin text-[#00a86b]" />
              <span>Réflexion en cours…</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Zone de saisie FIXE tout en bas du panneau */}
      <div className="border-t border-slate-200/80 bg-white p-3 shrink-0">
        <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-1.5 focus-within:border-[#00a86b] focus-within:bg-white transition">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Pose une question sur ce module…"
            rows={2}
            className="flex-1 resize-none border-0 bg-transparent px-2.5 py-1.5 text-xs sm:text-sm text-[#0B2545] placeholder:text-slate-400 outline-none focus:outline-none focus-visible:outline-none focus:ring-0"
          />
          <button
            type="button"
            onClick={() => sendMessage()}
            disabled={!input.trim() || loading}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#00a86b] text-white shadow-2xs transition hover:bg-[#008b58] disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Envoyer"
          >
            <Send size={15} />
          </button>
        </div>
        <p className="mt-1.5 text-center text-[10px] font-medium text-slate-400">
          Tuteur KORYXA · Entrée pour envoyer
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Bouton flottant discret quand le panneau est fermé */}
      {!open && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          className="fixed bottom-[136px] right-3 md:bottom-[84px] md:right-5 z-[55] inline-flex items-center gap-2 rounded-full bg-[#0B2545] px-4 py-3 text-xs font-extrabold text-white shadow-xl ring-2 ring-white hover:bg-[#00a86b] transition"
          title="Ouvrir le Tuteur du module"
        >
          <MessageSquare size={17} className="text-emerald-300" />
          <span className="hidden sm:inline">Tuteur</span>
        </button>
      )}

      {/* DESKTOP (lg+) : Spacer dynamique dans le flux flex pour repousser le site vers la gauche */}
      <div
        aria-hidden="true"
        className={`hidden lg:block shrink-0 transition-[width] duration-300 ease-out ${
          open ? "w-[380px] xl:w-[420px]" : "w-0"
        }`}
      />

      {/* DESKTOP (lg+) : Panneau latéral FIXE à l'écran (ne défile JAMAIS avec le body, zone de saisie collée en bas) */}
      <aside
        aria-label="Panneau Tuteur KORYXA"
        aria-hidden={!open}
        className={`hidden lg:flex fixed top-[61px] right-0 bottom-0 z-[60] w-[380px] xl:w-[420px] flex-col border-l border-slate-200/80 bg-white shadow-[-4px_0_24px_rgba(11,37,69,0.08)] transition-transform duration-300 ease-out ${
          open ? "translate-x-0 pointer-events-auto" : "translate-x-full pointer-events-none"
        }`}
      >
        {panelBody}
      </aside>

      {/* MOBILE / TABLETTE (< lg) : Tiroir plein écran fixe */}
      {open && (
        <div className="fixed inset-0 z-[70] flex lg:hidden bg-[#0B1528]/50 backdrop-blur-xs">
          <div className="ml-auto flex h-full w-full sm:max-w-md flex-col bg-white shadow-2xl">
            {panelBody}
          </div>
        </div>
      )}
    </>
  );
}
