import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BarChart3, BookOpen, Code2, Layers3, LineChart } from "lucide-react";
import Footer from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "Mémentos & Feuilles de route Data, Stats & IA gratuits | KORYXA",
  description:
    "4 feuilles de route interactives 100 % gratuites en ligne sur KORYXA : Python (160 fonctions), Data Analyst 2027, Statistiques d'entreprise et AI Engineering 2027.",
};

const MEMENTOS = [
  {
    href: "/memento-python",
    badge: "8 bibliothèques · 160 fonctions",
    title: "Mémento Python Data, Stats, ML & IA",
    desc: "NumPy, Pandas, Matplotlib, Seaborn, SciPy, Statsmodels, Scikit-learn et TensorFlow avec exemples copiables et suivi de maîtrise.",
    cta: "Ouvrir le mémento Python",
    gradient: "from-[#0B2545] to-blue-700",
    icon: Code2,
  },
  {
    href: "/memento-data-analyst",
    badge: "7 piliers · 4 projets portfolio",
    title: "Feuille de route Data Analyst 2027",
    desc: "Excel, SQL, Power BI, Python, Data Cleaning & EDA, et les vrais KPIs Business Analytics (CLV, CAC, Churn, Cohortes, Funnel, ROI).",
    cta: "Ouvrir la feuille de route Data Analyst",
    gradient: "from-emerald-700 to-[#00a86b]",
    icon: BarChart3,
  },
  {
    href: "/memento-statistiques",
    badge: "8 blocs · Descriptif à Avancé",
    title: "Mémento Statistiques pour Data Analysts",
    desc: "Statistiques descriptives, inférentielles, probabilités, lois, échantillonnage, tests (T, Khi-deux, ANOVA) et méthodes ML.",
    cta: "Ouvrir le mémento Statistiques",
    gradient: "from-amber-600 to-orange-500",
    icon: LineChart,
  },
  {
    href: "/memento-ai-engineering",
    badge: "8 blocs · 100+ concepts 2027",
    title: "Feuille de route AI Engineering 2027",
    desc: "LLM, RAG avancé, System Design, AI Agents & MCP, Backend IA, Evals, Sécurité IA (OWASP) et Déploiement en production.",
    cta: "Ouvrir le mémento AI Engineering",
    gradient: "from-slate-900 to-emerald-700",
    icon: Layers3,
  },
];

export default function MementosHubPage() {
  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2545] flex flex-col antialiased">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="kx-container flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 transition hover:opacity-90">
            <span className="flex h-8 w-8 overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
              <Image
                src="/assets/brand/koryxa-formation-logo.webp"
                alt="KORYXA"
                width={32}
                height={32}
                className="h-full w-full object-contain"
              />
            </span>
            <div className="flex flex-col leading-none">
              <span className="text-base font-black tracking-tight text-[#0B2545]">
                KORY<span className="text-[#00a86b]">XA</span>
              </span>
              <span className="text-[10px] font-semibold text-slate-500">Pôle Formation</span>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-[#008b58] transition"
          >
            <ArrowLeft size={14} /> Retour au catalogue
          </Link>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-14">
        <section className="border-b border-slate-200/80 bg-white py-10 sm:py-14">
          <div className="kx-container max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-4 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#008b58]">
              Hub Gratuit KORYXA · 100 % en ligne
            </span>
            <h1 className="mt-4 text-3xl sm:text-5xl font-black tracking-tight text-[#0B2545] leading-tight">
              Feuilles de route &amp; Mémentos Interactifs
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
              Tout ce qu’il faut connaître en Data Analyse, Python, Statistiques et AI Engineering — expliqué simplement en français, avec recherche instantanée et suivi personnel sur la plateforme.
            </p>
          </div>
        </section>

        <section className="kx-container max-w-5xl pt-8 sm:pt-10 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {MEMENTOS.map((m) => {
              const Icon = m.icon;
              return (
                <Link
                  key={m.href}
                  href={m.href}
                  className="group overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs hover:shadow-md hover:-translate-y-0.5 transition flex flex-col justify-between"
                >
                  <div>
                    <div className={`bg-gradient-to-r ${m.gradient} px-5 py-3 flex items-center justify-between text-white`}>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                        <Icon size={15} /> {m.badge}
                      </span>
                      <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold">
                        0 FCFA
                      </span>
                    </div>
                    <div className="p-5 sm:p-6">
                      <h2 className="text-lg sm:text-xl font-extrabold text-[#0B2545] group-hover:text-[#008b58] transition">
                        {m.title}
                      </h2>
                      <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {m.desc}
                      </p>
                    </div>
                  </div>
                  <div className="px-5 pb-5 sm:px-6 sm:pb-6 pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#00a86b] group-hover:translate-x-0.5 transition inline-flex items-center gap-1.5">
                      {m.cta} <ArrowRight size={14} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="rounded-3xl border border-emerald-200/80 bg-white p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#008b58]">
                <BookOpen size={19} />
              </span>
              <div>
                <p className="text-sm font-extrabold text-[#0B2545]">
                  Tu veux aller plus loin avec le livre complet de Statistique ?
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  « La statistique en entreprise » — Maîtriser vos chiffres pour augmenter vos ventes et vos bénéfices (20 chapitres, PDF 80 pages + édition interactive à 2 000 FCFA en lancement).
                </p>
              </div>
            </div>
            <Link
              href="/livres/statistique-appliquee-entreprise"
              className="shrink-0 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-[#00a86b] px-5 py-2 text-xs font-bold text-white hover:bg-[#008b58] transition"
            >
              Découvrir le livre <ArrowRight size={13} />
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
