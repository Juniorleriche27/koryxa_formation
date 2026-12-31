import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  Layers3,
  LockKeyhole,
  Package,
  ShieldCheck,
} from "lucide-react";
import { COURSE_PROGRAMS } from "@/lib/coursePrograms";
import type { CourseSlug } from "@/lib/courseConfig";
import { formatUsd } from "@/lib/pricing";
import InstallAppButton from "@/components/pwa/InstallAppButton";
import NotificationCoachButton from "@/components/pwa/NotificationCoachButton";
import KoryxaUserNav from "@/components/auth/KoryxaUserNav";
import Footer from "@/components/layout/Footer";
import CourseMobileStickyBar from "@/components/marketing/CourseMobileStickyBar";

export default function CourseProgramPage({ slug }: { slug: CourseSlug }) {
  const program = COURSE_PROGRAMS[slug];
  const priceUsd = formatUsd(program.priceFcfa);
  const oldPriceUsd = formatUsd(program.oldPriceFcfa);
  const packPriceUsd = formatUsd(program.recommendedPackPriceFcfa);

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-slate-950 flex flex-col antialiased">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 group" aria-label="KORYXA Formation">
            <span className="relative flex h-8 w-8 overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
              <Image
                src="/assets/brand/koryxa-formation-logo.webp"
                alt="KORYXA"
                width={32}
                height={32}
                className="h-full w-full object-contain"
                priority
              />
            </span>
            <div className="flex flex-col leading-none">
              <span className="text-lg font-black tracking-tight text-slate-900">
                KORY<span className="text-[#00a86b]">XA</span>
              </span>
              <span className="text-[10px] font-semibold text-slate-500">Pôle Formation</span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <NotificationCoachButton compact />
            <InstallAppButton compact />
            <KoryxaUserNav variant="desktop" />
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-3.5 py-4 sm:px-6 sm:py-10 pb-14">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-600 hover:text-[#008b58] transition"
        >
          <ArrowLeft size={15} /> Retour au catalogue des formations
        </Link>

        {/* Hero + Carte Tarif */}
        <section className="mt-4 sm:mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
          <div className="lg:col-span-7 rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-8 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-[11px] font-bold text-[#008b58]">
                {program.category}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-0.5 text-[11px] font-bold text-slate-600">
                {program.level}
              </span>
            </div>

            <h1 className="mt-2.5 sm:mt-3 text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 leading-tight">
              {program.title}
            </h1>
            <p className="mt-2.5 sm:mt-3 text-xs sm:text-base text-slate-600 leading-relaxed">
              {program.tagline}
            </p>

            {/* Métriques clés */}
            <div className="mt-4 sm:mt-5 grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-2.5 sm:p-3">
                <p className="flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-slate-500">
                  <Clock size={12} className="text-[#00a86b] shrink-0" /> Durée
                </p>
                <p className="mt-1 text-xs sm:text-sm font-extrabold text-slate-950">{program.totalDuration}</p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-2.5 sm:p-3">
                <p className="flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-slate-500">
                  <Layers3 size={12} className="text-[#00a86b] shrink-0" /> Programme
                </p>
                <p className="mt-1 text-xs sm:text-sm font-extrabold text-slate-950">{program.modulesCount} modules</p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-2.5 sm:p-3">
                <p className="flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-slate-500">
                  <Award size={12} className="text-[#00a86b] shrink-0" /> Validation
                </p>
                <p className="mt-1 text-xs sm:text-sm font-extrabold text-slate-950">Certificat QR</p>
              </div>
            </div>

            {/* Points forts */}
            <div className="mt-5 border-t border-slate-100 pt-4 sm:pt-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Ce que vous allez maîtriser
              </h2>
              <ul className="mt-2.5 sm:mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5 text-xs sm:text-sm text-slate-700">
                {program.highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 size={15} className="text-[#00a86b] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Carte Inscription */}
          <aside id="course-primary-cta" className="lg:col-span-5 rounded-3xl border-2 border-[#00a86b]/50 bg-white p-5 sm:p-7 shadow-md">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00a86b]/10 px-3 py-1 text-[11px] font-bold text-[#008b58]">
              <LockKeyhole size={13} /> Accès immédiat &amp; à vie
            </span>

            <div className="mt-3.5 sm:mt-4">
              <div className="flex items-baseline gap-2.5">
                <span className="text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
                  {program.priceFcfa.toLocaleString("fr-FR")} FCFA
                </span>
                <span className="text-sm font-bold text-slate-400 line-through">
                  {program.oldPriceFcfa.toLocaleString("fr-FR")} F
                </span>
              </div>
              <p className="mt-1 text-sm font-bold text-[#008b58]">
                ≈ {priceUsd} USD{" "}
                <span className="text-xs font-semibold text-slate-400 line-through">({oldPriceUsd})</span>
              </p>
            </div>

            <div className="mt-4 sm:mt-5 space-y-2.5">
              <Link
                href={`/checkout?course=${encodeURIComponent(program.slug)}`}
                className="koryxa-cta-pro inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#F59E0B] px-5 py-3 text-sm font-extrabold text-white transition active:scale-95"
              >
                <span>Acheter maintenant · {program.priceFcfa.toLocaleString("fr-FR")} FCFA</span>
                <ArrowRight size={16} />
              </Link>

              <Link
                href={`/checkout?pack=${encodeURIComponent(program.recommendedPackSlug)}`}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-[#F4F7FA] px-4 py-2.5 text-xs font-bold text-slate-800 hover:border-[#00a86b] hover:text-[#008b58] transition text-center"
              >
                <Package size={15} className="text-[#00a86b] shrink-0" />
                <span>
                  Ou prendre {program.recommendedPackName} ({program.recommendedPackPriceFcfa.toLocaleString("fr-FR")} F / {packPriceUsd})
                </span>
              </Link>

              <Link
                href="/formation-gratuite"
                className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold text-[#008b58] hover:bg-emerald-50 transition"
              >
                <GraduationCap size={15} /> Tester gratuitement notre pédagogie (0 FCFA)
              </Link>
            </div>

            <div className="mt-4 sm:mt-5 border-t border-slate-100 pt-4 space-y-2 text-xs text-slate-600">
              <p className="flex items-center gap-2">
                <ShieldCheck size={15} className="text-[#00a86b] shrink-0" />
                Paiement Mobile Money (Wave, Orange, MTN, Moov, TMoney) &amp; CB
              </p>
              <p className="flex items-center gap-2">
                <BookOpen size={15} className="text-[#00a86b] shrink-0" />
                100 % en ligne à votre rythme, QCM (12/20 min.) + projet final
              </p>
              <p className="text-[11px] text-slate-500 pt-0.5">
                Un souci après paiement ? Support disponible via le chat en bas à droite.
              </p>
            </div>
          </aside>
        </section>

        {/* Programme détaillé module par module */}
        <section className="mt-8 rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#008b58]">
                Programme officiel complet
              </span>
              <h2 className="mt-1 text-xl sm:text-2xl font-black text-slate-950">
                Les {program.modules.length} modules de la formation
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 w-fit">
              <Clock size={13} className="text-[#00a86b]" /> {program.totalDuration}
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
            {program.modules.map((mod) => (
              <div
                key={mod.number}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-[#F4F7FA] px-4 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#00a86b]/15 text-xs font-black text-[#008b58]">
                    {mod.number}
                  </span>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                    {mod.title}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-white border border-slate-200/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                  {mod.duration}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Projet final certifiant + CTA de rappel en fin de programme */}
        <section
          id="course-bottom-cta"
          className="mt-6 rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50/80 via-white to-white p-5 sm:p-8 shadow-xs space-y-5"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00a86b] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                <Award size={13} /> Projet Final Portfolio &amp; Certification
              </span>
              <h2 className="mt-3 text-xl sm:text-2xl font-extrabold text-slate-950">
                {program.finalProjectTitle}
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
                {program.finalProjectSummary}
              </p>
            </div>
            <div className="flex flex-col items-stretch md:items-end gap-2 shrink-0">
              <div className="flex items-baseline gap-2">
                <span className="text-xl sm:text-2xl font-extrabold text-[#0B2545]">
                  {program.priceFcfa.toLocaleString("fr-FR")} FCFA
                </span>
                <span className="text-xs font-bold text-slate-400 line-through">
                  {program.oldPriceFcfa.toLocaleString("fr-FR")} F
                </span>
              </div>
              <Link
                href={`/checkout?course=${encodeURIComponent(program.slug)}`}
                className="koryxa-cta-pro inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#F59E0B] px-6 py-3 text-xs sm:text-sm font-extrabold text-white transition active:scale-95"
              >
                Acheter maintenant ({program.priceFcfa.toLocaleString("fr-FR")} FCFA) <ArrowRight size={15} />
              </Link>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/60 pt-3.5 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1 font-semibold">
              <ShieldCheck size={13} className="text-[#008b58]" /> Accès immédiat &amp; à vie · Mobile Money &amp; CB sécurisé
            </span>
            <span>Un souci après paiement ? Support disponible via le chat en bas à droite.</span>
          </div>
        </section>
      </main>

      <Footer />
      <CourseMobileStickyBar
        slug={program.slug}
        priceFcfa={program.priceFcfa}
        oldPriceFcfa={program.oldPriceFcfa}
      />
    </div>
  );
}
