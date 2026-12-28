-- ============================================================================
-- KORYXA FORMATION — SQL DATA ANALYST AVEC POSTGRESQL
-- Fichier 02 : Chargement des 5 fichiers CSV dans PostgreSQL
--
-- IMPORTANT : l'ordre de chargement respecte les clés étrangères !
-- 1. On charge d'abord les tables indépendantes (regions, produits, objectifs)
-- 2. Puis clients (qui dépend de regions)
-- 3. Puis ventes (qui dépend de produits ET de clients)
--
-- COMMENT LANCER AVEC psql :
-- Place-toi dans le dossier contenant les fichiers CSV puis exécute :
--   psql -U postgres -d koryxa_sql -f 02_chargement_donnees.sql
-- ============================================================================

SET search_path TO formation_sql, public;

-- Chargement des tables de référence (séparateur ';', 1re ligne = en-têtes, encodage UTF-8)
\copy regions FROM 'regions.csv' WITH (FORMAT csv, HEADER true, DELIMITER ';', ENCODING 'UTF8');
\copy produits FROM 'produits.csv' WITH (FORMAT csv, HEADER true, DELIMITER ';', ENCODING 'UTF8');

-- Chargement du portefeuille clients (nécessite que regions soit déjà remplie)
\copy clients FROM 'clients.csv' WITH (FORMAT csv, HEADER true, DELIMITER ';', ENCODING 'UTF8');

-- Chargement des transactions de ventes (nécessite que produits et clients soient remplis)
\copy ventes FROM 'ventes.csv' WITH (FORMAT csv, HEADER true, DELIMITER ';', ENCODING 'UTF8');

-- Chargement des objectifs mensuels de chiffre d'affaires
\copy objectifs FROM 'objectifs.csv' WITH (FORMAT csv, HEADER true, DELIMITER ';', ENCODING 'UTF8');

-- Contrôle rapide des volumes chargés dans les 5 tables
SELECT 'regions' AS table_nom, COUNT(*) AS nb_lignes FROM regions
UNION ALL SELECT 'produits', COUNT(*) FROM produits
UNION ALL SELECT 'clients', COUNT(*) FROM clients
UNION ALL SELECT 'ventes', COUNT(*) FROM ventes
UNION ALL SELECT 'objectifs', COUNT(*) FROM objectifs;
