import { courseCatalog, type CourseSlug } from "@/lib/courseConfig";

export type SmartRecommendation = {
  id: string;
  targetType: "course" | "pack" | "book";
  targetSlug: string;
  targetTitle: string;
  priceXof: number;
  badge: string;
  headline: string;
  whyNow: string;
  careerImpact: string;
  ctaLabel: string;
  ctaHref: string;
  detailsHref: string;
  savingsNote?: string;
};

export type CareerProfileDiagnostic = {
  levelTitle: string;
  maturityPct: number;
  acquiredCount: number;
  totalCourses: number;
  summary: string;
  nextStep: SmartRecommendation | null;
};

type EvolutionRule = {
  targetType: "course" | "pack" | "book";
  targetSlug: string;
  targetTitle: string;
  priceXof: number;
  detailsHref: string;
  ctaHref: string;
  headline: string;
  whyNow: string;
  careerImpact: string;
  savingsNote?: string;
  /** Optionnel : prioritaire sur certains numéros de modules */
  preferredModules?: number[];
};

const COURSE_EVOLUTION_GRAPH: Record<CourseSlug, EvolutionRule[]> = {
  "excel-data-analyst": [
    {
      targetType: "course",
      targetSlug: "sql-data-analyst",
      targetTitle: "SQL Data Analyst avec PostgreSQL",
      priceXof: 5000,
      detailsHref: "/formations/sql-data-analyst",
      ctaHref: "/checkout?course=sql-data-analyst",
      headline: "Ton profil Excel est prêt à passer aux vraies bases de données",
      whyNow:
        "Excel devient lent et fragile dès que l'entreprise dépasse 100 000 lignes. Les recruteurs Data Analyst exigent aujourd'hui le duo Excel + SQL pour extraire soi-même les données depuis PostgreSQL.",
      careerImpact: "Double ton employabilité Data Analyst avec le Labo SQL interactif inclus.",
      savingsNote: "Ou débloque Excel + SQL + Power BI ensemble à 15 000 FCFA (Pack Full-Stack)",
      preferredModules: [0, 1, 2, 3, 4, 5],
    },
    {
      targetType: "course",
      targetSlug: "power-bi-data-analyst",
      targetTitle: "Power BI Data Analyst",
      priceXof: 8000,
      detailsHref: "/formations/power-bi-data-analyst",
      ctaHref: "/checkout?course=power-bi-data-analyst",
      headline: "Transforme tes acquis Power Query & TCD en dashboards Power BI",
      whyNow:
        "Tu manipules déjà Power Query, les tableaux croisés et le modèle en étoile dans Excel : Power BI utilise exactement le même moteur, mais permet de publier des tableaux de bord automatisés et sécurisés (RLS) pour toute la direction.",
      careerImpact: "Passe du statut d'utilisateur Excel avancé à Data Analyst BI certifié.",
      savingsNote: "Inclut le Labo DAX & simulateur RLS en direct",
      preferredModules: [6, 7, 8, 9, 10, 11],
    },
    {
      targetType: "course",
      targetSlug: "python-data-analyst",
      targetTitle: "Python Data Analyst",
      priceXof: 8000,
      detailsHref: "/formations/python-data-analyst",
      ctaHref: "/checkout?course=python-data-analyst",
      headline: "Automatise en 10 lignes de Python ce qui prend 2 heures sur Excel",
      whyNow:
        "Maintenant que tu maîtrises Excel, SQL et Power BI, Python te permet de nettoyer des millions de lignes automatiquement et d'entrer dans le cercle des profils Data les mieux rémunérés.",
      careerImpact: "Débloque l'automatisation Pandas + l'accès vers la Data Science.",
    },
  ],
  "sql-data-analyst": [
    {
      targetType: "course",
      targetSlug: "power-bi-data-analyst",
      targetTitle: "Power BI Data Analyst",
      priceXof: 8000,
      detailsHref: "/formations/power-bi-data-analyst",
      ctaHref: "/checkout?course=power-bi-data-analyst",
      headline: "Tes requêtes SQL méritent des tableaux de bord qui font décider",
      whyNow:
        "En entreprise, un directeur ne lit jamais une requête SQL : il veut un dashboard Power BI connecté à tes vues PostgreSQL, avec des KPI DAX (YTD, MoM, marge) mis à jour automatiquement.",
      careerImpact: "Complète le triptyque roi des recruteurs : SQL + Power BI + Excel.",
      savingsNote: "Labo Power BI / DAX interactif inclus",
      preferredModules: [3, 4, 5, 8, 10, 11],
    },
    {
      targetType: "course",
      targetSlug: "excel-data-analyst",
      targetTitle: "Excel Data Analyst",
      priceXof: 5000,
      detailsHref: "/formations/excel-data-analyst",
      ctaHref: "/checkout?course=excel-data-analyst",
      headline: "Maîtrise l'outil n°1 de restitution rapide en entreprise",
      whyNow:
        "SQL te donne la puissance d'extraction, mais 90 % des livrables opérationnels (finance, commerce, contrôle de gestion) finissent dans un classeur Excel propre avec RECHERCHEX, TCD et Power Query.",
      careerImpact: "Deviens immédiatement opérationnel sur les deux outils les plus demandés.",
      preferredModules: [0, 1, 2],
    },
    {
      targetType: "course",
      targetSlug: "data-engineering-python-sql",
      targetTitle: "Data Engineering avec Python et SQL",
      priceXof: 12000,
      detailsHref: "/formations/data-engineering-python-sql",
      ctaHref: "/checkout?course=data-engineering-python-sql",
      headline: "Fais évoluer ton SQL vers l'architecture Data Engineering (dbt & Airflow)",
      whyNow:
        "Avec tes bases solides en CTE, vues et indexation PostgreSQL, tu es à un pas d'orchestrer de vrais pipelines automatisés avec Python, dbt, Airflow et Docker.",
      careerImpact: "Accède aux postes seniors Data / Analytics Engineer.",
      preferredModules: [6, 7, 9],
    },
  ],
  "power-bi-data-analyst": [
    {
      targetType: "course",
      targetSlug: "sql-data-analyst",
      targetTitle: "SQL Data Analyst avec PostgreSQL",
      priceXof: 5000,
      detailsHref: "/formations/sql-data-analyst",
      ctaHref: "/checkout?course=sql-data-analyst",
      headline: "Ne dépends plus de l'équipe IT pour préparer tes tables Power BI",
      whyNow:
        "Les meilleurs rapports Power BI reposent sur des vues SQL propres en amont. Ajouter SQL à ton profil BI te rend 100 % autonome de la base de données jusqu'au dashboard CODIR.",
      careerImpact: "Valide un profil Full-Stack Data Analyst complet.",
      preferredModules: [0, 1, 2, 3, 4],
    },
    {
      targetType: "course",
      targetSlug: "statistics-data-science-python",
      targetTitle: "Statistiques & Data Science avec Python",
      priceXof: 8000,
      detailsHref: "/formations/statistics-data-science-python",
      ctaHref: "/checkout?course=statistics-data-science-python",
      headline: "Passe du reporting passé (BI) à la prévision statistique",
      whyNow:
        "Power BI montre ce qui s'est passé hier. Avec Statistiques & Data Science, tu sauras prouver scientifiquement si une promo est rentable, segmenter tes clients (K-Means) et prévoir les ventes futures.",
      careerImpact: "Différencie ton CV de 90 % des profils BI classiques.",
      preferredModules: [5, 6, 7, 8, 9, 10, 11],
    },
  ],
  "python-data-analyst": [
    {
      targetType: "course",
      targetSlug: "statistics-data-science-python",
      targetTitle: "Statistiques & Data Science avec Python",
      priceXof: 8000,
      detailsHref: "/formations/statistics-data-science-python",
      ctaHref: "/checkout?course=statistics-data-science-python",
      headline: "Donne une vraie rigueur scientifique à tes analyses Python",
      whyNow:
        "Tu sais déjà manipuler et nettoyer des données avec Pandas. L'étape logique pour faire évoluer ton profil est de maîtriser tests d'hypothèses, intervalles de confiance, régression et segmentation clients sur 2 500 clients réels.",
      careerImpact: "Fais la transition officielle de Data Analyst vers Data Scientist.",
      preferredModules: [2, 3, 4, 5, 6, 7],
    },
    {
      targetType: "course",
      targetSlug: "sql-data-analyst",
      targetTitle: "SQL Data Analyst avec PostgreSQL",
      priceXof: 5000,
      detailsHref: "/formations/sql-data-analyst",
      ctaHref: "/checkout?course=sql-data-analyst",
      headline: "Ajoute SQL : 85 % des offres Python Data exigent aussi SQL",
      whyNow:
        "En entreprise, tes scripts Python lisent rarement des CSV statiques : ils interrogent d'abord une base PostgreSQL. Combiner Python + SQL multiplie tes opportunités d'embauche.",
      careerImpact: "Supprime le principal frein lors des entretiens techniques Data.",
      preferredModules: [0, 1],
    },
    {
      targetType: "course",
      targetSlug: "machine-learning-python",
      targetTitle: "Machine Learning avec Python",
      priceXof: 12000,
      detailsHref: "/formations/machine-learning-python",
      ctaHref: "/checkout?course=machine-learning-python",
      headline: "Passe de l'analyse exploratoire aux modèles prédictifs",
      whyNow:
        "Tu as maintenant l'aisance Python + Pandas nécessaire pour entraîner des modèles de prédiction de churn et d'estimation de prix avec scikit-learn et SHAP.",
      careerImpact: "Accède aux projets Data Science & IA à plus forte valeur.",
    },
  ],
  "statistics-data-science-python": [
    {
      targetType: "course",
      targetSlug: "machine-learning-python",
      targetTitle: "Machine Learning avec Python",
      priceXof: 12000,
      detailsHref: "/formations/machine-learning-python",
      ctaHref: "/checkout?course=machine-learning-python",
      headline: "Transforme tes fondations statistiques en modèles Machine Learning de production",
      whyNow:
        "Tu maîtrises déjà distributions, régression et validation temporelle. Avec Machine Learning Python, tu vas bâtir des pipelines scikit-learn sans fuite, gérer le churn déséquilibré et expliquer chaque prédiction avec SHAP.",
      careerImpact: "Valide le cœur métier d'un Data Scientist opérationnel.",
      preferredModules: [5, 6, 7, 8, 9, 10, 11],
    },
    {
      targetType: "book",
      targetSlug: "statistique-appliquee-entreprise",
      targetTitle: "Livre · La statistique en entreprise",
      priceXof: 2000,
      detailsHref: "/livres/statistique-appliquee-entreprise",
      ctaHref: "/checkout?book=statistique-appliquee-entreprise",
      headline: "Garde le manuel de référence + 4 simulateurs interactifs à portée de main",
      whyNow:
        "Ce guide pratique KORYXA complète directement tes modules avec 20 chapitres orientés décisions business, marges et ventes — lisible hors-ligne en PDF à vie.",
      careerImpact: "Un mémento clair à consulter avant chaque présentation CODIR (2 000 FCFA).",
      preferredModules: [0, 1, 2, 3, 4],
    },
  ],
  "machine-learning-python": [
    {
      targetType: "course",
      targetSlug: "llm-rag",
      targetTitle: "LLM RAG Developer",
      priceXof: 12000,
      detailsHref: "/formations/llm-rag",
      ctaHref: "/checkout?course=llm-rag",
      headline: "Ajoute l'IA Générative & RAG à ton profil Machine Learning",
      whyNow:
        "Les entreprises recherchent aujourd'hui des profils capables de combiner ML classique ET assistants documentaires IA sourcés (embeddings, Qdrant, garde anti-injection).",
      careerImpact: "Positionne-toi sur la compétence IA la plus recherchée en 2026–2027.",
      preferredModules: [0, 1, 2, 3, 4, 5, 9, 11],
    },
    {
      targetType: "course",
      targetSlug: "data-engineering-python-sql",
      targetTitle: "Data Engineering avec Python et SQL",
      priceXof: 12000,
      detailsHref: "/formations/data-engineering-python-sql",
      ctaHref: "/checkout?course=data-engineering-python-sql",
      headline: "Un modèle ML sans pipeline de données fiable reste bloqué en notebook",
      whyNow:
        "Pour déployer tes modèles en production, tu dois maîtriser l'ingestion incrémentale, la qualité des données, dbt, Airflow et Docker.",
      careerImpact: "Deviens un profil rare capable de livrer de bout en bout (ML + Data Eng).",
      preferredModules: [6, 7, 8, 10],
    },
  ],
  "llm-rag": [
    {
      targetType: "course",
      targetSlug: "data-engineering-python-sql",
      targetTitle: "Data Engineering avec Python et SQL",
      priceXof: 12000,
      detailsHref: "/formations/data-engineering-python-sql",
      ctaHref: "/checkout?course=data-engineering-python-sql",
      headline: "Industrialise l'alimentation de tes bases vectorielles RAG",
      whyNow:
        "En production, un assistant RAG n'est fiable que si ses pipelines d'ingestion, de contrôle qualité et d'orchestration (Airflow, Docker, CI/CD) tournent automatiquement chaque jour.",
      careerImpact: "Passe de prototype RAG à ingénieur IA prêt pour la production.",
      preferredModules: [2, 3, 5, 10, 11],
    },
    {
      targetType: "course",
      targetSlug: "machine-learning-python",
      targetTitle: "Machine Learning avec Python",
      priceXof: 12000,
      detailsHref: "/formations/machine-learning-python",
      ctaHref: "/checkout?course=machine-learning-python",
      headline: "Complète ton profil IA avec le Machine Learning supervisé",
      whyNow:
        "Tous les problèmes métier ne se résolvent pas avec un LLM : prédiction de churn, scoring client et prévision de prix exigent la maîtrise du Machine Learning classique.",
      careerImpact: "Deviens un profil AI Engineer complet (LLM + ML).",
      preferredModules: [0, 1, 4, 6, 7, 8, 9],
    },
  ],
  "data-engineering-python-sql": [
    {
      targetType: "course",
      targetSlug: "llm-rag",
      targetTitle: "LLM RAG Developer",
      priceXof: 12000,
      detailsHref: "/formations/llm-rag",
      ctaHref: "/checkout?course=llm-rag",
      headline: "Branche l'IA générative (RAG & Qdrant) sur tes pipelines Data",
      whyNow:
        "Tu sais déjà bâtir des pipelines robustes, testés et conteneurisés. Ajouter le RAG et les bases vectorielles fait de toi un profil Data & AI Engineer ultra-recherché.",
      careerImpact: "Ouvre-toi les projets IA d'entreprise les mieux budgétés.",
      preferredModules: [6, 7, 8, 9, 10, 11],
    },
    {
      targetType: "course",
      targetSlug: "power-bi-data-analyst",
      targetTitle: "Power BI Data Analyst",
      priceXof: 8000,
      detailsHref: "/formations/power-bi-data-analyst",
      ctaHref: "/checkout?course=power-bi-data-analyst",
      headline: "Valorise tes Marts dbt directement devant le CODIR avec Power BI",
      whyNow:
        "Tes schémas en étoile et modèles dbt sont conçus pour alimenter la BI : savoir construire les mesures DAX et la sécurité RLS te donne la maîtrise totale jusqu'au décideur.",
      careerImpact: "Couvre toute la chaîne Analytics Engineering → Décision.",
      preferredModules: [0, 1, 2, 3, 4, 5],
    },
  ],
};

function ruleToRecommendation(courseSlug: string, rule: EvolutionRule, moduleOrder?: number): SmartRecommendation {
  return {
    id: `${courseSlug}->${rule.targetSlug}`,
    targetType: rule.targetType,
    targetSlug: rule.targetSlug,
    targetTitle: rule.targetTitle,
    priceXof: rule.priceXof,
    badge:
      typeof moduleOrder === "number" && moduleOrder >= 8
        ? "Cap supérieur · Évolution de profil"
        : "Conseil évolution de profil",
    headline: rule.headline,
    whyNow: rule.whyNow,
    careerImpact: rule.careerImpact,
    ctaLabel: `Débloquer (${rule.priceXof.toLocaleString("fr-FR")} FCFA)`,
    ctaHref: rule.ctaHref,
    detailsHref: rule.detailsHref,
    savingsNote: rule.savingsNote,
  };
}

export function getContextualCourseRecommendation({
  currentCourseSlug,
  moduleOrder,
  activeCourseSlugs,
  ownedBookSlugs,
}: {
  currentCourseSlug: string;
  moduleOrder: number;
  activeCourseSlugs: string[];
  ownedBookSlugs: string[];
}): SmartRecommendation | null {
  const ownedCourses = new Set(activeCourseSlugs);
  ownedCourses.add(currentCourseSlug);
  const ownedBooks = new Set(ownedBookSlugs);

  const rules = COURSE_EVOLUTION_GRAPH[currentCourseSlug as CourseSlug] || [];
  const available = rules.filter((r) =>
    r.targetType === "book" ? !ownedBooks.has(r.targetSlug) : !ownedCourses.has(r.targetSlug)
  );

  if (available.length > 0) {
    // Choisit en priorité la règle qui correspond au module en cours de lecture
    const moduleMatched = available.find((r) => r.preferredModules?.includes(moduleOrder));
    const chosen = moduleMatched || available[0];
    return ruleToRecommendation(currentCourseSlug, chosen, moduleOrder);
  }

  // Fallback intelligent : s'il a déjà toutes les cibles directes, proposer une formation manquante du catalogue
  const remainingSlugs = (Object.keys(courseCatalog) as CourseSlug[]).filter((s) => !ownedCourses.has(s));
  if (remainingSlugs.length === 0) return null;

  const nextSlug = remainingSlugs[0];
  const meta = courseCatalog[nextSlug];
  return {
    id: `${currentCourseSlug}->${nextSlug}`,
    targetType: "course",
    targetSlug: nextSlug,
    targetTitle: meta.title,
    priceXof: meta.priceXof,
    badge: "Complète ton profil 360°",
    headline: `Ajoute ${meta.title} à ton arsenal Data & IA`,
    whyNow: `Tu avances déjà sur ${ownedCourses.size} formation${ownedCourses.size > 1 ? "s" : ""} KORYXA. Ajouter ${meta.title} comble une compétence clé recherchée sur les profils seniors.`,
    careerImpact: meta.shortDescription,
    ctaLabel: `Débloquer (${meta.priceXof.toLocaleString("fr-FR")} FCFA)`,
    ctaHref: `/checkout?course=${encodeURIComponent(nextSlug)}`,
    detailsHref: meta.landingPath,
    savingsNote: "Ou débloque les 8 formations d'un coup avec le Pack Ultime (35 000 FCFA)",
  };
}

export function buildCareerProfileDiagnostic({
  activeCourseSlugs,
  ownedBookSlugs,
}: {
  activeCourseSlugs: string[];
  ownedBookSlugs: string[];
}): CareerProfileDiagnostic {
  const owned = new Set(activeCourseSlugs);
  const ownedBooks = new Set(ownedBookSlugs);
  const totalCourses = 8;
  const count = owned.size;
  const maturityPct = Math.min(100, Math.round((count / totalCourses) * 100));

  // Cas 1 : Le client a acheté un livre mais 0 formation → recommandation ultra-ciblée sur son livre !
  if (count === 0) {
    if (ownedBooks.has("statistique-appliquee-entreprise")) {
      return {
        levelTitle: "Lecteur Stratégique · Prêt pour la pratique Python",
        maturityPct: 12,
        acquiredCount: 0,
        totalCourses,
        summary:
          "Tu possèdes déjà le livre « La statistique en entreprise ». Passe maintenant à la pratique guidée en Python sur 2 500 clients réels pour obtenir ton certificat.",
        nextStep: {
          id: "book-stats->stats-course",
          targetType: "course",
          targetSlug: "statistics-data-science-python",
          targetTitle: "Statistiques & Data Science avec Python",
          priceXof: 8000,
          badge: "Suite logique de ton livre",
          headline: "Applique chaque chapitre de ton livre sur 2 500 clients réels en Python",
          whyNow:
            "Lire les concepts statistiques te donne la méthode ; les exécuter dans le Labo Python interactif (tests de Welch, ANOVA, prévisions de ventes) te donne une compétence certifiée monétisable.",
          careerImpact: "12 modules + Labo Python intégré + Certificat officiel KORYXA.",
          ctaLabel: "Débloquer la formation (8 000 FCFA)",
          ctaHref: "/checkout?course=statistics-data-science-python",
          detailsHref: "/formations/statistics-data-science-python",
        },
      };
    }

    if (ownedBooks.has("nextstep-business-pack-4-livres")) {
      return {
        levelTitle: "Entrepreneur en construction · Prêt à piloter par les chiffres",
        maturityPct: 10,
        acquiredCount: 0,
        totalCourses,
        summary:
          "Ton coffret « De l'idée à l'entreprise » pose les fondations de ton business. La prochaine compétence décisive pour sécuriser ta rentabilité est de maîtriser tes chiffres et tes marges sur Excel.",
        nextStep: {
          id: "book-nextstep->excel",
          targetType: "course",
          targetSlug: "excel-data-analyst",
          targetTitle: "Excel Data Analyst",
          priceXof: 5000,
          badge: "Indispensable entrepreneur",
          headline: "Pilote ta trésorerie, tes prix et tes marges comme un pro sur Excel",
          whyNow:
            "Un business qui échoue manque rarement d'idées : il manque de tableaux de suivi clairs. En 12 modules + Labo Excel interactif, tu construis ton propre dashboard commercial et financier.",
          careerImpact: "Gère ton entreprise par les données dès le premier client.",
          ctaLabel: "Débloquer Excel Data Analyst (5 000 FCFA)",
          ctaHref: "/checkout?course=excel-data-analyst",
          detailsHref: "/formations/excel-data-analyst",
          savingsNote: "Ou découvre le Pack Full-Stack Data Analyst à 15 000 FCFA (-50 %)",
        },
      };
    }

    return {
      levelTitle: "Nouveau profil Data · Démarre ton premier pilier",
      maturityPct: 0,
      acquiredCount: 0,
      totalCourses,
      summary:
        "Commence par Excel ou SQL Data Analyst (5 000 FCFA) — ou économise 50 % avec le Pack Full-Stack Data Analyst (Excel + SQL + Power BI).",
      nextStep: {
        id: "starter->pack-analyst",
        targetType: "pack",
        targetSlug: "full-stack-data-analyst",
        targetTitle: "Pack Full-Stack Data Analyst (Excel + SQL + Power BI)",
        priceXof: 15000,
        badge: "Parcours recommandé · -50 %",
        headline: "Débloque les 3 compétences n°1 des recruteurs Data en une seule fois",
        whyNow:
          "Excel, SQL et Power BI forment le socle exigé dans la majorité des offres d'emploi Data Analyst en Afrique francophone et à l'international.",
        careerImpact: "36 modules + 3 Labos interactifs sans installation + 3 certificats.",
        ctaLabel: "Débloquer le Pack (15 000 FCFA)",
        ctaHref: "/checkout?pack=full-stack-data-analyst",
        detailsHref: "/?tab=packs",
      },
    };
  }

  // Cas 2 : L'apprenant possède déjà 1 à 7 formations
  const hasAnalystTriad =
    owned.has("excel-data-analyst") &&
    owned.has("sql-data-analyst") &&
    owned.has("power-bi-data-analyst");
  const hasScienceStack =
    owned.has("python-data-analyst") &&
    owned.has("statistics-data-science-python") &&
    owned.has("machine-learning-python");

  let levelTitle = "Profil Data en progression";
  let summary = `Tu as déjà débloqué ${count} formation${count > 1 ? "s" : ""} sur 8. Voici la compétence la plus stratégique à ajouter maintenant pour faire monter ton profil de niveau.`;

  if (count === 8) {
    levelTitle = "Profil Ultime · Data, IA & Engineering (100 %)";
    summary = "Tu as accès à l'intégralité du catalogue KORYXA (8 formations + 8 Labos interactifs). Continue à valider tes QCM pour décrocher tous tes certificats.";
  } else if (hasAnalystTriad && hasScienceStack) {
    levelTitle = "Profil Hybride · Data Analyst & Data Scientist";
  } else if (hasAnalystTriad) {
    levelTitle = "Full-Stack Data Analyst · Prêt pour Python & la Data Science";
  } else if (owned.has("excel-data-analyst") && !owned.has("sql-data-analyst")) {
    levelTitle = "Analyste Tableur · Prêt à passer aux bases SQL";
  } else if (owned.has("sql-data-analyst") && !owned.has("power-bi-data-analyst")) {
    levelTitle = "Analyste SQL · Prêt pour la visualisation Power BI";
  } else if (owned.has("python-data-analyst")) {
    levelTitle = "Analyste Python · Prêt pour les Statistiques & le ML";
  }

  const anchorCourse = activeCourseSlugs[activeCourseSlugs.length - 1] || "excel-data-analyst";
  const nextStep =
    count >= 8
      ? null
      : getContextualCourseRecommendation({
          currentCourseSlug: anchorCourse,
          moduleOrder: 6,
          activeCourseSlugs,
          ownedBookSlugs,
        });

  return {
    levelTitle,
    maturityPct,
    acquiredCount: count,
    totalCourses,
    summary,
    nextStep,
  };
}
