import type { Metadata } from "next";
import MementoExplorer from "@/components/mementos/MementoExplorer";
import { STATISTICS_SECTIONS } from "@/lib/mementoStatistics";

export const metadata: Metadata = {
  title: "Mémento Statistiques pour Data Analysts — 8 blocs essentiels | KORYXA",
  description:
    "Révise gratuitement en ligne les statistiques descriptives, inférentielles, probabilités, lois, échantillonnage, tests (Z, T, Khi-deux, ANOVA) et méthodes ML.",
};

export default function MementoStatistiquesPage() {
  return (
    <MementoExplorer
      storageKey="koryxa_memento_statistics_v1"
      headerBadge="Mémento Stats 100 % Offert"
      heroBadge="Mémento Statistiques · 8 blocs essentiels · 0 FCFA"
      heroTitleLine1="Feuille de route Statistiques"
      heroTitleLine2="pour Data Analysts & Entreprises"
      heroSubtitle="Des bases descriptives jusqu’aux tests d’hypothèses, probabilités et méthodes pour le Machine Learning — avec des exemples d’entreprise simples et clairs."
      searchPlaceholder="Chercher une notion (ex. p-valeur, ANOVA, Bayes, IQR)..."
      sections={STATISTICS_SECTIONS}
      ctaTitle="Tu veux comprendre chaque calcul pas à pas avec des exercices corrigés ?"
      ctaSubtitle="Découvre notre ouvrage « La statistique en entreprise » — Maîtriser vos chiffres pour augmenter vos ventes et vos bénéfices (20 chapitres, PDF 80 pages + 4 simulateurs interactifs à 2 000 FCFA en lancement)."
      ctaPrimary={{ label: "Découvrir le livre (2 000 F)", href: "/livres/statistique-appliquee-entreprise" }}
      ctaSecondary={{ label: "Formation Stats & Python", href: "/statistics-data-science-python" }}
    />
  );
}
