import type { Metadata } from "next";
import MementoExplorer from "@/components/mementos/MementoExplorer";
import { AI_ENGINEERING_SECTIONS } from "@/lib/mementoAiEngineering";

export const metadata: Metadata = {
  title: "Feuille de route AI Engineering 2027 — LLM, RAG, Agents, Evals & Sécurité | KORYXA",
  description:
    "Mémento gratuit en ligne des concepts clés de l'AI Engineering : LLM, RAG avancé, System Design, AI Agents & MCP, Backend IA, Evals, Sécurité IA et Déploiement.",
};

export default function MementoAiEngineeringPage() {
  return (
    <MementoExplorer
      storageKey="koryxa_memento_ai_engineering_v1"
      headerBadge="AI Engineering 100 % Offert"
      heroBadge="Feuille de route AI Engineering 2027 · 8 blocs · 0 FCFA"
      heroTitleLine1="AI Engineering 2027 :"
      heroTitleLine2="LLM, RAG, Agents & Production"
      heroSubtitle="De la tokenization au RAG hybride, des Agents & MCP jusqu’aux Evals, à la sécurité OWASP LLM et au déploiement — apprends et coche chaque concept clé sur KORYXA."
      searchPlaceholder="Chercher un concept (ex. RAG, MCP, Reranking, OWASP)..."
      sections={AI_ENGINEERING_SECTIONS}
      ctaTitle="Prêt(e) à construire ton propre assistant IA documentaire en production ?"
      ctaSubtitle="Passe de la théorie à la pratique avec notre formation certifiante LLM RAG Developer (accès à vie)."
      ctaPrimary={{ label: "Formation LLM RAG Developer", href: "/llm-rag" }}
      ctaSecondary={{ label: "Mémento 160 fonctions Python", href: "/memento-python" }}
    />
  );
}
