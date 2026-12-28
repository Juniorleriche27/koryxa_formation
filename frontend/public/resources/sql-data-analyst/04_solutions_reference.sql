-- ============================================================================
-- KORYXA FORMATION — SQL DATA ANALYST AVEC POSTGRESQL
-- Fichier 04 : Corrigés de référence commentés (à consulter après tentative)
-- ============================================================================

SET search_path TO formation_sql, public;

-- MODULE 1 — Filtrer les clients professionnels (PME et Grand compte) et trier
SELECT code_client, client, segment
FROM clients
WHERE segment IN ('PME', 'Grand compte')
ORDER BY client;

-- MODULE 3 — Chiffre d'affaires total par région, classé du plus élevé au plus bas
SELECT
  region,
  SUM(chiffre_affaires) AS ca
FROM ventes_enrichies
GROUP BY region
ORDER BY ca DESC;

-- MODULE 7 — CTE + Fonctions de fenêtre : cumul annuel et comparaison mois précédent (LAG)
WITH mensuel AS (
  -- Étape 1 : agréger le chiffre d'affaires au niveau mensuel
  SELECT
    date_trunc('month', date_vente)::date AS mois,
    SUM(chiffre_affaires) AS ca
  FROM ventes_enrichies
  GROUP BY 1
)
-- Étape 2 : calculer le cumul progressif et récupérer le CA du mois précédent
SELECT
  mois,
  ca,
  SUM(ca) OVER (ORDER BY mois) AS cumul_ca,
  LAG(ca) OVER (ORDER BY mois) AS ca_precedent
FROM mensuel
ORDER BY mois;

-- MODULE 8 — Vue matérialisée mensuelle par région pour accélérer le reporting BI
-- Penser à l'actualiser après chaque import : REFRESH MATERIALIZED VIEW synthese_mensuelle;
CREATE MATERIALIZED VIEW IF NOT EXISTS synthese_mensuelle AS
SELECT
  date_trunc('month', date_vente)::date AS mois,
  region,
  SUM(chiffre_affaires) AS ca
FROM ventes_enrichies
GROUP BY 1, 2;
