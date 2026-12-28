"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowRight, CheckCircle2, ClipboardCheck, Loader2, RefreshCw, Trophy, XCircle } from "lucide-react";
import { getApiErrorMessage, validationAPI } from "@/lib/api";

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  difficulty?: "debutant" | "intermediaire" | "avance";
  skill?: string;
}

export interface QuizResult {
  score: number;
  max_score: number;
  pass_score: number;
  passed: boolean;
  module_validated: boolean;
  correct_count: number;
  total_questions: number;
  review_sections: string[];
  feedback: string;
  explanations?: string[];
}

interface QuizBlockProps {
  moduleId: string;
  passScore?: number;
  isValidated?: boolean;
  bestScore?: number | null;
  nextModuleHref?: string | null;
  nextModuleTitle?: string | null;
  onValidated?: (result?: QuizResult) => void;
}

const difficultyLabel = {
  debutant: "Débutant",
  intermediaire: "Intermédiaire",
  avance: "Avancé",
};

function getOptionLetter(option: string) {
  const first = option.trim().charAt(0).toUpperCase();
  return ["A", "B", "C", "D"].includes(first) ? first : "";
}

export default function QuizBlock({
  moduleId,
  passScore = 12,
  isValidated = false,
  bestScore = null,
  nextModuleHref = null,
  nextModuleTitle = null,
  onValidated,
}: QuizBlockProps) {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadQuiz = async () => {
    setLoading(true);
    setError("");
    setQuestions([]);
    setAnswers({});
    setResult(null);

    try {
      const response = await validationAPI.getQuiz(moduleId);
      setQuestions(response.data.questions || []);
    } catch (err) {
      setError(`Impossible de charger le QCM. ${getApiErrorMessage(err)}`);
    } finally {
      setLoading(false);
    }
  };

  const submitQuiz = async () => {
    setSubmitting(true);
    setError("");

    try {
      const response = await validationAPI.submitQuiz(moduleId, answers);
      setResult(response.data);
      if (response.data?.module_validated) {
        onValidated?.(response.data);
      }
    } catch (err) {
      setError(`Impossible de corriger le QCM. ${getApiErrorMessage(err)}`);
    } finally {
      setSubmitting(false);
    }
  };

  const allAnswered = questions.length > 0 && Object.keys(answers).length === questions.length;

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-[0_2px_14px_rgba(11,37,69,0.05)]">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
            <ClipboardCheck size={20} />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
              Validation certifiante
            </p>
            <h3 className="text-xl sm:text-2xl font-extrabold text-[#0B2545] tracking-tight">
              QCM de validation du module
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Score minimum requis : <strong className="text-[#0B2545]">{passScore}/20</strong>. En cas d&apos;échec, les notions à revoir s&apos;affichent immédiatement.
            </p>
          </div>
        </div>
        {isValidated && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-extrabold text-[#008b58] shrink-0">
            <CheckCircle2 size={14} /> Module validé
          </span>
        )}
      </div>

      {questions.length === 0 && !loading && !error && (
        isValidated ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#00a86b] text-white shadow-xs">
                  <Trophy size={22} />
                </span>
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#008b58]">
                    Déjà validé{typeof bestScore === "number" ? ` · Meilleur score : ${bestScore}/20` : ""}
                  </p>
                  <p className="mt-1 text-base font-extrabold text-[#0B2545]">
                    Tu as déjà réussi ce QCM ! Le module suivant est débloqué.
                  </p>
                  {nextModuleTitle && (
                    <p className="mt-0.5 text-xs font-medium text-slate-600">
                      Suite disponible : {nextModuleTitle}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {nextModuleHref && (
                  <Link
                    href={nextModuleHref}
                    className="inline-flex items-center gap-2 rounded-full bg-[#00a86b] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#008b58] transition"
                  >
                    Module suivant <ArrowRight size={15} />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={loadQuiz}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] transition"
                >
                  <RefreshCw size={13} /> Refaire pour réviser
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={loadQuiz}
            className="inline-flex items-center gap-2.5 rounded-full bg-[#00a86b] px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#008b58] transition"
          >
            <ClipboardCheck size={17} />
            Commencer le QCM
          </button>
        )
      )}

      {loading && (
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-5 py-4 text-slate-600">
          <Loader2 size={18} className="animate-spin text-[#00a86b]" />
          <span className="text-sm font-semibold">Chargement du QCM…</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800">
          <div className="flex items-start gap-2.5">
            <XCircle size={18} className="mt-0.5 shrink-0" />
            <p className="text-sm font-medium leading-6">{error}</p>
          </div>
          <button
            type="button"
            onClick={loadQuiz}
            className="mt-2.5 text-xs font-extrabold underline hover:text-rose-950"
          >
            Réessayer
          </button>
        </div>
      )}

      <AnimatePresence>
        {questions.length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            {questions.map((question, index) => {
              const userAnswer = answers[question.id];
              const disabled = Boolean(result) || submitting;

              return (
                <div
                  key={question.id}
                  className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5"
                >
                  <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <span className="rounded-full bg-[#0B2545] px-2.5 py-0.5 text-white">
                      Question {index + 1}/{questions.length}
                    </span>
                    {question.difficulty && <span>{difficultyLabel[question.difficulty]}</span>}
                    {question.skill && <span>· {question.skill}</span>}
                  </div>

                  <p className="mb-4 text-sm sm:text-base font-bold leading-relaxed text-[#0B2545]">
                    {question.question}
                  </p>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {question.options.map((option) => {
                      const letter = getOptionLetter(option);
                      const selected = userAnswer === letter;
                      const cls = selected
                        ? "border-[#00a86b] bg-emerald-50 text-[#0B2545] ring-2 ring-[#00a86b]/20"
                        : "border-slate-200 bg-white text-slate-700 hover:border-[#0B2545]/40 hover:text-[#0B2545]";

                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => !disabled && setAnswers({ ...answers, [question.id]: letter })}
                          disabled={disabled}
                          className={`rounded-xl border px-4 py-3 text-left text-xs sm:text-sm font-semibold leading-6 transition ${cls}`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {!result ? (
              <button
                type="button"
                onClick={submitQuiz}
                disabled={!allAnswered || submitting}
                className="w-full rounded-full bg-[#0B2545] py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#00a86b] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {submitting
                  ? "Correction en cours…"
                  : allAnswered
                  ? "Valider mon QCM"
                  : `Réponds à toutes les questions (${Object.keys(answers).length}/${questions.length})`}
              </button>
            ) : (
              <div
                className={`rounded-2xl border p-6 text-center ${
                  result.passed
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-amber-200 bg-amber-50"
                }`}
              >
                {result.passed ? (
                  <Trophy size={38} className="mx-auto mb-2.5 text-[#00a86b]" />
                ) : (
                  <AlertTriangle size={38} className="mx-auto mb-2.5 text-amber-600" />
                )}
                <p className="text-3xl font-black text-[#0B2545]">
                  {result.score} / {result.max_score}
                </p>
                <p className="mt-2 text-sm font-semibold leading-6 text-slate-700">
                  {result.feedback}
                </p>

                {!result.passed && result.review_sections.length > 0 && (
                  <div className="mx-auto mt-4 max-w-2xl rounded-xl border border-amber-200 bg-white p-4 text-left">
                    <p className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-amber-800">
                      Parties à revoir avant de refaire le QCM :
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {result.review_sections.map((section) => (
                        <span
                          key={section}
                          className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-amber-900"
                        >
                          {section}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {result.passed && nextModuleHref && (
                    <Link
                      href={nextModuleHref}
                      className="inline-flex items-center gap-2 rounded-full bg-[#00a86b] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:bg-[#008b58] transition"
                    >
                      Passer au module suivant <ArrowRight size={15} />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={loadQuiz}
                    className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 px-4 py-2 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] transition"
                  >
                    <RefreshCw size={13} /> {result.passed ? "Revoir le QCM" : "Refaire le QCM"}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
