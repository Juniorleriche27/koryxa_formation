import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mémento Python Data, Stats, ML & IA — 160 fonctions essentielles | KORYXA",
  description:
    "Apprends gratuitement en ligne les 160 fonctions clés de NumPy, Pandas, Matplotlib, Seaborn, SciPy, Statsmodels, Scikit-learn et TensorFlow avec des exemples concrets en français.",
  openGraph: {
    title: "Mémento Python Data, Stats, ML & IA — 160 fonctions essentielles",
    description:
      "NumPy, Pandas, Matplotlib, Seaborn, SciPy, Statsmodels, Scikit-learn et TensorFlow expliqués simplement avec exemples Python prêts à copier.",
    url: "/memento-python",
    type: "website",
    locale: "fr_FR",
  },
};

export default function MementoPythonLayout({ children }: { children: React.ReactNode }) {
  return children;
}
