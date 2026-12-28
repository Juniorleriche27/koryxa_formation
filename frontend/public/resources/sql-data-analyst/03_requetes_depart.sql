-- ============================================================================
-- KORYXA FORMATION — SQL DATA ANALYST AVEC POSTGRESQL
-- Fichier 03 : Requêtes de départ, exploration et vue analytique enrichie
-- ============================================================================

SET search_path TO formation_sql, public;

-- 1. Exploration rapide : afficher les 10 premiers clients triés par code_client
-- Bonne pratique : toujours limiter l'aperçu (LIMIT 10) lors de l'exploration.
SELECT code_client, client, segment, code_region, email
FROM clients
ORDER BY code_client
LIMIT 10;

-- 2. Création de la vue analytique "ventes_enrichies"
-- Pourquoi créer une vue ? Pour ne pas réécrire 3 jointures et les formules
-- de chiffre d'affaires / marge à chaque nouvelle analyse.
CREATE OR REPLACE VIEW ventes_enrichies AS
SELECT
  v.id_vente,
  v.date_vente,
  c.code_client,
  c.client,
  c.segment,
  r.region,
  p.code_produit,
  p.produit,
  p.categorie,
  v.quantite,
  p.prix_unitaire,
  p.cout_unitaire,
  -- Chiffre d'affaires = quantité vendue × prix unitaire
  v.quantite * p.prix_unitaire AS chiffre_affaires,
  -- Marge brute = quantité vendue × (prix de vente - coût d'achat)
  v.quantite * (p.prix_unitaire - p.cout_unitaire) AS marge,
  v.canal
FROM ventes v
JOIN clients c USING (code_client)
JOIN regions r USING (code_region)
JOIN produits p USING (code_produit);

-- 3. Exemple de KPI mensuels calculés proprement à partir de la vue enrichie
-- date_trunc('month', date_vente) ramène chaque date au 1er jour de son mois.
SELECT
  date_trunc('month', date_vente)::date AS mois,
  SUM(chiffre_affaires) AS ca,
  SUM(marge) AS marge,
  COUNT(DISTINCT code_client) AS clients_actifs
FROM ventes_enrichies
GROUP BY 1
ORDER BY 1;
