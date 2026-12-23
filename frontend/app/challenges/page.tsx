"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  BrainCircuit,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Flame,
  LockKeyhole,
  MessageCircle,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import KoryxaUserNav from "@/components/auth/KoryxaUserNav";
import { CHALLENGES_CATALOG, UPCOMING_CHALLENGES } from "@/lib/challengesData";

export default function ChallengesCatalogPage() {
  const activeChallenge = CHALLENGES_CATALOG[0];
  const whatsappUrl = `https://wa.me/22892092572?text=${encodeURIComponent(activeChallenge.whatsappText)}`;

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-slate-900 antialiased flex flex-col">
      {/* Header cohérent KORYXA Formation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a86b] rounded-lg"
            aria-label="Accueil KORYXA Formation"
          >
            <span className="relative flex h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs transition group-hover:scale-105 motion-reduce:transition-none">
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
              <span className="text-lg sm:text-xl font-black tracking-tight text-slate-900">
                KORY<span className="text-[#00a86b]">XA</span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Pôle Challenges
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-white hover:text-[#008b58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a86b]"
            >
              <ArrowLeft size={14} />
              <span className="hidden sm:inline">Formations</span>
              <span className="sm:hidden">Catalogue</span>
            </Link>
            <KoryxaUserNav />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {/* 1. Hero Centré */}
        <section className="mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center justify-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-[11px] sm:text-xs font-extrabold text-[#008b58] shadow-xs">
            <Flame size={14} className="shrink-0 text-[#00a86b]" />
            <span>{activeChallenge.editionBadge}</span>
          </div>

          <h1 className="mt-5 text-3xl sm:text-5xl font-black tracking-tight text-slate-950 leading-[1.12]">
            {activeChallenge.title}
          </h1>

          <p className="mt-3 text-base sm:text-xl font-extrabold text-[#008b58]">
            {activeChallenge.slogan}
          </p>

          <p className="mx-auto mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600">
            {activeChallenge.tagline}
          </p>

          {/* Badges clés centrés */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 text-xs font-bold text-slate-700">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3.5 py-1.5 shadow-xs">
              <Calendar size={14} className="text-[#00a86b]" />
              {activeChallenge.datesLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3.5 py-1.5 shadow-xs">
              <BrainCircuit size={14} className="text-[#00a86b]" />
              Excel / Sheets + IA (0 code)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3.5 py-1.5 shadow-xs">
              <Award size={14} className="text-[#00a86b]" />
              7 projets + Attestation KORYXA
            </span>
          </div>

          {/* Double CTA centré */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href={`/checkout?challenge=${activeChallenge.productCode}`}
              className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#00a86b] px-6 py-3 text-sm font-extrabold text-white shadow-md shadow-[#00a86b]/20 transition hover:bg-[#008b58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a86b] cursor-pointer"
            >
              <span>Réserver ma place ({activeChallenge.price.toLocaleString("fr-FR")} FCFA • 10 $)</span>
              <ArrowRight size={17} />
            </Link>

            <Link
              href={`/challenges/${activeChallenge.slug}`}
              className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-800 shadow-xs transition hover:border-[#00a86b] hover:text-[#008b58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a86b] cursor-pointer"
            >
              <PlayCircle size={17} className="text-[#00a86b]" />
              <span>Tester le Jour 1 gratuitement</span>
            </Link>
          </div>

          <p className="mt-3 text-xs font-semibold text-slate-500">
            {activeChallenge.registrationDeadline} • Tarif lancement :{" "}
            <span className="text-slate-900 font-extrabold">5 000 FCFA (10 $)</span>{" "}
            <span className="line-through text-slate-400">15 000 FCFA (30 $)</span>
          </p>
        </section>

        {/* 2. Philosophie : Un challenge de soi, 80 % pratique + IA */}
        <section className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-[#008b58]">
              <BrainCircuit size={22} />
            </div>
            <h2 className="mt-4 text-base font-extrabold text-slate-900">
              L&apos;IA comme véritable copilote métier
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-600">
              Chaque mission inclut un <strong>prompt IA professionnel prêt à copier</strong> (ChatGPT, Gemini ou Claude) pour auditer des fichiers, écrire vos formules Excel et formuler vos recommandations.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-amber-700">
              <BarChart3 size={22} />
            </div>
            <h2 className="mt-4 text-base font-extrabold text-slate-900">
              7 vrais fichiers de données africains
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-600">
              Ventes WhatsApp/Instagram, coûts de livraison, budget pub, marge nette en FCFA et fidélisation Pareto : vous travaillez sur des cas réels et concrets, zéro théorie creuse.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 border border-blue-200 text-blue-700">
              <Target size={22} />
            </div>
            <h2 className="mt-4 text-base font-extrabold text-slate-900">
              Un défi contre vous-même
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-600">
              Même sans viser le podium, vous repartez le <strong>22 décembre</strong> avec 7 projets livrés, un corrigé détaillé pour chaque étape et votre <strong>attestation officielle KORYXA</strong>.
            </p>
          </div>
        </section>

        {/* 3. Pour qui ? */}
        <section className="mt-10 rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-700">
              <Users size={13} className="text-[#00a86b]" /> Public concerné
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight text-slate-950">
              Conçu pour être rentable dès le Jour 1
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {activeChallenge.targetAudience.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4"
              >
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#00a86b]" />
                <p className="text-xs sm:text-sm font-medium leading-relaxed text-slate-700">
                  {item}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Programme complet des 7 missions (12 au 22 décembre) */}
        <section className="mt-12">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#008b58]">
              <FileSpreadsheet size={13} /> Programme officiel · 12 au 22 décembre 2026
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight text-slate-950">
              7 missions pratiques, 7 mini-projets livrés
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-600">
              Du 12 au 21 décembre pour soumettre vos 7 projets à votre rythme quotidien (avec jours tampons inclus), puis bilan, Top 3 et remise des attestations le <strong>22 décembre</strong>.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeChallenge.missions.map((mission) => (
              <div
                key={mission.day}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-[#00a86b]/60 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-0.5 text-[11px] font-bold text-white">
                      Jour {mission.day} · {mission.dateLabel}
                    </span>
                    {mission.day === 1 ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#008b58]">
                        Aperçu gratuit
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-slate-500">
                        {mission.skill}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-3 text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                    {mission.title}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-600">
                    {mission.summary}
                  </p>
                </div>

                <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-xs text-slate-700">
                  <Sparkles size={15} className="mt-0.5 shrink-0 text-[#00a86b]" />
                  <span>
                    <strong className="text-[#008b58]">Usage IA :</strong> {mission.aiLeverage}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Récompenses Top 3 + Bloc Inscription */}
        <section className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Récompenses Top 3 */}
          <div className="lg:col-span-7 rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800">
                <Trophy size={13} /> Bonus Top 3 · Annoncé le 22 décembre
              </div>
              <h2 className="mt-3 text-xl sm:text-2xl font-black text-slate-950">
                Les 3 meilleurs portfolios récompensés dans l&apos;écosystème KORYXA
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                Tous les participants qui soumettent les 7 projets obtiennent leur <strong>Attestation officielle KORYXA</strong>. En bonus, les 3 meilleurs dossiers reçoivent un accès offert :
              </p>

              <div className="mt-5 space-y-3">
                {activeChallenge.rewards.map((reward, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-3.5"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#00a86b]/15 text-xs font-black text-[#008b58]">
                      #{idx + 1}
                    </span>
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">{reward.rank}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{reward.prize}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Carte Inscription 5 000 FCFA */}
          <div className="lg:col-span-5 rounded-3xl border-2 border-[#00a86b] bg-white p-6 sm:p-8 shadow-lg ring-4 ring-[#00a86b]/10 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00a86b] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                Place Édition Décembre 2026
              </span>
              <h3 className="mt-3 text-xl font-black text-slate-950">
                Inscription Complète (12 – 22 déc.)
              </h3>

              <div className="mt-4 flex items-baseline gap-2.5">
                <span className="text-4xl font-black text-slate-950 tracking-tight">
                  5 000 FCFA
                </span>
                <span className="text-sm font-bold text-slate-400 line-through">
                  15 000 FCFA
                </span>
              </div>
              <p className="mt-1 text-sm font-extrabold text-[#008b58]">
                ≈ 10 $ USD{" "}
                <span className="text-xs font-semibold text-slate-400 line-through">(30 $)</span>
              </p>
              <p className="mt-1 text-xs font-semibold text-[#008b58]">
                Paiement unique • Mobile Money (TMoney, Moov, Wave, Orange, MTN) &amp; CB
              </p>

              <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-xs text-slate-700">
                {[
                  "Accès complet aux 7 missions + 7 datasets CSV réels",
                  "Bibliothèque de 7 prompts IA copiables en 1 clic",
                  "Corrigés détaillés + recommandations business après chaque soumission",
                  "Attestation officielle KORYXA générée à la fin du challenge",
                  "Éligibilité automatique au Top 3 du 22 décembre",
                ].map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check size={15} className="mt-0.5 shrink-0 text-[#00a86b]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 space-y-2.5">
              <Link
                href={`/checkout?challenge=${activeChallenge.productCode}`}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00a86b] px-5 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#008b58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a86b] cursor-pointer"
              >
                <span>Payer 5 000 FCFA (10 $) via KORYXA Pay</span>
                <ArrowRight size={16} />
              </Link>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-white hover:border-[#00a86b] hover:text-[#008b58]"
              >
                <MessageCircle size={15} className="text-[#00a86b]" />
                <span>S&apos;inscrire ou poser une question sur WhatsApp</span>
              </a>
            </div>
          </div>
        </section>

        {/* 6. Prochaines éditions (Moteur réutilisable mensuel) */}
        <section className="mt-12">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-600">
              <Clock size={13} /> Rendez-vous mensuel KORYXA
            </span>
            <h2 className="mt-2.5 text-xl sm:text-2xl font-black text-slate-900">
              Prochaines éditions 2027
            </h2>
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            {UPCOMING_CHALLENGES.map((item) => (
              <div
                key={item.slug}
                className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    {item.editionBadge}
                  </span>
                  <span className="text-xs font-extrabold text-slate-500">
                    {item.durationLabel} · {item.priceLabel}
                  </span>
                </div>
                <h3 className="mt-2.5 text-base font-extrabold text-slate-900">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Trust Bar */}
        <section className="mt-10 rounded-2xl border border-slate-200/80 bg-white p-4 text-center">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-600">
            <span className="flex items-center gap-1.5">
              <Smartphone size={14} className="text-[#00a86b]" />
              Paiement Mobile Money &amp; CB via KORYXA Pay
            </span>
            <span className="hidden sm:inline text-slate-300">•</span>
            <span className="flex items-center gap-1.5">
              <LockKeyhole size={14} className="text-[#00a86b]" />
              Accès conservé à vie aux 7 datasets &amp; corrigés
            </span>
            <span className="hidden sm:inline text-slate-300">•</span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-[#00a86b]" />
              Support WhatsApp direct (+228 92 09 25 72)
            </span>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-white px-4 py-4 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-2">
          <p>© {new Date().getFullYear()} KORYXA — Pôle Formation &amp; Challenges. Tous droits réservés.</p>
          <a
            href="https://wa.me/22892092572"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#008b58] font-bold hover:underline"
          >
            Support WhatsApp (+228 92 09 25 72)
          </a>
        </div>
      </footer>
    </div>
  );
}
