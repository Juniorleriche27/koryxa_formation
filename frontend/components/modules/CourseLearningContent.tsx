"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  FileCode,
  FlaskConical,
  Lightbulb,
  Loader2,
  Network,
  Send,
  Target,
} from "lucide-react";
import { contentAPI, getApiErrorMessage, validationAPI } from "@/lib/api";
import QuizBlock, { type QuizResult } from "@/components/modules/QuizBlock";
import SqlInteractiveLab from "@/components/modules/SqlInteractiveLab";
import ExcelInteractiveLab from "@/components/modules/ExcelInteractiveLab";
import PowerBiInteractiveLab from "@/components/modules/PowerBiInteractiveLab";
import StatisticsPythonLab from "@/components/modules/StatisticsPythonLab";
import PythonDataAnalystLab from "@/components/modules/PythonDataAnalystLab";
import MachineLearningPythonLab from "@/components/modules/MachineLearningPythonLab";
import LlmRagInteractiveLab from "@/components/modules/LlmRagInteractiveLab";
import DataEngineeringLab from "@/components/modules/DataEngineeringLab";

export interface LearningStepItem {
  id: string;
  label: string;
  shortLabel: string;
  kind: "lesson" | "lab" | "practice" | "quiz";
  duration?: string;
}

interface Lesson {
  id: string;
  slug: string;
  title: string;
  summary: string;
  order_index: number;
  lesson_type: string;
  estimated_minutes: number;
  objectives: string[];
  content_md?: string;
  validation_prompt?: string;
}

interface Exercise {
  id: string;
  title: string;
  exercise_type: string;
  brief_md: string;
  starter_files: Array<{ name?: string; path?: string; content?: string }>;
  expected_result_md: string;
  hints: string[];
  estimated_minutes: number;
}

interface Theory {
  glossary: Array<{ id: string; term: string; definition: string; example?: string }>;
  diagrams: Array<{
    id: string;
    title: string;
    description: string;
    module_id?: string;
    nodes?: unknown[];
    edges?: unknown[];
  }>;
  resources: Array<{
    id: string;
    title: string;
    summary: string;
    content_md?: string;
    module_id?: string;
  }>;
}

interface Project {
  id: string;
  title: string;
  summary: string;
  brief_md: string;
  minimum_version: string[];
  advanced_version: string[];
  milestones: Array<{
    id: string;
    module_id: string;
    title: string;
    description: string;
    deliverables: string[];
    acceptance_criteria: string[];
    order_index: number;
  }>;
}

const practicalResourcesByCourse: Record<string, Record<number, { title: string; href: string }>> = {
  "llm-rag": {
    0: { title: "Laboratoire Architecture LLM & RAG (IPYNB)", href: "/notebooks/llm-rag/01-architecture-llm-rag.ipynb" },
    1: { title: "Configuration Environnement & Stack (IPYNB)", href: "/notebooks/llm-rag/02-setup-environnement.ipynb" },
    2: { title: "Corpus Entreprise & Métadonnées (JSON)", href: "/resources/llm-rag/starter_corpus_entreprises.json" },
    3: { title: "Laboratoire chunking", href: "/notebooks/llm-rag/03-chunking.ipynb" },
    4: { title: "Laboratoire embeddings", href: "/notebooks/llm-rag/04-embeddings.ipynb" },
    5: { title: "Laboratoire recherche vectorielle", href: "/notebooks/llm-rag/05-vector-search.ipynb" },
    6: { title: "Laboratoire retrieval", href: "/notebooks/llm-rag/06-retrieval.ipynb" },
    7: { title: "Prompt Engineering RAG & Citations (IPYNB)", href: "/notebooks/llm-rag/07-prompt-engineering-rag.ipynb" },
    8: { title: "Laboratoire évaluation RAG", href: "/notebooks/llm-rag/08-evaluation.ipynb" },
    9: { title: "Génération Sourcée & Pipeline (IPYNB)", href: "/notebooks/llm-rag/09-generation-sourcee.ipynb" },
    10: { title: "Interface Streamlit & Citations (IPYNB)", href: "/notebooks/llm-rag/10-streamlit-rag-interface.ipynb" },
    11: { title: "Projet Fil Rouge Entreprise (IPYNB)", href: "/notebooks/llm-rag/12-projet-final-rag.ipynb" },
  },
  "sql-data-analyst": {
    0: { title: "Script DDL Schéma PostgreSQL (SQL)", href: "/resources/sql-data-analyst/01_schema_postgresql.sql" },
    1: { title: "Table Clients & Régions (CSV)", href: "/resources/sql-data-analyst/clients.csv" },
    2: { title: "Catalogue Produits & Tarifs (CSV)", href: "/resources/sql-data-analyst/produits.csv" },
    3: { title: "Table des Ventes & Objectifs (CSV)", href: "/resources/sql-data-analyst/ventes.csv" },
    4: { title: "Script Jointures & Vue Enrichie (SQL)", href: "/resources/sql-data-analyst/03_requetes_depart.sql" },
    5: { title: "Sous-Requêtes & Filtres Avancés (SQL)", href: "/resources/sql-data-analyst/03_requetes_depart.sql" },
    6: { title: "Pipeline Analytique CTE & WITH (SQL)", href: "/resources/sql-data-analyst/03_requetes_depart.sql" },
    7: { title: "Fonctions Fenêtre & Cumuls Temporels (SQL)", href: "/resources/sql-data-analyst/04_solutions_reference.sql" },
    8: { title: "Vues Analytiques & Vues Matérialisées (SQL)", href: "/resources/sql-data-analyst/04_solutions_reference.sql" },
    9: { title: "Transactions & Intégrité des Données (SQL)", href: "/resources/sql-data-analyst/01_schema_postgresql.sql" },
    10: { title: "Optimisation EXPLAIN, Index & Rôles (SQL)", href: "/resources/sql-data-analyst/04_solutions_reference.sql" },
    11: { title: "Kit de Connexion PostgreSQL vers Power BI", href: "/resources/sql-data-analyst/02_chargement_donnees.sql" },
  },
  "excel-data-analyst": {
    0: { title: "Classeur Fondamentaux & Formules (XLSX)", href: "/resources/excel-data-analyst/01_fondamentaux_formules.xlsx" },
    1: { title: "Ventes Janvier 2026 (CSV)", href: "/resources/excel-data-analyst/ventes_2026_01.csv" },
    2: { title: "Ventes Février 2026 (CSV)", href: "/resources/excel-data-analyst/ventes_2026_02.csv" },
    3: { title: "Classeur Recherches & KPI RECHERCHEX (XLSX)", href: "/resources/excel-data-analyst/02_recherches_et_kpi.xlsx" },
    4: { title: "Ventes Mars 2026 (CSV)", href: "/resources/excel-data-analyst/ventes_2026_03.csv" },
    5: { title: "Ventes Avril 2026 (CSV)", href: "/resources/excel-data-analyst/ventes_2026_04.csv" },
    6: { title: "Classeur TCD & Visualisation Décisionnelle (XLSX)", href: "/resources/excel-data-analyst/03_tcd_et_visualisation.xlsx" },
    7: { title: "Guide Graphiques & Storytelling TCD", href: "/resources/excel-data-analyst/03_tcd_et_visualisation.xlsx" },
    8: { title: "Classeur Power Query, Modèle & Dashboard (XLSX)", href: "/resources/excel-data-analyst/04_power_query_modele_dashboard.xlsx" },
    9: { title: "Architecture Schéma en Étoile Power Pivot", href: "/resources/excel-data-analyst/04_power_query_modele_dashboard.xlsx" },
    10: { title: "Maquette Dashboard Commercial Exécutif", href: "/resources/excel-data-analyst/04_power_query_modele_dashboard.xlsx" },
    11: { title: "Classeur Final & Grille d'Évaluation CODIR", href: "/resources/excel-data-analyst/04_power_query_modele_dashboard.xlsx" },
  },
  "power-bi-data-analyst": {
    0: { title: "Kit de démarrage & Sources Référentiels (XLSX)", href: "/resources/power-bi-data-analyst/01_sources_et_referentiels.xlsx" },
    1: { title: "Données Brutes Ventes Janvier 2026 (CSV)", href: "/resources/power-bi-data-analyst/ventes_2026_01.csv" },
    2: { title: "Données Brutes Ventes Février 2026 (CSV)", href: "/resources/power-bi-data-analyst/ventes_2026_02.csv" },
    3: { title: "Architecture Schéma en Étoile & Modèle (XLSX)", href: "/resources/power-bi-data-analyst/02_modele_donnees.xlsx" },
    4: { title: "Spécification Table Calendrier DimDate (XLSX)", href: "/resources/power-bi-data-analyst/02_modele_donnees.xlsx" },
    5: { title: "Guide Syntaxe & Mesures DAX Base (XLSX)", href: "/resources/power-bi-data-analyst/03_dax_kpi.xlsx" },
    6: { title: "Catalogue des Mesures & KPIs Métier (XLSX)", href: "/resources/power-bi-data-analyst/03_dax_kpi.xlsx" },
    7: { title: "Mesures Time Intelligence & N-1 (XLSX)", href: "/resources/power-bi-data-analyst/03_dax_kpi.xlsx" },
    8: { title: "Cahier de Conception & Visualisations (XLSX)", href: "/resources/power-bi-data-analyst/04_cahier_dashboard.xlsx" },
    9: { title: "Spécifications Rapport Multi-Pages (XLSX)", href: "/resources/power-bi-data-analyst/04_cahier_dashboard.xlsx" },
    10: { title: "Guide Déploiement Power BI Service & Passerelle", href: "/resources/power-bi-data-analyst/04_cahier_dashboard.xlsx" },
    11: { title: "Matrice de Sécurité RLS & Audit Qualité (XLSX)", href: "/resources/power-bi-data-analyst/04_cahier_dashboard.xlsx" },
  },
  "statistics-data-science-python": {
    0: { title: "Dictionnaire des Données & Méthode (MD)", href: "/resources/statistics-data-science/dictionnaire_donnees.md" },
    1: { title: "Données Clients & RFM (CSV)", href: "/resources/statistics-data-science/transactions_clients.csv" },
    2: { title: "Historique Ventes Journalières (CSV)", href: "/resources/statistics-data-science/ventes_journalieres.csv" },
    3: { title: "Notebook de Départ & EDA (IPYNB)", href: "/resources/statistics-data-science/starter_notebook.ipynb" },
    4: { title: "Données Échantillonnage & Bootstrap (CSV)", href: "/resources/statistics-data-science/transactions_clients.csv" },
    5: { title: "Laboratoire Tests d'Hypothèses (IPYNB)", href: "/resources/statistics-data-science/starter_notebook.ipynb" },
    6: { title: "Données Comparaisons de Groupes (CSV)", href: "/resources/statistics-data-science/transactions_clients.csv" },
    7: { title: "Données Régression & Corrélations (CSV)", href: "/resources/statistics-data-science/transactions_clients.csv" },
    8: { title: "Pipeline Segmentation KMeans (IPYNB)", href: "/resources/statistics-data-science/starter_notebook.ipynb" },
    9: { title: "Série Temporelle Ventes 2024-2025 (CSV)", href: "/resources/statistics-data-science/ventes_journalieres.csv" },
    10: { title: "Protocole Évaluation & Walk-Forward", href: "/resources/statistics-data-science/starter_notebook.ipynb" },
    11: { title: "Pack Projet Final & Restitution CODIR", href: "/resources/statistics-data-science/dictionnaire_donnees.md" },
  },
  "machine-learning-python": {
    0: { title: "Cadrage & Workflow ML (Notebook)", href: "/resources/machine-learning-python/notebooks/00_workflow_ml.ipynb" },
    1: { title: "Préparation & Nettoyage (Notebook)", href: "/resources/machine-learning-python/notebooks/01_preparation.ipynb" },
    2: { title: "Feature Engineering & Encodage", href: "/resources/machine-learning-python/notebooks/02_feature_engineering.ipynb" },
    3: { title: "Régression Prédictive & Immobilier (CSV)", href: "/resources/machine-learning-python/biens_immobiliers.csv" },
    4: { title: "Classification & Dataset Churn (CSV)", href: "/resources/machine-learning-python/clients_churn.csv" },
    5: { title: "Modèles d'Ensemble & Forêts Aléatoires", href: "/resources/machine-learning-python/notebooks/05_ensembles.ipynb" },
    6: { title: "Traitement du Déséquilibre de Classes", href: "/resources/machine-learning-python/notebooks/06_desequilibre.ipynb" },
    7: { title: "Pipelines Scikit-Learn sans Fuite", href: "/resources/machine-learning-python/notebooks/07_pipeline_validation.ipynb" },
    8: { title: "Optimisation des Hyperparamètres", href: "/resources/machine-learning-python/notebooks/08_optimisation.ipynb" },
    9: { title: "Interprétabilité & Importance SHAP", href: "/resources/machine-learning-python/notebooks/09_interpretabilite.ipynb" },
    10: { title: "Robustesse, Biais & Stress Tests", href: "/resources/machine-learning-python/notebooks/10_robustesse.ipynb" },
    11: { title: "Projet Capstone & Model Card", href: "/resources/machine-learning-python/notebooks/11_restitution.ipynb" },
  },
  "data-engineering-python-sql": {
    0: { title: "Architecture & Blueprint Data (MD)", href: "/resources/data-engineering-python-sql/starter/00_architecture.md" },
    1: { title: "Script d'Ingestion API & Pagination", href: "/resources/data-engineering-python-sql/starter/01_ingestion.py" },
    2: { title: "Schéma Relationnel & Contraintes SQL", href: "/resources/data-engineering-python-sql/starter/02_schema.sql" },
    3: { title: "Contrat d'Interface & Schéma JSON", href: "/resources/data-engineering-python-sql/starter/03_contract.json" },
    4: { title: "Pipeline Ingestion Incrémentale Python", href: "/resources/data-engineering-python-sql/starter/04_incremental.py" },
    5: { title: "Tests de Qualité & Intégrité SQL", href: "/resources/data-engineering-python-sql/starter/05_quality.sql" },
    6: { title: "Modélisation Schéma en Étoile DWH", href: "/resources/data-engineering-python-sql/starter/06_star_schema.sql" },
    7: { title: "Configuration Projet Transformations dbt", href: "/resources/data-engineering-python-sql/starter/07_dbt_project.yml" },
    8: { title: "Orchestration & DAG Apache Airflow", href: "/resources/data-engineering-python-sql/starter/08_airflow_dag.py" },
    9: { title: "Stack Conteneurisée Docker Compose", href: "/resources/data-engineering-python-sql/starter/09_docker_compose.yml" },
    10: { title: "Monitoring, Alerting & Observabilité", href: "/resources/data-engineering-python-sql/starter/10_observability.py" },
    11: { title: "Pipeline CI/CD & Tests Automatisés", href: "/resources/data-engineering-python-sql/starter/11_ci.yml" },
  },
};

function normalizeMarkdown(raw?: string): string {
  if (!raw) return "";
  return raw.replace(/\\n/g, "\n").trim();
}

function Markdown({ children }: { children?: string }) {
  const normalized = normalizeMarkdown(children);
  return (
    <div className="space-y-3.5 text-sm sm:text-[15px] leading-7 text-slate-700">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children: c }) => (
            <h3 className="mt-5 mb-2 text-lg sm:text-xl font-extrabold text-[#0B2545] tracking-tight border-b border-slate-100 pb-2">
              {c}
            </h3>
          ),
          h2: ({ children: c }) => (
            <h4 className="mt-6 mb-2 flex items-center gap-2 text-base sm:text-lg font-extrabold text-[#0B2545]">
              <span className="h-4 w-1 rounded-full bg-[#00a86b]" />
              <span>{c}</span>
            </h4>
          ),
          h3: ({ children: c }) => (
            <h5 className="mt-4 mb-1.5 text-sm sm:text-base font-bold text-[#0B2545]">{c}</h5>
          ),
          p: ({ children: c }) => <p className="leading-7 text-slate-700">{c}</p>,
          ul: ({ children: c }) => <ul className="list-disc pl-5 space-y-1.5 text-slate-700">{c}</ul>,
          ol: ({ children: c }) => <ol className="list-decimal pl-5 space-y-1.5 text-slate-700">{c}</ol>,
          li: ({ children: c }) => <li className="leading-6">{c}</li>,
          strong: ({ children: c }) => <strong className="font-bold text-[#0B2545]">{c}</strong>,
          a: ({ href, children: c }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#008b58] underline underline-offset-2 hover:text-[#0B2545]"
            >
              {c}
            </a>
          ),
          blockquote: ({ children: c }) => (
            <blockquote className="my-3 rounded-r-xl border-l-4 border-[#00a86b] bg-emerald-50/70 px-4 py-3 text-slate-700">
              {c}
            </blockquote>
          ),
          pre: ({ children: c }) => (
            <pre className="my-3 overflow-x-auto rounded-2xl bg-[#0B1528] p-4 text-xs sm:text-sm font-mono text-emerald-300 shadow-sm">
              {c}
            </pre>
          ),
          code: ({ className, children: c }) => {
            const isBlock = Boolean(className);
            if (isBlock) {
              return <code className="font-mono text-emerald-300">{c}</code>;
            }
            return (
              <code className="rounded-md bg-slate-100 border border-slate-200/80 px-1.5 py-0.5 font-mono text-[13px] font-semibold text-[#0B2545]">
                {c}
              </code>
            );
          },
          table: ({ children: c }) => (
            <div className="my-4 overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">{c}</table>
            </div>
          ),
          thead: ({ children: c }) => <thead className="bg-[#F4F7FA] text-[#0B2545]">{c}</thead>,
          th: ({ children: c }) => <th className="border-b border-slate-200 px-3 py-2 font-bold">{c}</th>,
          td: ({ children: c }) => <td className="border-b border-slate-100 px-3 py-2 text-slate-700">{c}</td>,
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}

export default function CourseLearningContent({
  courseSlug,
  moduleId,
  moduleOrder,
  completed,
  passScore,
  bestScore,
  onValidated,
  activeStepId,
  onSelectStep,
  onStepsReady,
  nextModuleHref,
  nextModuleTitle,
  rightPanelOpen = false,
}: {
  courseSlug: string;
  moduleId: string;
  moduleOrder: number;
  completed: boolean;
  passScore: number;
  bestScore?: number | null;
  onValidated: (result?: QuizResult) => void;
  activeStepId?: string;
  onSelectStep?: (stepId: string) => void;
  onStepsReady?: (steps: LearningStepItem[]) => void;
  nextModuleHref?: string | null;
  nextModuleTitle?: string | null;
  rightPanelOpen?: boolean;
}) {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [theory, setTheory] = useState<Theory>({ glossary: [], diagrams: [], resources: [] });
  const [projects, setProjects] = useState<Project[]>([]);
  const [internalStepId, setInternalStepId] = useState<string>("");
  const [visitedSteps, setVisitedSteps] = useState<Record<string, boolean>>({});
  const [openHints, setOpenHints] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [submissionNotes, setSubmissionNotes] = useState("");
  const [submittingProject, setSubmittingProject] = useState(false);
  const [projectMessage, setProjectMessage] = useState("");

  const projectStorageKey = `koryxa_project_draft_${courseSlug}_${moduleId}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setVisitedSteps({});

    Promise.all([
      contentAPI.lessons(courseSlug, moduleId),
      contentAPI.exercises(courseSlug, moduleId),
      contentAPI.theory(courseSlug),
      contentAPI.projects(courseSlug),
    ])
      .then(([l, e, t, p]) => {
        if (!active) return;
        const rows = (l.data || []) as Lesson[];
        setLessons(rows);
        setExercises(e.data || []);
        setTheory(t.data || { glossary: [], diagrams: [], resources: [] });
        setProjects(p.data || []);
      })
      .catch((err) => active && setError(getApiErrorMessage(err)))
      .finally(() => active && setLoading(false));

    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(projectStorageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.url) setSubmissionUrl(parsed.url);
          if (parsed.notes) setSubmissionNotes(parsed.notes);
        }
      } catch {}
    }

    return () => {
      active = false;
    };
  }, [courseSlug, moduleId, projectStorageKey]);

  const moduleTheory = useMemo(
    () => ({
      diagrams: theory.diagrams.filter((item) => !item.module_id || item.module_id === moduleId),
      resources: theory.resources.filter((item) => !item.module_id || item.module_id === moduleId),
    }),
    [theory, moduleId]
  );

  const project = projects[0];
  const milestone = project?.milestones?.find((item) => item.module_id === moduleId);
  const practicalResource = practicalResourcesByCourse[courseSlug]?.[moduleOrder];

  const hasPracticeContent =
    exercises.length > 0 ||
    moduleTheory.diagrams.length > 0 ||
    moduleTheory.resources.length > 0 ||
    Boolean(practicalResource) ||
    Boolean(milestone);

  // Construire le tunnel ordonné des étapes du module
  // Pour SQL, le Laboratoire SQL interactif est intégré directement DANS l'étape Pratique
  // juste sous les consignes d'exercices pour répondre sans quitter l'écran !
  const steps = useMemo<LearningStepItem[]>(() => {
    const list: LearningStepItem[] = [];
    lessons.forEach((lesson, idx) => {
      const num = idx + 1;
      list.push({
        id: `lesson-${lesson.id}`,
        label: `Leçon ${num} · ${lesson.title}`,
        shortLabel: `Leçon ${num}`,
        kind: "lesson",
        duration: `${lesson.estimated_minutes} min`,
      });
    });
    const hasInteractiveLab =
      courseSlug === "sql-data-analyst" ||
      courseSlug === "excel-data-analyst" ||
      courseSlug === "power-bi-data-analyst" ||
      courseSlug === "statistics-data-science-python" ||
      courseSlug === "python-data-analyst" ||
      courseSlug === "machine-learning-python" ||
      courseSlug === "llm-rag" ||
      courseSlug === "data-engineering-python-sql";

    if (hasPracticeContent || hasInteractiveLab) {
      list.push({
        id: "practice",
        label:
          courseSlug === "sql-data-analyst"
            ? "Exercices & Labo SQL interactif"
            : courseSlug === "excel-data-analyst"
            ? "Exercices & Labo Excel interactif"
            : courseSlug === "power-bi-data-analyst"
            ? "Exercices & Labo Power BI / DAX"
            : courseSlug === "statistics-data-science-python"
            ? "Exercices & Labo Python Statistiques"
            : courseSlug === "python-data-analyst"
            ? "Exercices & Labo Python interactif"
            : courseSlug === "machine-learning-python"
            ? "Exercices & Labo Machine Learning"
            : courseSlug === "llm-rag"
            ? "Exercices & Labo RAG interactif"
            : courseSlug === "data-engineering-python-sql"
            ? "Exercices & Labo Data Engineering"
            : "Exercices, Ressources & Projet",
        shortLabel:
          courseSlug === "sql-data-analyst"
            ? "Pratique & SQL"
            : courseSlug === "excel-data-analyst"
            ? "Pratique & Excel"
            : courseSlug === "power-bi-data-analyst"
            ? "Pratique & DAX"
            : courseSlug === "statistics-data-science-python"
            ? "Pratique & Python"
            : courseSlug === "python-data-analyst"
            ? "Pratique & Python"
            : courseSlug === "machine-learning-python"
            ? "Pratique & ML"
            : courseSlug === "llm-rag"
            ? "Pratique & RAG"
            : courseSlug === "data-engineering-python-sql"
            ? "Pratique & ETL"
            : "Pratique",
        kind: hasInteractiveLab ? "lab" : "practice",
      });
    }
    list.push({
      id: "quiz",
      label: `QCM de validation (≥ ${passScore}/20)`,
      shortLabel: "QCM",
      kind: "quiz",
    });
    return list;
  }, [lessons, courseSlug, hasPracticeContent, passScore]);

  useEffect(() => {
    if (steps.length > 0) {
      onStepsReady?.(steps);
      if (!internalStepId || !steps.some((s) => s.id === internalStepId)) {
        setInternalStepId(steps[0].id);
      }
    }
  }, [steps, internalStepId, onStepsReady]);

  const currentStepId =
    activeStepId && steps.some((s) => s.id === activeStepId)
      ? activeStepId
      : internalStepId || steps[0]?.id || "";

  const currentIndex = Math.max(0, steps.findIndex((s) => s.id === currentStepId));
  const prevStep = currentIndex > 0 ? steps[currentIndex - 1] : null;
  const nextStep = currentIndex < steps.length - 1 ? steps[currentIndex + 1] : null;

  const goToStep = (stepId: string) => {
    setVisitedSteps((prev) => ({ ...prev, [currentStepId]: true }));
    setInternalStepId(stepId);
    onSelectStep?.(stepId);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleUrlChange = (val: string) => {
    setSubmissionUrl(val);
    if (typeof window !== "undefined") {
      localStorage.setItem(projectStorageKey, JSON.stringify({ url: val, notes: submissionNotes }));
    }
  };

  const handleNotesChange = (val: string) => {
    setSubmissionNotes(val);
    if (typeof window !== "undefined") {
      localStorage.setItem(projectStorageKey, JSON.stringify({ url: submissionUrl, notes: val }));
    }
  };

  const submitProject = async () => {
    setSubmittingProject(true);
    setProjectMessage("");
    try {
      await validationAPI.submitFinalProject(
        submissionUrl || undefined,
        submissionNotes || undefined,
        courseSlug
      );
      setProjectMessage("Avancement enregistré et envoyé pour évaluation.");
      if (typeof window !== "undefined") {
        localStorage.removeItem(projectStorageKey);
      }
    } catch (err) {
      setProjectMessage(getApiErrorMessage(err));
    } finally {
      setSubmittingProject(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-6 text-slate-600 shadow-xs">
        <Loader2 className="animate-spin text-[#00a86b]" size={20} />
        <span className="text-sm font-semibold">Chargement du contenu pédagogique…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm font-semibold text-rose-800">
        Impossible de charger ce module. {error}
      </div>
    );
  }

  const activeLessonIdx = currentStepId.startsWith("lesson-")
    ? lessons.findIndex((l) => `lesson-${l.id}` === currentStepId)
    : -1;
  const activeLesson = activeLessonIdx >= 0 ? lessons[activeLessonIdx] : null;

  return (
    <div className="space-y-5 pb-20">
      {/* Barre d'étapes du Tunnel (navigation directe 1 clic) */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-2 shadow-2xs">
        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {steps.map((step, idx) => {
            const isActive = step.id === currentStepId;
            const isDone = Boolean(visitedSteps[step.id]) || (step.kind === "quiz" && completed);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => goToStep(step.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  isActive
                    ? "bg-[#0B2545] text-white shadow-xs"
                    : isDone
                    ? "bg-emerald-50 text-[#008b58] hover:bg-emerald-100"
                    : "text-slate-600 hover:bg-slate-100 hover:text-[#0B2545]"
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold ${
                    isActive
                      ? "bg-[#00a86b] text-white"
                      : isDone
                      ? "bg-[#00a86b] text-white"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {isDone && !isActive ? "✓" : idx + 1}
                </span>
                <span>{step.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ÉTAPE LEÇON (1 seule leçon ciblée à la fois, zéro mur interminable) */}
      {activeLesson && (
        <article className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-8 shadow-[0_2px_14px_rgba(11,37,69,0.05)] space-y-6">
          <div className="border-b border-slate-100 pb-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[#008b58]">
                <BookOpenCheck size={13} /> Leçon {activeLessonIdx + 1}
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500">{activeLesson.estimated_minutes} min de lecture</span>
            </div>
            <h2 className="mt-2.5 text-2xl sm:text-3xl font-extrabold text-[#0B2545] tracking-tight leading-snug">
              {activeLesson.title}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{activeLesson.summary}</p>
          </div>

          {activeLesson.objectives?.length > 0 && (
            <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4 sm:p-5">
              <p className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-blue-800">
                Ce que tu vas maîtriser dans cette leçon
              </p>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700">
                {activeLesson.objectives.map((o) => (
                  <li key={o} className="flex items-start gap-2">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#00a86b]" />
                    <span>{o}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Markdown>{activeLesson.content_md}</Markdown>

          {activeLesson.validation_prompt && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#008b58]">
                Question de contrôle rapide
              </p>
              <p className="mt-1.5 text-sm font-medium leading-6 text-slate-700">
                {activeLesson.validation_prompt}
              </p>
            </div>
          )}
        </article>
      )}

      {/* ÉTAPE PRATIQUE : Exercices guidés + Labo SQL juste dessous + Fichiers pgAdmin */}
      {currentStepId === "practice" && (
        <div className="space-y-6">
          {exercises.length > 0 && (
            <section className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-[0_2px_14px_rgba(11,37,69,0.05)]">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <FlaskConical size={20} />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Mise en pratique guidée
                  </p>
                  <h2 className="text-xl font-extrabold text-[#0B2545]">
                    Exercices du module
                  </h2>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                {exercises.map((exercise) => (
                  <div
                    key={exercise.id}
                    className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5"
                  >
                    <h3 className="text-base sm:text-lg font-extrabold text-[#0B2545]">
                      {exercise.title}
                    </h3>
                    <div className="mt-3">
                      <Markdown>{exercise.brief_md}</Markdown>
                    </div>

                    {exercise.expected_result_md && (
                      <div className="mt-4 rounded-xl border border-emerald-200/70 bg-white p-4">
                        <p className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-[#008b58]">
                          Ce que tu dois obtenir
                        </p>
                        <Markdown>{exercise.expected_result_md}</Markdown>
                      </div>
                    )}

                    {exercise.hints?.length > 0 && (
                      <div className="mt-4">
                        <button
                          type="button"
                          onClick={() => setOpenHints(!openHints)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 transition"
                        >
                          <Lightbulb size={14} /> {openHints ? "Masquer les indices" : "Besoin d'un indice ?"}
                        </button>
                        {openHints && (
                          <ul className="mt-3 space-y-1.5 rounded-xl border border-amber-200 bg-white p-4 text-xs sm:text-sm text-slate-700">
                            {exercise.hints.map((h, i) => (
                              <li key={i}>• {h}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    {exercise.starter_files && exercise.starter_files.length > 0 && (
                      <div className="mt-4 border-t border-slate-200/70 pt-3">
                        <p className="mb-2 text-[11px] font-bold text-slate-500">
                          {courseSlug === "sql-data-analyst"
                            ? "Fichiers optionnels (si tu pratiques aussi sur ton pgAdmin local) :"
                            : courseSlug === "excel-data-analyst"
                            ? "Fichiers classeurs à télécharger (pour pratiquer aussi dans Excel sur ton PC) :"
                            : courseSlug === "power-bi-data-analyst"
                            ? "Fichiers sources à télécharger (pour pratiquer aussi dans Power BI Desktop) :"
                            : "Fichiers de travail à télécharger :"}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {exercise.starter_files.map((file, idx) => (
                            <a
                              key={idx}
                              href={file.path || "#"}
                              download
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] hover:text-[#008b58] transition"
                            >
                              <FileCode size={13} className="text-[#00a86b]" /> {file.name || "fichier"}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Laboratoires interactifs placés DIRECTEMENT SOUS les consignes d'exercices ! */}
          {courseSlug === "sql-data-analyst" && <SqlInteractiveLab moduleOrder={moduleOrder} />}
          {courseSlug === "excel-data-analyst" && <ExcelInteractiveLab moduleOrder={moduleOrder} />}
          {courseSlug === "power-bi-data-analyst" && <PowerBiInteractiveLab moduleOrder={moduleOrder} />}
          {courseSlug === "statistics-data-science-python" && <StatisticsPythonLab moduleOrder={moduleOrder} />}
          {courseSlug === "python-data-analyst" && <PythonDataAnalystLab moduleOrder={moduleOrder} />}
          {courseSlug === "machine-learning-python" && <MachineLearningPythonLab moduleOrder={moduleOrder} />}
          {courseSlug === "llm-rag" && <LlmRagInteractiveLab moduleOrder={moduleOrder} />}
          {courseSlug === "data-engineering-python-sql" && <DataEngineeringLab moduleOrder={moduleOrder} />}

          {practicalResource && (
            <section className="rounded-3xl border border-slate-200/80 bg-[#0B2545] p-5 sm:p-6 text-white shadow-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 text-emerald-300">
                    <Download size={20} />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      Pour pratiquer aussi sur ton PC (optionnel)
                    </p>
                    <h2 className="text-base sm:text-lg font-extrabold text-white">
                      {practicalResource.title}
                    </h2>
                  </div>
                </div>
                <a
                  href={practicalResource.href}
                  download
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#00a86b] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs transition hover:bg-[#008b58] shrink-0"
                >
                  <Download size={15} /> Télécharger le fichier
                </a>
              </div>
            </section>
          )}

          {(moduleTheory.diagrams.length > 0 || moduleTheory.resources.length > 0) && (
            <section className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-[0_2px_14px_rgba(11,37,69,0.05)]">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <Network size={20} />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                    Références
                  </p>
                  <h2 className="text-xl font-extrabold text-[#0B2545]">Supports &amp; Aide-mémoire</h2>
                </div>
              </div>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {moduleTheory.diagrams.map((d) => (
                  <div key={d.id} className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5">
                    <p className="text-base font-extrabold text-[#0B2545]">{d.title}</p>
                    <p className="mt-1.5 text-sm leading-6 text-slate-600">{d.description}</p>
                  </div>
                ))}
                {moduleTheory.resources.map((r) => (
                  <div key={r.id} className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5">
                    <p className="text-base font-extrabold text-[#0B2545]">{r.title}</p>
                    <p className="mt-1.5 text-sm leading-6 text-slate-600">{r.summary}</p>
                    {r.content_md && (
                      <div className="mt-3 pt-3 border-t border-slate-200/70">
                        <Markdown>{r.content_md}</Markdown>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {milestone && (
            <section className="rounded-3xl border border-amber-200/80 bg-white p-5 sm:p-7 shadow-[0_2px_14px_rgba(11,37,69,0.05)] space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <Target size={20} />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                      Projet fil rouge · Étape {milestone.order_index}
                    </p>
                    <h2 className="text-lg sm:text-xl font-extrabold text-[#0B2545]">
                      {milestone.title}
                    </h2>
                  </div>
                </div>
                <span className="rounded-full border border-slate-200 bg-[#F8FAFC] px-3 py-1 text-[11px] font-bold text-slate-600">
                  Facultatif pour le module suivant
                </span>
              </div>

              <p className="text-sm leading-6 text-slate-600">{milestone.description}</p>
              <p className="rounded-xl bg-[#F8FAFC] border border-slate-200/70 px-3.5 py-2.5 text-xs text-slate-600">
                Cette étape t&apos;aide à construire progressivement ton projet final de portfolio. Seul le{" "}
                <strong className="text-[#0B2545]">QCM (≥ {passScore}/20)</strong> est obligatoire pour débloquer le module suivant.
              </p>

              {(milestone.deliverables?.length > 0 || milestone.acceptance_criteria?.length > 0) && (
                <div className="grid gap-3 md:grid-cols-2">
                  {milestone.deliverables?.length > 0 && (
                    <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B2545]">
                        Livrables attendus
                      </p>
                      <ul className="mt-2 space-y-1.5 text-xs sm:text-sm text-slate-700">
                        {milestone.deliverables.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#00a86b]" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {milestone.acceptance_criteria?.length > 0 && (
                    <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B2545]">
                        Critères de réussite
                      </p>
                      <ul className="mt-2 space-y-1.5 text-xs sm:text-sm text-slate-700">
                        {milestone.acceptance_criteria.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-amber-600" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-3 pt-1">
                <input
                  type="url"
                  placeholder="Lien vers ton livrable (GitHub, Drive, fichier SQL…) — optionnel"
                  value={submissionUrl}
                  onChange={(e) => handleUrlChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-sm text-[#0B2545] placeholder:text-slate-400 outline-none focus:border-[#00a86b] focus:bg-white transition"
                />
                <textarea
                  placeholder="Tes notes ou remarques sur cette étape — optionnel"
                  value={submissionNotes}
                  onChange={(e) => handleNotesChange(e.target.value)}
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-sm text-[#0B2545] placeholder:text-slate-400 outline-none focus:border-[#00a86b] focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={submitProject}
                  disabled={submittingProject}
                  className="inline-flex items-center gap-2 rounded-full bg-[#0B2545] px-5 py-2.5 text-xs sm:text-sm font-bold text-white transition hover:bg-[#00a86b] disabled:opacity-50"
                >
                  {submittingProject ? <Loader2 className="animate-spin" size={15} /> : <Send size={15} />}
                  Enregistrer mon avancement
                </button>
                {projectMessage && (
                  <p className="text-xs font-bold text-[#008b58]">{projectMessage}</p>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ÉTAPE QCM DE VALIDATION */}
      {currentStepId === "quiz" && (
        <div className="space-y-5">
          <QuizBlock
            moduleId={moduleId}
            passScore={passScore}
            isValidated={completed}
            bestScore={bestScore}
            nextModuleHref={nextModuleHref}
            nextModuleTitle={nextModuleTitle}
            onValidated={onValidated}
          />
        </div>
      )}

      {/* BARRE DE NAVIGATION DU TUNNEL COLLÉE TOUT EN BAS DE L'ÉCRAN (s'adapte dynamiquement au panneau Tuteur IA) */}
      <div
        className={`fixed bottom-0 left-0 lg:left-72 xl:left-80 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(11,37,69,0.08)] transition-[right] duration-300 ease-out ${
          rightPanelOpen ? "right-0 lg:right-[380px] xl:right-[420px]" : "right-0"
        }`}
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          {prevStep ? (
            <button
              type="button"
              onClick={() => goToStep(prevStep.id)}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#F8FAFC] px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:border-[#0B2545] hover:text-[#0B2545] transition"
            >
              <ArrowLeft size={15} /> {prevStep.shortLabel}
            </button>
          ) : (
            <span className="text-xs font-semibold text-slate-400">Début du module</span>
          )}

          <span className="hidden sm:inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
            Étape {currentIndex + 1} / {steps.length}
          </span>

          {nextStep ? (
            <button
              type="button"
              onClick={() => goToStep(nextStep.id)}
              className="inline-flex items-center gap-2 rounded-full bg-[#00a86b] px-5 py-2 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:bg-[#008b58] transition"
            >
              {nextStep.kind === "lab" && <Database size={15} />}
              {nextStep.kind === "quiz" && <ClipboardCheck size={15} />}
              <span>Suivant : {nextStep.shortLabel}</span>
              <ArrowRight size={15} />
            </button>
          ) : completed && nextModuleHref ? (
            <Link
              href={nextModuleHref}
              className="inline-flex items-center gap-2 rounded-full bg-[#0B2545] px-5 py-2 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:bg-[#00a86b] transition"
            >
              Module suivant <ArrowRight size={15} />
            </Link>
          ) : (
            <span className="text-xs font-bold text-[#008b58]">
              Valide le QCM (≥ {passScore}/20) pour la suite
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
