import type { CourseSlug } from "./courseConfig";

export interface CourseModuleItem {
  number: string;
  title: string;
  duration: string;
}

export interface CourseProgramData {
  slug: CourseSlug;
  title: string;
  category: string;
  tagline: string;
  priceFcfa: number;
  oldPriceFcfa: number;
  totalDuration: string;
  modulesCount: number;
  level: string;
  highlights: string[];
  finalProjectTitle: string;
  finalProjectSummary: string;
  modules: CourseModuleItem[];
  recommendedPackSlug: "full-stack-data-analyst" | "data-scientist-ai-engineer" | "data-ultimate-all-access";
  recommendedPackName: string;
  recommendedPackPriceFcfa: number;
}

export const COURSE_PROGRAMS: Record<CourseSlug, CourseProgramData> = {
  "excel-data-analyst": {
    slug: "excel-data-analyst",
    title: "Excel Data Analyst",
    category: "Fondamentaux",
    tagline:
      "Maîtrisez les formules avancées, le nettoyage avec Power Query, Power Pivot et la création d'un dashboard commercial automatisé.",
    priceFcfa: 5000,
    oldPriceFcfa: 39000,
    totalDuration: "28h pratique",
    modulesCount: 12,
    level: "Débutant à Intermédiaire",
    highlights: [
      "Power Query, Power Pivot & tableaux croisés dynamiques",
      "4 classeurs XLSX réels prêts à l'emploi",
      "Dashboard commercial actualisable en 1 clic",
      "QCM de validation + projet final certifiant",
    ],
    finalProjectTitle: "Dashboard d'analyse commerciale avec Excel",
    finalProjectSummary:
      "Concevoir un classeur d'analyse complet avec données nettoyées via Power Query, indicateurs KPI dynamiques, graphiques de direction et contrôles qualité.",
    recommendedPackSlug: "full-stack-data-analyst",
    recommendedPackName: "Pack Full-Stack Data Analyst (Excel + SQL + Power BI)",
    recommendedPackPriceFcfa: 15000,
    modules: [
      { number: "M0", title: "Prendre en main Excel", duration: "1h30" },
      { number: "M1", title: "Calculs et formules essentielles", duration: "2h00" },
      { number: "M2", title: "Organiser des données propres", duration: "2h00" },
      { number: "M3", title: "Fonctions de recherche (RECHERCHEX, INDEX/EQUIV)", duration: "2h30" },
      { number: "M4", title: "Manipuler le texte et les dates", duration: "2h00" },
      { number: "M5", title: "Analyse conditionnelle", duration: "2h00" },
      { number: "M6", title: "Tableaux croisés dynamiques", duration: "2h30" },
      { number: "M7", title: "Graphiques et visualisation", duration: "2h00" },
      { number: "M8", title: "Power Query (import et transformation)", duration: "3h00" },
      { number: "M9", title: "Modèle de données et Power Pivot", duration: "3h00" },
      { number: "M10", title: "Dashboard professionnel", duration: "3h00" },
      { number: "M11", title: "Automatisation et contrôle qualité", duration: "2h30" },
    ],
  },
  "sql-data-analyst": {
    slug: "sql-data-analyst",
    title: "SQL Data Analyst (PostgreSQL)",
    category: "Fondamentaux",
    tagline:
      "Interrogez, reliez et analysez des bases de données d'entreprise avec PostgreSQL, jointures, CTE, fonctions de fenêtre et vues analytiques.",
    priceFcfa: 5000,
    oldPriceFcfa: 39000,
    totalDuration: "26h pratique",
    modulesCount: 12,
    level: "Débutant à Intermédiaire",
    highlights: [
      "PostgreSQL, jointures complexes, CTE & Window Functions",
      "Base de données e-commerce réaliste incluse",
      "Optimisation, sécurité et connexion directe à Power BI",
      "QCM de validation + projet final certifiant",
    ],
    finalProjectTitle: "Analyse commerciale d'une base PostgreSQL",
    finalProjectSummary:
      "Construire une série de requêtes et vues analytiques sur une base de ventes pour produire les KPIs de chiffre d'affaires, rétention et performance produits.",
    recommendedPackSlug: "full-stack-data-analyst",
    recommendedPackName: "Pack Full-Stack Data Analyst (Excel + SQL + Power BI)",
    recommendedPackPriceFcfa: 15000,
    modules: [
      { number: "M0", title: "Découvrir SQL et PostgreSQL", duration: "1h30" },
      { number: "M1", title: "Sélectionner, filtrer et trier", duration: "2h00" },
      { number: "M2", title: "Calculer et transformer les valeurs", duration: "2h00" },
      { number: "M3", title: "Agréger les données (GROUP BY, HAVING)", duration: "2h00" },
      { number: "M4", title: "Relier les tables avec les jointures", duration: "2h30" },
      { number: "M5", title: "Utiliser les sous-requêtes", duration: "2h00" },
      { number: "M6", title: "Structurer les analyses avec les CTE", duration: "2h00" },
      { number: "M7", title: "Analyser avec les fonctions de fenêtre", duration: "2h30" },
      { number: "M8", title: "Créer des vues analytiques", duration: "2h00" },
      { number: "M9", title: "Modifier les données en sécurité", duration: "2h00" },
      { number: "M10", title: "Optimiser et sécuriser les requêtes", duration: "2h30" },
      { number: "M11", title: "Connecter PostgreSQL à Power BI", duration: "3h00" },
    ],
  },
  "power-bi-data-analyst": {
    slug: "power-bi-data-analyst",
    title: "Power BI Data Analyst",
    category: "Analytics & Data",
    tagline:
      "Concevez des modèles en étoile robustes, maîtrisez le langage DAX et publiez des tableaux de bord interactifs de niveau direction.",
    priceFcfa: 8000,
    oldPriceFcfa: 35000,
    totalDuration: "32h pratique",
    modulesCount: 12,
    level: "Débutant à Avancé",
    highlights: [
      "Power Query, Modèle en étoile (Star Schema) & table calendrier",
      "DAX avancé : KPIs métier et analyse temporelle (YTD, YoY)",
      "Publication Power BI Service & sécurité RLS",
      "QCM de validation + projet final certifiant",
    ],
    finalProjectTitle: "Dashboard de pilotage commercial avec Power BI",
    finalProjectSummary:
      "Développer un rapport Power BI multi-pages complet : ingestion multi-sources, modélisation en étoile, mesures DAX métier et publication sécurisée.",
    recommendedPackSlug: "full-stack-data-analyst",
    recommendedPackName: "Pack Full-Stack Data Analyst (Excel + SQL + Power BI)",
    recommendedPackPriceFcfa: 15000,
    modules: [
      { number: "M0", title: "Découvrir Power BI", duration: "2h00" },
      { number: "M1", title: "Préparer les données avec Power Query", duration: "2h30" },
      { number: "M2", title: "Transformer et consolider plusieurs sources", duration: "3h00" },
      { number: "M3", title: "Construire un modèle de données (Star Schema)", duration: "3h00" },
      { number: "M4", title: "Créer une table calendrier", duration: "2h00" },
      { number: "M5", title: "Introduction à DAX", duration: "3h00" },
      { number: "M6", title: "DAX pour les KPI métier", duration: "3h00" },
      { number: "M7", title: "Analyse temporelle avec DAX", duration: "3h00" },
      { number: "M8", title: "Concevoir des visualisations efficaces", duration: "3h00" },
      { number: "M9", title: "Construire un rapport professionnel", duration: "3h00" },
      { number: "M10", title: "Power BI Service et collaboration", duration: "2h30" },
      { number: "M11", title: "Sécurité (RLS), performance et qualité", duration: "2h00" },
    ],
  },
  "python-data-analyst": {
    slug: "python-data-analyst",
    title: "Python Data Analyst",
    category: "Analytics & Data",
    tagline:
      "Apprenez Python pour la Data de zéro : Pandas, NumPy, nettoyage de données, visualisations Matplotlib et analyse exploratoire (EDA).",
    priceFcfa: 8000,
    oldPriceFcfa: 25000,
    totalDuration: "59h pratique (projet inclus)",
    modulesCount: 8,
    level: "Débutant à Intermédiaire",
    highlights: [
      "Pratique directe dans le navigateur + notebooks téléchargeables",
      "Pandas, NumPy, nettoyage de fichiers CSV d'entreprise",
      "Visualisations business et analyse exploratoire complète",
      "QCM de validation + rapport final portfolio (12h–15h)",
    ],
    finalProjectTitle: "Rapport complet d'analyse de ventes avec Python",
    finalProjectSummary:
      "Réaliser une étude complète de bout en bout : nettoyage automatisé des données, calcul des KPIs métier, visualisations claires et recommandations stratégiques.",
    recommendedPackSlug: "data-scientist-ai-engineer",
    recommendedPackName: "Pack Data Scientist & IA (4 formations)",
    recommendedPackPriceFcfa: 25000,
    modules: [
      { number: "M0", title: "Démarrage professionnel", duration: "2h00" },
      { number: "M1", title: "Installation & premier projet Data", duration: "6h00" },
      { number: "M2", title: "Bases Python pour la Data", duration: "8h00" },
      { number: "M3", title: "Structures, CSV & premières données (Pandas)", duration: "7h00" },
      { number: "M4", title: "Nettoyage de données", duration: "7h00" },
      { number: "M5", title: "Visualisation de données (Matplotlib)", duration: "6h00" },
      { number: "M6", title: "Analyse exploratoire (EDA & KPIs)", duration: "8h00" },
      { number: "M7", title: "Projet Final Professionnel", duration: "12h–15h" },
    ],
  },
  "statistics-data-science-python": {
    slug: "statistics-data-science-python",
    title: "Statistiques & Data Science avec Python",
    category: "Analytics & Data",
    tagline:
      "Maîtrisez le raisonnement statistique, les tests d'hypothèses, la segmentation clients (RFM/KMeans) et la prévision des ventes avec Python.",
    priceFcfa: 8000,
    oldPriceFcfa: 35000,
    totalDuration: "62h pratique (projet inclus)",
    modulesCount: 12,
    level: "Intermédiaire",
    highlights: [
      "Inférence statistique, tests d'hypothèses, Scipy & Statsmodels",
      "Segmentation RFM & KMeans sur 2 500 clients réels",
      "Prévision des ventes sur 730 jours de séries temporelles",
      "Projet autonome complet (20h) + certificat vérifiable",
    ],
    finalProjectTitle: "Audit statistique, segmentation KMeans & prévision des ventes",
    finalProjectSummary:
      "Mener une étude Data Science reproductible complète : audit qualité, tests statistiques, segmentation clients actionnable et modèle de prévision des ventes.",
    recommendedPackSlug: "data-scientist-ai-engineer",
    recommendedPackName: "Pack Data Scientist & IA (4 formations)",
    recommendedPackPriceFcfa: 25000,
    modules: [
      { number: "M0", title: "Fondations du raisonnement statistique", duration: "2h30" },
      { number: "M1", title: "Statistiques descriptives avec Python", duration: "3h00" },
      { number: "M2", title: "Visualiser les distributions", duration: "3h00" },
      { number: "M3", title: "Probabilités et variables aléatoires", duration: "3h00" },
      { number: "M4", title: "Échantillonnage et estimation", duration: "3h00" },
      { number: "M5", title: "Tests d'hypothèses", duration: "3h30" },
      { number: "M6", title: "Comparer des groupes", duration: "3h30" },
      { number: "M7", title: "Corrélation et régression linéaire", duration: "4h00" },
      { number: "M8", title: "Segmentation des clients (RFM / KMeans)", duration: "4h00" },
      { number: "M9", title: "Prévision des ventes (séries temporelles)", duration: "4h30" },
      { number: "M10", title: "Évaluer et interpréter les modèles", duration: "4h00" },
      { number: "M11", title: "Communiquer une étude Data Science", duration: "4h00" },
    ],
  },
  "machine-learning-python": {
    slug: "machine-learning-python",
    title: "Machine Learning avec Python",
    category: "IA & Ingénierie",
    tagline:
      "Construisez, comparez, optimisez et interprétez des modèles prédictifs robustes avec scikit-learn, SHAP et des pipelines sans fuite de données.",
    priceFcfa: 12000,
    oldPriceFcfa: 45000,
    totalDuration: "60h pratique (projet inclus)",
    modulesCount: 12,
    level: "Intermédiaire à Avancé",
    highlights: [
      "Scikit-learn, Random Forest, Gradient Boosting & Feature Engineering",
      "Gestion des classes déséquilibrées et seuils par coûts métier",
      "Interprétabilité SHAP, analyse d'erreurs & Model Card",
      "24 notebooks téléchargeables + projet réel de prédiction de churn",
    ],
    finalProjectTitle: "Prédiction du churn client avec Python",
    finalProjectSummary:
      "Développer un pipeline scikit-learn complet pour identifier les clients à risque de résiliation, comparer 3+ familles de modèles, optimiser le seuil métier et livrer une model card.",
    recommendedPackSlug: "data-scientist-ai-engineer",
    recommendedPackName: "Pack Data Scientist & IA (4 formations)",
    recommendedPackPriceFcfa: 25000,
    modules: [
      { number: "M0", title: "Workflow professionnel du Machine Learning", duration: "3h00" },
      { number: "M1", title: "Préparation des données pour le ML", duration: "3h30" },
      { number: "M2", title: "Feature engineering", duration: "3h30" },
      { number: "M3", title: "Régression supervisée", duration: "3h30" },
      { number: "M4", title: "Classification supervisée", duration: "4h00" },
      { number: "M5", title: "Arbres et méthodes d'ensemble", duration: "4h00" },
      { number: "M6", title: "Classes déséquilibrées et coûts métier", duration: "4h00" },
      { number: "M7", title: "Pipelines et validation sans fuite", duration: "4h00" },
      { number: "M8", title: "Optimisation des hyperparamètres", duration: "4h00" },
      { number: "M9", title: "Interprétabilité des modèles (SHAP)", duration: "4h00" },
      { number: "M10", title: "Analyse des erreurs et robustesse", duration: "3h30" },
      { number: "M11", title: "Sélection finale et restitution métier", duration: "3h00" },
    ],
  },
  "data-engineering-python-sql": {
    slug: "data-engineering-python-sql",
    title: "Data Engineering (Python & SQL)",
    category: "IA & Ingénierie",
    tagline:
      "Construisez une plateforme de données industrielle : ingestion Python/API, PostgreSQL, pipelines ETL/ELT, dbt Core, Apache Airflow, Docker et observabilité.",
    priceFcfa: 12000,
    oldPriceFcfa: 45000,
    totalDuration: "64h pratique (projet inclus)",
    modulesCount: 12,
    level: "Intermédiaire à Avancé",
    highlights: [
      "Ingestion CSV & API, PostgreSQL, Parquet & chargements incrémentaux",
      "Contrôles qualité, contrats de données & quarantaine d'anomalies",
      "Transformations dbt Core + orchestration Apache Airflow",
      "Stack Docker Compose complète, observabilité et runbook",
    ],
    finalProjectTitle: "Plateforme analytique de ventes (Python, SQL, dbt, Airflow)",
    finalProjectSummary:
      "Déployer en local une stack Data Engineering reproductible complète : ingestion idempotente, schémas raw/staging/analytics dans PostgreSQL, tests dbt, DAG Airflow quotidien et Docker Compose.",
    recommendedPackSlug: "data-ultimate-all-access",
    recommendedPackName: "Pack Ultime All-Access (Les 8 formations incluses)",
    recommendedPackPriceFcfa: 35000,
    modules: [
      { number: "M0", title: "Fondations du Data Engineering", duration: "3h00" },
      { number: "M1", title: "Ingestion de données avec Python", duration: "4h00" },
      { number: "M2", title: "PostgreSQL et modélisation relationnelle", duration: "4h00" },
      { number: "M3", title: "Formats, APIs et stockage objet", duration: "4h00" },
      { number: "M4", title: "Pipelines ETL et ELT avec Python et SQL", duration: "4h30" },
      { number: "M5", title: "Qualité, tests et contrats de données", duration: "4h00" },
      { number: "M6", title: "Entrepôts de données et modélisation analytique", duration: "4h00" },
      { number: "M7", title: "Transformations avec dbt", duration: "4h30" },
      { number: "M8", title: "Orchestration avec Apache Airflow", duration: "4h30" },
      { number: "M9", title: "Docker et environnements reproductibles", duration: "4h00" },
      { number: "M10", title: "Observabilité, logs et fiabilité", duration: "4h00" },
      { number: "M11", title: "Industrialisation et restitution", duration: "3h30" },
    ],
  },
  "llm-rag": {
    slug: "llm-rag",
    title: "LLM RAG Developer",
    category: "IA & Ingénierie",
    tagline:
      "Concevez et déployez des assistants IA documentaires fiables avec chunking, embeddings, base vectorielle Qdrant, réponses sourcées et interface Streamlit.",
    priceFcfa: 12000,
    oldPriceFcfa: 45000,
    totalDuration: "30h pratique",
    modulesCount: 12,
    level: "Intermédiaire à Avancé",
    highlights: [
      "Ingestion documentaire, chunking traçable & embeddings",
      "Indexation et recherche vectorielle avec Qdrant",
      "Prompts RAG anti-hallucination avec citations et refus hors contexte",
      "Interface Streamlit déployable + évaluation qualité",
    ],
    finalProjectTitle: "Assistant documentaire RAG avec sources vérifiables",
    finalProjectSummary:
      "Créer une application RAG complète qui ingère un corpus d'entreprise, indexe dans Qdrant, génère des réponses sourcées et refuse proprement les questions hors contexte.",
    recommendedPackSlug: "data-scientist-ai-engineer",
    recommendedPackName: "Pack Data Scientist & IA (4 formations)",
    recommendedPackPriceFcfa: 25000,
    modules: [
      { number: "M0", title: "Comprendre les LLM et le RAG", duration: "1h30" },
      { number: "M1", title: "Préparer l'environnement de développement", duration: "2h00" },
      { number: "M2", title: "Charger et normaliser les documents", duration: "2h30" },
      { number: "M3", title: "Découper les contenus en chunks", duration: "2h30" },
      { number: "M4", title: "Créer des embeddings", duration: "2h30" },
      { number: "M5", title: "Indexer avec Qdrant", duration: "3h00" },
      { number: "M6", title: "Rechercher les passages pertinents (Retrieval)", duration: "3h00" },
      { number: "M7", title: "Construire le prompt RAG", duration: "2h30" },
      { number: "M8", title: "Générer et évaluer les réponses", duration: "3h00" },
      { number: "M9", title: "Créer l'interface Streamlit", duration: "2h30" },
      { number: "M10", title: "Sécuriser, tester et préparer le déploiement", duration: "2h00" },
      { number: "M11", title: "Projet final — Assistant documentaire RAG", duration: "3h00" },
    ],
  },
};
