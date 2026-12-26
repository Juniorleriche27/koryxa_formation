import type { Metadata } from "next";
import MementoExplorer from "@/components/mementos/MementoExplorer";
import { DATA_ANALYST_SECTIONS } from "@/lib/mementoDataAnalyst";

export const metadata: Metadata = {
  title: "Feuille de route Data Analyst 2027 — Excel, SQL, Power BI, Python & Business KPIs | KORYXA",
  description:
    "Mémento gratuit en ligne pour devenir Data Analyst : Excel, SQL, Power BI, Python, Data Cleaning & EDA, KPIs Business Analytics (CLV, CAC, Churn, Cohortes) et 4 projets portfolio.",
};

export default function MementoDataAnalystPage() {
  return (
    <MementoExplorer
      storageKey="koryxa_memento_data_analyst_v1"
      headerBadge="Feuille de route 100 % Offerte"
      heroBadge="Feuille de route Data Analyst 2027 · 7 piliers · 0 FCFA"
      heroTitleLine1="Feuille de route Data Analyst :"
      heroTitleLine2="Outils, KPIs métier & Projets"
      heroSubtitle="Maîtrise dans le bon ordre Excel, SQL, Power BI, Python, le nettoyage de données, les indicateurs Business Analytics (CLV, CAC, Churn, Cohortes) et 4 projets portfolio concrets."
      searchPlaceholder="Chercher une notion (ex. XLOOKUP, DAX, Churn, CLV)..."
      sections={DATA_ANALYST_SECTIONS}
      ctaTitle="Envie de valider un vrai parcours certifiant Data Analyst ?"
      ctaSubtitle="Débloque Excel, SQL et Power BI réunis dans notre Pack Full-Stack Data Analyst à -50 % (accès à vie)."
      ctaPrimary={{ label: "Pack Full-Stack (-50 %)", href: "/checkout?pack=full-stack-data-analyst" }}
      ctaSecondary={{ label: "Starter Pack gratuit", href: "/formation-gratuite" }}
    />
  );
}
