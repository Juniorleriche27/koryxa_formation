export const DEFAULT_COURSE_SLUG = "python-data-analyst";
export const LLM_RAG_COURSE_SLUG = "llm-rag";
export const EXCEL_DATA_ANALYST_COURSE_SLUG = "excel-data-analyst";
export const POWER_BI_DATA_ANALYST_COURSE_SLUG = "power-bi-data-analyst";
export const SQL_DATA_ANALYST_COURSE_SLUG = "sql-data-analyst";
export const STATISTICS_DATA_SCIENCE_PYTHON_COURSE_SLUG = "statistics-data-science-python";
export const MACHINE_LEARNING_PYTHON_COURSE_SLUG = "machine-learning-python";
export const DATA_ENGINEERING_PYTHON_SQL_COURSE_SLUG = "data-engineering-python-sql";

export type CourseSlug =
  | typeof DEFAULT_COURSE_SLUG
  | typeof LLM_RAG_COURSE_SLUG
  | typeof EXCEL_DATA_ANALYST_COURSE_SLUG
  | typeof POWER_BI_DATA_ANALYST_COURSE_SLUG
  | typeof SQL_DATA_ANALYST_COURSE_SLUG
  | typeof STATISTICS_DATA_SCIENCE_PYTHON_COURSE_SLUG
  | typeof MACHINE_LEARNING_PYTHON_COURSE_SLUG
  | typeof DATA_ENGINEERING_PYTHON_SQL_COURSE_SLUG;

export const courseCatalog = {
  "python-data-analyst": {
    title: "Python Data Analyst",
    shortDescription: "Analyse de données, notebooks, quiz et certification.",
    landingPath: "/formations/python-data-analyst",
    priceXof: 8000,
    published: true,
  },
  "llm-rag": {
    title: "LLM RAG Developer",
    shortDescription: "Documents, embeddings, Qdrant et réponses sourcées.",
    landingPath: "/formations/llm-rag",
    priceXof: 12000,
    published: true,
  },
  "excel-data-analyst": {
    title: "Excel Data Analyst",
    shortDescription: "Formules, Power Query, tableaux croisés et dashboard professionnel.",
    landingPath: "/formations/excel-data-analyst",
    priceXof: 5000,
    published: true,
  },
  "power-bi-data-analyst": {
    title: "Power BI Data Analyst",
    shortDescription: "Power Query, modélisation, DAX, visualisation et publication.",
    landingPath: "/formations/power-bi-data-analyst",
    priceXof: 8000,
    published: true,
  },
  "sql-data-analyst": {
    title: "SQL Data Analyst avec PostgreSQL",
    shortDescription: "Requêtes, jointures, agrégations, CTE, fenêtres et vues analytiques.",
    landingPath: "/formations/sql-data-analyst",
    priceXof: 5000,
    published: true,
  },
  "statistics-data-science-python": {
    title: "Statistiques & Data Science avec Python",
    shortDescription: "Statistiques, segmentation, prévision, évaluation et recommandations métier.",
    landingPath: "/formations/statistics-data-science-python",
    priceXof: 8000,
    published: true,
  },
  "machine-learning-python": {
    title: "Machine Learning avec Python",
    shortDescription: "Préparation, modèles supervisés, ensembles, optimisation et interprétabilité.",
    landingPath: "/formations/machine-learning-python",
    priceXof: 12000,
    published: true,
  },
  "data-engineering-python-sql": {
    title: "Data Engineering avec Python et SQL",
    shortDescription: "Ingestion, PostgreSQL, ETL/ELT, dbt, Airflow, Docker et observabilité.",
    landingPath: "/formations/data-engineering-python-sql",
    priceXof: 12000,
    published: true,
  },
} as const;

export const ORDERED_COURSE_SLUGS: CourseSlug[] = [
  "excel-data-analyst",
  "sql-data-analyst",
  "power-bi-data-analyst",
  "python-data-analyst",
  "statistics-data-science-python",
  "machine-learning-python",
  "data-engineering-python-sql",
  "llm-rag",
];

export const courseRoutes = {
  catalog: "/formations",
  pythonLanding: "/formations/python-data-analyst",
  llmRagLanding: "/formations/llm-rag",
  excelLanding: "/formations/excel-data-analyst",
  powerBiLanding: "/formations/power-bi-data-analyst",
  sqlLanding: "/formations/sql-data-analyst",
  statisticsDataScienceLanding: "/formations/statistics-data-science-python",
  machineLearningLanding: "/formations/machine-learning-python",
  dataEngineeringLanding: "/formations/data-engineering-python-sql",
  learn: (slug: string) => `/learn/${encodeURIComponent(slug)}`,
  access: (slug: string = DEFAULT_COURSE_SLUG) =>
    `/dashboard?course=${encodeURIComponent(slug)}`,
  dashboard: (slug: string = DEFAULT_COURSE_SLUG) => `/dashboard?course=${encodeURIComponent(slug)}`,
  modules: (slug: string = DEFAULT_COURSE_SLUG) => `/modules?course=${encodeURIComponent(slug)}`,
  module: (moduleId: string, slug: string = DEFAULT_COURSE_SLUG) =>
    `/modules/${encodeURIComponent(moduleId)}?course=${encodeURIComponent(slug)}`,
} as const;

export function readCourseSlug(search: string): string {
  return new URLSearchParams(search).get("course") || DEFAULT_COURSE_SLUG;
}

export function normalizeCourseSlug(value?: string | null): CourseSlug {
  if (value === LLM_RAG_COURSE_SLUG) return LLM_RAG_COURSE_SLUG;
  if (value === EXCEL_DATA_ANALYST_COURSE_SLUG) return EXCEL_DATA_ANALYST_COURSE_SLUG;
  if (value === POWER_BI_DATA_ANALYST_COURSE_SLUG) return POWER_BI_DATA_ANALYST_COURSE_SLUG;
  if (value === SQL_DATA_ANALYST_COURSE_SLUG) return SQL_DATA_ANALYST_COURSE_SLUG;
  if (value === STATISTICS_DATA_SCIENCE_PYTHON_COURSE_SLUG) return STATISTICS_DATA_SCIENCE_PYTHON_COURSE_SLUG;
  if (value === MACHINE_LEARNING_PYTHON_COURSE_SLUG) return MACHINE_LEARNING_PYTHON_COURSE_SLUG;
  if (value === DATA_ENGINEERING_PYTHON_SQL_COURSE_SLUG) return DATA_ENGINEERING_PYTHON_SQL_COURSE_SLUG;
  return DEFAULT_COURSE_SLUG;
}
