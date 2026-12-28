-- ============================================================================
-- KORYXA FORMATION — SQL DATA ANALYST AVEC POSTGRESQL
-- Fichier 01 : Création du schéma relationnel pédagogique (formation_sql)
--
-- COMMENT UTILISER CE FICHIER :
-- 1. Ouvre pgAdmin 4 (ou DBeaver) et connecte-toi à ta base PostgreSQL.
-- 2. Ouvre le "Query Tool" (Outil de requête).
-- 3. Exécute tout ce script (bouton Play ou touche F5).
-- 4. Rafraîchis l'arborescence : tu verras apparaître le schéma "formation_sql"
--    contenant les 5 tables prêtes à recevoir les données CSV.
-- ============================================================================

-- 1. Création du schéma logique "formation_sql"
-- Un schéma fonctionne comme un dossier à l'intérieur de ta base de données
-- pour ranger proprement les tables d'un même projet sans polluer "public".
CREATE SCHEMA IF NOT EXISTS formation_sql;

-- Indique à PostgreSQL de travailler par défaut dans "formation_sql"
-- (tu pourras écrire "SELECT * FROM clients" au lieu de "formation_sql.clients").
SET search_path TO formation_sql, public;


-- ============================================================================
-- TABLE 1 : regions (Table de référence géographique)
-- Rôle : stocker chaque région commerciale et son responsable une seule fois.
-- On la crée EN PREMIER car la table "clients" va s'y référer.
-- ============================================================================
CREATE TABLE IF NOT EXISTS regions (
  code_region text PRIMARY KEY,    -- Clé primaire : identifiant unique (ex: 'R01'), jamais vide ni en double
  region      text NOT NULL,       -- Nom officiel de la région (ex: 'Dakar'), obligatoire
  responsable text NOT NULL        -- Nom du responsable régional (ex: 'Awa Ndiaye'), obligatoire
);


-- ============================================================================
-- TABLE 2 : produits (Catalogue des articles vendus)
-- Rôle : centraliser le prix de vente et le coût d'achat de chaque produit.
-- Note pro : on utilise numeric(12,2) pour l'argent (calcul exact au centime,
-- contrairement à float qui peut créer des erreurs d'arrondi).
-- ============================================================================
CREATE TABLE IF NOT EXISTS produits (
  code_produit  text PRIMARY KEY,                               -- Identifiant unique (ex: 'P001')
  produit       text NOT NULL,                                  -- Libellé commercial (ex: 'Laptop Pro 14')
  categorie     text NOT NULL,                                  -- Famille produit ('Informatique', 'Mobilier'...)
  prix_unitaire numeric(12,2) NOT NULL CHECK (prix_unitaire >= 0), -- Prix de vente : interdit les prix négatifs
  cout_unitaire numeric(12,2) NOT NULL CHECK (cout_unitaire >= 0)  -- Coût d'achat : interdit les coûts négatifs
);


-- ============================================================================
-- TABLE 3 : clients (Portefeuille clients de l'entreprise)
-- Rôle : stocker chaque client et le relier proprement à sa région.
-- ============================================================================
CREATE TABLE IF NOT EXISTS clients (
  code_client text PRIMARY KEY,                         -- Identifiant unique client (ex: 'C001')
  client      text NOT NULL,                            -- Nom du client
  segment     text NOT NULL,                            -- Catégorie ('Grand compte', 'PME', 'Particulier')
  code_region text REFERENCES regions(code_region),     -- Clé étrangère : doit exister dans regions(code_region)
  email       text                                      -- Email de contact (peut être NULL si inconnu)
);


-- ============================================================================
-- TABLE 4 : ventes (Table de faits — historique des transactions)
-- Rôle : enregistrer chaque vente unitaire sans répéter les infos produits/clients.
-- Grain de la table : 1 ligne = 1 vente identifiée par id_vente.
-- ============================================================================
CREATE TABLE IF NOT EXISTS ventes (
  id_vente     text PRIMARY KEY,                                  -- Identifiant unique de la transaction (ex: 'V0001')
  date_vente   date NOT NULL,                                     -- Date au format AAAA-MM-JJ (ex: '2026-01-01')
  code_produit text NOT NULL REFERENCES produits(code_produit),   -- Clé étrangère vers le catalogue produits
  code_client  text NOT NULL REFERENCES clients(code_client),     -- Clé étrangère vers le portefeuille clients
  quantite     integer NOT NULL CHECK (quantite > 0),             -- Entier strictement positif (interdit 0 ou -1)
  canal        text NOT NULL                                      -- Canal de vente ('En ligne', 'Boutique', 'Partenaire')
);


-- ============================================================================
-- TABLE 5 : objectifs (Objectifs mensuels de chiffre d'affaires)
-- Rôle : comparer le CA réel calculé depuis "ventes" aux cibles de la direction.
-- ============================================================================
CREATE TABLE IF NOT EXISTS objectifs (
  mois        date PRIMARY KEY,                               -- Premier jour du mois (ex: '2026-01-01' pour janvier)
  objectif_ca numeric(14,2) NOT NULL CHECK (objectif_ca >= 0) -- Objectif mensuel de CA (jamais négatif)
);

-- ============================================================================
-- VÉRIFICATION RAPIDE (décommente la ligne ci-dessous pour vérifier tes 5 tables) :
-- SELECT table_name FROM information_schema.tables WHERE table_schema = 'formation_sql';
-- ============================================================================
