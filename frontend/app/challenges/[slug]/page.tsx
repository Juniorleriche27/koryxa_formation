"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  BrainCircuit,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileSpreadsheet,
  KeyRound,
  Lock,
  MessageCircle,
  Printer,
  Send,
  Sparkles,
  Unlock,
} from "lucide-react";
import { getChallengeBySlug } from "@/lib/challengesData";

interface DaySubmission {
  summary: string;
  sheetUrl: string;
  checkedItems: number[];
  submittedAt: string;
}

interface StoredProgress {
  unlocked: boolean;
  participantName: string;
  submissions: Record<number, DaySubmission>;
}

const DEFAULT_PROGRESS: StoredProgress = {
  unlocked: false,
  participantName: "",
  submissions: {},
};

export default function ChallengeWorkspacePage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "ia-donnees-rentabilite";
  const challenge = getChallengeBySlug(slug);

  const storageKey = `koryxa_challenge_progress_v1_${slug}`;

  const [activeDay, setActiveDay] = useState<number>(1);
  const [progress, setProgress] = useState<StoredProgress>(DEFAULT_PROGRESS);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [summaryInput, setSummaryInput] = useState("");
  const [sheetUrlInput, setSheetUrlInput] = useState("");
  const [checkedItems, setCheckedItems] = useState<number[]>([]);
  const [submitError, setSubmitError] = useState("");
  const [accessCodeInput, setAccessCodeInput] = useState("");
  const [accessCodeError, setAccessCodeError] = useState("");
  const [showCertificateModal, setShowCertificateModal] = useState(false);

  // Charger la progression locale au montage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredProgress;
        setProgress({
          unlocked: Boolean(parsed.unlocked),
          participantName: parsed.participantName || "",
          submissions: parsed.submissions || {},
        });
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  // Synchroniser le formulaire avec la mission sélectionnée
  useEffect(() => {
    const existing = progress.submissions[activeDay];
    if (existing) {
      setSummaryInput(existing.summary || "");
      setSheetUrlInput(existing.sheetUrl || "");
      setCheckedItems(existing.checkedItems || []);
    } else {
      setSummaryInput("");
      setSheetUrlInput("");
      setCheckedItems([]);
    }
    setSubmitError("");
    setCopiedPrompt(false);
  }, [activeDay, progress.submissions]);

  const completedDaysCount = useMemo(() => {
    if (!challenge) return 0;
    return challenge.missions.filter((m) => Boolean(progress.submissions[m.day])).length;
  }, [challenge, progress.submissions]);

  if (!challenge) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-black text-slate-900">Challenge introuvable</h1>
        <p className="mt-2 text-sm text-slate-600">
          Cette édition n&apos;existe pas ou n&apos;est pas encore publiée.
        </p>
        <Link
          href="/challenges"
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#00a86b] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#008b58]"
        >
          <ArrowLeft size={16} /> Retour aux Challenges KORYXA
        </Link>
      </div>
    );
  }

  const mission = challenge.missions.find((m) => m.day === activeDay) || challenge.missions[0];
  const isDayLocked = mission.day > 1 && !progress.unlocked;
  const currentSubmission = progress.submissions[mission.day];
  const progressPercent = Math.round((completedDaysCount / challenge.missions.length) * 100);
  const allCompleted = completedDaysCount === challenge.missions.length;

  function persist(next: StoredProgress) {
    setProgress(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function handleDownloadCsv() {
    // BOM UTF-8 pour ouverture directe dans Excel sans casser les accents français
    const blob = new Blob(["\uFEFF" + mission.datasetCsv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = mission.datasetFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(mission.aiPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2500);
    } catch {
      setCopiedPrompt(false);
    }
  }

  function toggleChecklist(idx: number) {
    setCheckedItems((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx],
    );
  }

  function handleSubmitMission(event: React.FormEvent) {
    event.preventDefault();
    if (summaryInput.trim().length < 20) {
      setSubmitError(
        "Rédigez au moins une courte synthèse de vos résultats chiffrés (minimum 20 caractères) avant de valider la mission.",
      );
      return;
    }
    setSubmitError("");
    const updated: StoredProgress = {
      ...progress,
      submissions: {
        ...progress.submissions,
        [mission.day]: {
          summary: summaryInput.trim(),
          sheetUrl: sheetUrlInput.trim(),
          checkedItems,
          submittedAt: new Date().toLocaleString("fr-FR"),
        },
      },
    };
    persist(updated);
  }

  function handleUnlockWithCode(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = accessCodeInput.trim().toUpperCase();
    if (!cleaned) {
      setAccessCodeError("Saisissez votre code d'accès participant.");
      return;
    }
    if (challenge && challenge.validAccessCodes.includes(cleaned)) {
      setAccessCodeError("");
      persist({ ...progress, unlocked: true });
      setAccessCodeInput("");
    } else {
      setAccessCodeError(
        "Code non reconnu. Vérifiez le code reçu sur WhatsApp/e-mail après votre règlement KORYXA Pay.",
      );
    }
  }

  function handleNameChange(value: string) {
    persist({ ...progress, participantName: value });
  }

  const csvPreviewRows = mission.datasetCsv
    .split("\n")
    .slice(0, 6)
    .map((line) => line.split(";"));

  const whatsappHelpUrl = `https://wa.me/22892092572?text=${encodeURIComponent(
    `Bonjour KORYXA, j'ai besoin d'aide sur le Jour ${mission.day} du Challenge IA, Données & Rentabilité.`,
  )}`;

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-slate-900 antialiased flex flex-col">
      {/* Header Espace Participant */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/challenges"
            className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a86b] rounded-lg"
          >
            <span className="relative flex h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
              <Image
                src="/assets/brand/koryxa-formation-logo.webp"
                alt="Logo KORYXA"
                width={36}
                height={36}
                className="h-full w-full object-contain"
                priority
              />
            </span>
            <div className="flex flex-col leading-none">
              <span className="text-base sm:text-lg font-black tracking-tight text-slate-900">
                KORY<span className="text-[#00a86b]">XA</span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Espace Challenge
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/challenges"
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-white hover:text-[#008b58]"
              aria-label="Retour à la présentation du challenge"
            >
              <ArrowLeft size={14} />
              <span className="hidden sm:inline">Présentation</span>
            </Link>
            {!progress.unlocked && (
              <Link
                href={`/checkout?challenge=${challenge.productCode}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#00a86b] px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#008b58]"
              >
                <span>Réserver (5 000 F)</span>
                <ArrowRight size={14} />
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:px-6 sm:pt-8">
        {/* En-tête de progression centré */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-xs text-center">
          <div className="inline-flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-extrabold text-[#008b58]">
              <Calendar size={13} />
              {challenge.datesLabel}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold ${
                progress.unlocked
                  ? "bg-slate-900 text-white"
                  : "bg-amber-50 border border-amber-200 text-amber-800"
              }`}
            >
              {progress.unlocked ? <Unlock size={12} /> : <Lock size={12} />}
              {progress.unlocked ? "Accès Complet Actif" : "Mode Aperçu (Jour 1 ouvert)"}
            </span>
          </div>

          <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight text-slate-950">
            {challenge.title}
          </h1>

          {/* Barre de progression personnelle */}
          <div className="mx-auto mt-5 max-w-xl">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-600 mb-1.5">
              <span>Progression</span>
              <span className="whitespace-nowrap text-[#008b58]">
                {completedDaysCount}/{challenge.missions.length} validés ({progressPercent}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#00a86b] transition-all duration-300 motion-reduce:transition-none"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Stepper cliquable des 7 jours */}
          <div
            className="mt-6 flex flex-wrap items-center justify-center gap-2"
            role="tablist"
            aria-label="Missions du challenge"
          >
            {challenge.missions.map((m) => {
              const isDone = Boolean(progress.submissions[m.day]);
              const isCurrent = m.day === activeDay;
              const locked = m.day > 1 && !progress.unlocked;

              return (
                <button
                  key={m.day}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  onClick={() => setActiveDay(m.day)}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a86b] ${
                    isCurrent
                      ? "border-[#00a86b] bg-[#00a86b] text-white shadow-sm"
                      : isDone
                      ? "border-emerald-200 bg-emerald-50 text-[#008b58] hover:border-[#00a86b]"
                      : locked
                      ? "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300"
                      : "border-slate-200/80 bg-white text-slate-700 hover:border-[#00a86b]"
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 size={14} />
                  ) : locked ? (
                    <Lock size={13} />
                  ) : (
                    <span className="text-[11px] font-black">0{m.day}</span>
                  )}
                  <span>Jour {m.day}</span>
                </button>
              );
            })}
          </div>

          {allCompleted && (
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setShowCertificateModal(true)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-md transition hover:bg-[#00a86b] cursor-pointer"
              >
                <Award size={17} />
                <span>Télécharger mon Attestation KORYXA officielle</span>
              </button>
            </div>
          )}
        </section>

        {/* Contenu de la mission active */}
        <section className="mt-6">
          {isDayLocked ? (
            <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-amber-700">
                <Lock size={26} />
              </div>

              <span className="mt-4 inline-block rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
                Jour {mission.day} · {mission.dateLabel}
              </span>

              <h2 className="mt-2 text-xl sm:text-2xl font-black text-slate-950">
                {mission.title}
              </h2>
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600">
                {mission.summary}
              </p>

              <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 text-left">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#008b58]">
                  Débloquez les 7 jours + les 7 datasets + l&apos;attestation
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Réservez votre place pour l&apos;édition du <strong>12 au 22 décembre 2026</strong> à <strong>5 000 FCFA</strong> en paiement unique.
                </p>
                <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
                  <Link
                    href={`/checkout?challenge=${challenge.productCode}`}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#00a86b] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-sm transition hover:bg-[#008b58]"
                  >
                    <span>Payer 5 000 FCFA via KORYXA Pay</span>
                    <ArrowRight size={15} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setActiveDay(1)}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:border-[#00a86b] cursor-pointer"
                  >
                    Revenir au Jour 1 gratuit
                  </button>
                </div>
              </div>

              {/* Déblocage par code participant */}
              <form
                onSubmit={handleUnlockWithCode}
                className="mt-6 border-t border-slate-100 pt-5 text-left"
              >
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <KeyRound size={14} className="text-[#00a86b]" />
                  Déjà inscrit(e) ? Entrez votre code d&apos;accès participant :
                </label>
                <div className="mt-2 flex flex-col sm:flex-row gap-2">
                  <input
                    value={accessCodeInput}
                    onChange={(e) => setAccessCodeInput(e.target.value)}
                    placeholder="Ex. KORYXA-DEC26"
                    className="min-h-11 flex-1 rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3.5 text-sm font-semibold uppercase tracking-wider text-slate-900 outline-none focus:border-[#00a86b] focus:ring-1 focus:ring-[#00a86b]"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-5 text-xs font-extrabold text-white transition hover:bg-[#00a86b] cursor-pointer"
                  >
                    <Unlock size={14} /> Débloquer
                  </button>
                </div>
                {accessCodeError && (
                  <p role="alert" className="mt-2 text-xs font-bold text-red-600">
                    {accessCodeError}
                  </p>
                )}
              </form>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Colonne Gauche : Capsule + Dataset + Prompt IA */}
              <div className="lg:col-span-7 space-y-5">
                {/* 1. Capsule Pédagogique */}
                <article className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-bold text-white">
                      Mission du Jour {mission.day} · {mission.dateLabel}
                    </span>
                    <span className="text-xs font-bold text-[#008b58]">{mission.skill}</span>
                  </div>

                  <h2 className="mt-3 text-xl sm:text-2xl font-black text-slate-950 leading-snug">
                    {mission.title}
                  </h2>
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600">
                    {mission.summary}
                  </p>

                  <div className="mt-5 rounded-2xl border border-slate-100 bg-[#F4F7FA] p-4">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                      <BookOpen size={14} className="text-[#00a86b]" />
                      L&apos;essentiel à retenir (20 % théorie)
                    </div>
                    <ul className="mt-3 space-y-2 text-xs sm:text-sm text-slate-700">
                      {mission.theoryPoints.map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Check size={15} className="mt-0.5 shrink-0 text-[#00a86b]" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>

                {/* 2. Jeu de données CSV réel + aperçu */}
                <article className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#008b58]">
                        <FileSpreadsheet size={15} />
                        Jeu de données du jour
                      </div>
                      <h3 className="mt-1 text-base font-extrabold text-slate-900">
                        {mission.datasetFilename}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-600">{mission.datasetDescription}</p>
                    </div>

                    <button
                      type="button"
                      onClick={handleDownloadCsv}
                      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#00a86b] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#008b58] cursor-pointer"
                    >
                      <Download size={15} />
                      <span>Télécharger (.csv)</span>
                    </button>
                  </div>

                  {/* Aperçu tabulaire */}
                  <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-[11px] font-mono">
                      <thead className="bg-slate-50 text-slate-700">
                        <tr>
                          {csvPreviewRows[0]?.map((header, i) => (
                            <th key={i} className="whitespace-nowrap border-b border-slate-200 px-2.5 py-2 font-bold">
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white text-slate-600">
                        {csvPreviewRows.slice(1).map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="whitespace-nowrap px-2.5 py-1.5">
                                {cell || <span className="text-amber-600 font-bold">(vide)</span>}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>

                {/* 3. Prompt IA Copiable en 1 clic */}
                <article className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50/60 via-white to-white p-5 sm:p-7 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#00a86b] text-white">
                        <BrainCircuit size={18} />
                      </span>
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#008b58]">
                          Copilote IA (ChatGPT · Gemini · Claude)
                        </p>
                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                          {mission.aiPromptTitle}
                        </h3>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyPrompt}
                      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#00a86b] bg-white px-4 py-2 text-xs font-extrabold text-[#008b58] transition hover:bg-[#00a86b] hover:text-white cursor-pointer"
                    >
                      {copiedPrompt ? <ClipboardCheck size={15} /> : <Copy size={15} />}
                      <span>{copiedPrompt ? "Prompt copié !" : "Copier le prompt"}</span>
                    </button>
                  </div>

                  <pre className="mt-4 whitespace-pre-wrap rounded-2xl border border-slate-200 bg-slate-900 p-4 text-xs leading-relaxed text-emerald-100 font-mono">
                    {mission.aiPrompt}
                  </pre>
                </article>
              </div>

              {/* Colonne Droite : Soumission du Projet + Corrigé débloqué */}
              <div className="lg:col-span-5 space-y-5">
                <form
                  onSubmit={handleSubmitMission}
                  className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      <Send size={14} className="text-[#00a86b]" />
                      Soumission du projet (80 % pratique)
                    </span>
                    {currentSubmission && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-[#008b58]">
                        <CheckCircle2 size={12} /> Validé
                      </span>
                    )}
                  </div>

                  <ol className="mt-3 space-y-1.5 text-xs text-slate-600 list-decimal list-inside">
                    {mission.deliverableInstructions.map((step, i) => (
                      <li key={i} className="leading-relaxed">
                        {step}
                      </li>
                    ))}
                  </ol>

                  {/* Checklist auto-évaluation */}
                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Auto-vérification avant envoi :
                    </p>
                    {mission.checklist.map((item, idx) => (
                      <label
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-[#F4F7FA] p-2.5 text-xs text-slate-700 cursor-pointer hover:border-emerald-200"
                      >
                        <input
                          type="checkbox"
                          checked={checkedItems.includes(idx)}
                          onChange={() => toggleChecklist(idx)}
                          className="mt-0.5 h-4 w-4 accent-[#00a86b] rounded"
                        />
                        <span>{item}</span>
                      </label>
                    ))}
                  </div>

                  {/* Champ synthèse chiffrée */}
                  <div className="mt-4">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Votre analyse &amp; chiffres clés du Jour {mission.day} *
                    </label>
                    <textarea
                      rows={5}
                      value={summaryInput}
                      onChange={(e) => setSummaryInput(e.target.value)}
                      placeholder="Collez ici vos chiffres clés, constats principaux et recommandations obtenus avec Excel/Sheets + IA..."
                      className="w-full rounded-xl border border-slate-200/80 bg-[#F4F7FA] p-3 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#00a86b] focus:bg-white focus:ring-1 focus:ring-[#00a86b]"
                    />
                  </div>

                  {/* Lien optionnel vers Google Sheets / fichier */}
                  <div className="mt-3">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Lien vers votre Google Sheet / livrable (optionnel)
                    </label>
                    <input
                      type="url"
                      value={sheetUrlInput}
                      onChange={(e) => setSheetUrlInput(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/..."
                      className="min-h-11 w-full rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#00a86b] focus:bg-white focus:ring-1 focus:ring-[#00a86b]"
                    />
                  </div>

                  {submitError && (
                    <p role="alert" className="mt-3 rounded-xl bg-red-50 border border-red-200 p-2.5 text-xs font-bold text-red-700">
                      {submitError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00a86b] px-5 py-3 text-xs sm:text-sm font-extrabold text-white shadow-md transition hover:bg-[#008b58] cursor-pointer"
                  >
                    <CheckCircle2 size={16} />
                    <span>
                      {currentSubmission
                        ? "Mettre à jour ma soumission"
                        : "Valider ma mission & débloquer le corrigé"}
                    </span>
                  </button>

                  {currentSubmission && (
                    <p className="mt-2 text-center text-[11px] font-medium text-slate-500">
                      Dernière validation : {currentSubmission.submittedAt}
                    </p>
                  )}
                </form>

                {/* Corrigé & Recommandation (débloqué automatiquement après soumission) */}
                {currentSubmission ? (
                  <article className="rounded-3xl border-2 border-[#00a86b]/40 bg-emerald-50/60 p-5 sm:p-6 shadow-xs">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#008b58]">
                      <Sparkles size={15} />
                      Corrigé officiel KORYXA débloqué
                    </div>
                    <p className="mt-2 text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">
                      {mission.correctionSummary}
                    </p>
                    <ul className="mt-3 space-y-2 text-xs text-slate-700">
                      {mission.correctionKeyFindings.map((finding, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#00a86b]" />
                          <span>{finding}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-3.5 text-xs text-slate-700">
                      <strong className="text-[#008b58]">Recommandation business :</strong>{" "}
                      {mission.businessRecommendation}
                    </div>

                    {mission.day < challenge.missions.length && (
                      <button
                        type="button"
                        onClick={() => setActiveDay(mission.day + 1)}
                        className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#00a86b] cursor-pointer"
                      >
                        <span>Passer au Jour {mission.day + 1}</span>
                        <ArrowRight size={15} />
                      </button>
                    )}
                  </article>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-4 text-center text-xs text-slate-500">
                    Soumettez votre analyse ci-dessus pour débloquer automatiquement le{" "}
                    <strong>corrigé chiffré KORYXA</strong> et la recommandation métier.
                  </div>
                )}

                {/* Aide WhatsApp */}
                <a
                  href={whatsappHelpUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#00a86b] hover:text-[#008b58]"
                >
                  <MessageCircle size={15} className="text-[#00a86b]" />
                  <span>Bloqué(e) sur le Jour {mission.day} ? Écrire au support WhatsApp</span>
                </a>
              </div>
            </div>
          )}
        </section>

        {/* Modale Attestation Officielle (après validation des 7 projets) */}
        {showCertificateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-2xl rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-2xl">
              <div className="flex items-center justify-between gap-2 print:hidden">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#008b58]">
                  Attestation KORYXA prête
                </span>
                <button
                  type="button"
                  onClick={() => setShowCertificateModal(false)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Fermer
                </button>
              </div>

              <div className="mt-4 print:hidden">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Votre nom complet tel qu&apos;il apparaîtra sur l&apos;attestation :
                </label>
                <input
                  value={progress.participantName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Ex. Kossi A. Mensah"
                  className="min-h-11 w-full rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-3.5 text-sm font-bold text-slate-900 outline-none focus:border-[#00a86b]"
                />
              </div>

              {/* Aperçu Attestation */}
              <div className="mt-5 rounded-2xl border-4 border-double border-[#00a86b] bg-[#F4F7FA] p-6 sm:p-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white p-1">
                  <Image
                    src="/assets/brand/koryxa-formation-logo.webp"
                    alt="KORYXA"
                    width={44}
                    height={44}
                    className="h-full w-full object-contain"
                  />
                </div>
                <p className="mt-3 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#008b58]">
                  Attestation de Réussite Officielle
                </p>
                <h3 className="mt-2 text-2xl sm:text-3xl font-black text-slate-950">
                  {progress.participantName.trim() || "Participant(e) KORYXA"}
                </h3>
                <p className="mt-3 text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  a complété et soumis avec succès les <strong>7 projets pratiques</strong> du{" "}
                  <strong>{challenge.title}</strong> ({challenge.datesLabel}).
                </p>
                <p className="mt-4 text-[11px] font-bold text-slate-500">
                  KORYXA — Apprendre à construire. Savoir livrer. • formation.koryxa.fr/challenges
                </p>
              </div>

              <div className="mt-5 flex justify-end gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#00a86b] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:bg-[#008b58] cursor-pointer"
                >
                  <Printer size={16} />
                  <span>Imprimer / Enregistrer en PDF</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
