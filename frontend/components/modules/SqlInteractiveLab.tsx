"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Database, Loader2, Play, RotateCcw, Table2 } from "lucide-react";

type SqlPyodideRuntime = {
  loadPackage?: (packages: string | string[]) => Promise<void>;
  runPythonAsync: (code: string) => Promise<unknown>;
};

type SqlWindow = {
  loadPyodide?: (config?: { indexURL?: string }) => Promise<SqlPyodideRuntime>;
  __koryxaPyodidePromise?: Promise<SqlPyodideRuntime>;
  __koryxaSqlDbReady?: Promise<SqlPyodideRuntime>;
};

const PYODIDE_LOADER_URL = "/pyodide/pyodide.js";
const PYODIDE_INDEX_URL = "/pyodide/";

const TABLES = [
  { name: "regions", desc: "4 régions" },
  { name: "produits", desc: "6 produits" },
  { name: "clients", desc: "40 clients" },
  { name: "ventes", desc: "120 ventes" },
  { name: "objectifs", desc: "12 mois" },
];

function getPresetsForModule(moduleOrder: number): Array<{ label: string; sql: string }> {
  if (moduleOrder === 0) {
    return [
      {
        label: "1. Voir les 4 régions",
        sql: "SELECT code_region, region, responsable\nFROM regions;",
      },
      {
        label: "2. Marges & taux de marge",
        sql: "SELECT\n  code_produit,\n  produit,\n  prix_unitaire,\n  cout_unitaire,\n  (prix_unitaire - cout_unitaire) AS marge_unitaire,\n  ROUND(((prix_unitaire - cout_unitaire) * 100.0) / prix_unitaire, 1) AS taux_marge_pct\nFROM produits;",
      },
      {
        label: "3. 10 premiers clients",
        sql: "SELECT code_client, client, segment, code_region\nFROM clients\nLIMIT 10;",
      },
      {
        label: "4. Compter les ventes",
        sql: "SELECT COUNT(*) AS nb_total_ventes\nFROM ventes;",
      },
    ];
  }
  if (moduleOrder === 1) {
    return [
      {
        label: "1. PME & Grands comptes (R01/R02)",
        sql: "SELECT code_client, client, segment, code_region\nFROM clients\nWHERE segment IN ('PME', 'Grand compte')\n  AND code_region IN ('R01', 'R02')\nORDER BY segment ASC, client ASC;",
      },
      {
        label: "2. Ventes Janvier (qté ≥ 4)",
        sql: "SELECT id_vente, date_vente, code_produit, quantite, canal\nFROM ventes\nWHERE date_vente BETWEEN '2026-01-01' AND '2026-01-31'\n  AND quantite >= 4\nORDER BY date_vente ASC;",
      },
      {
        label: "3. Canaux distincts",
        sql: "SELECT DISTINCT canal\nFROM ventes\nORDER BY canal ASC;",
      },
      {
        label: "4. Contrôle NULL & LIKE",
        sql: "SELECT code_client, client, email\nFROM clients\nWHERE client LIKE '%01%'\n  AND email IS NOT NULL\nORDER BY code_client;",
      },
    ];
  }
  if (moduleOrder === 2) {
    return [
      {
        label: "1. Statut de marge (CASE)",
        sql: "SELECT\n  v.id_vente,\n  v.date_vente,\n  p.produit,\n  v.quantite,\n  (v.quantite * p.prix_unitaire) AS chiffre_affaires,\n  (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge,\n  ROUND(((v.quantite * (p.prix_unitaire - p.cout_unitaire)) * 100.0) / NULLIF(v.quantite * p.prix_unitaire, 0), 1) AS taux_marge_pct,\n  CASE\n    WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 300000 THEN 'Fort'\n    WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 150000 THEN 'Moyen'\n    ELSE 'Faible'\n  END AS statut_marge\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nORDER BY marge DESC, v.id_vente\nLIMIT 10;",
      },
      {
        label: "2. Répartition Fort / Moyen / Faible",
        sql: "SELECT\n  CASE\n    WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 300000 THEN 'Fort'\n    WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 150000 THEN 'Moyen'\n    ELSE 'Faible'\n  END AS statut_marge,\n  COUNT(*) AS nb_ventes\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nGROUP BY statut_marge\nORDER BY nb_ventes DESC;",
      },
      {
        label: "3. Nettoyage CRM (COALESCE & SPLIT_PART)",
        sql: "SELECT\n  code_client,\n  CONCAT(client, ' - ', segment) AS libelle_client,\n  COALESCE(LOWER(TRIM(email)), 'Email non renseigné') AS email_propre,\n  SPLIT_PART(LOWER(TRIM(email)), '@', 2) AS domaine_email\nFROM clients\nORDER BY code_client\nLIMIT 10;",
      },
      {
        label: "4. Dates (DATE_TRUNC & EXTRACT)",
        sql: "SELECT\n  id_vente,\n  date_vente,\n  DATE_TRUNC('month', date_vente) AS mois_vente,\n  EXTRACT(YEAR FROM date_vente) AS annee,\n  EXTRACT(MONTH FROM date_vente) AS mois_num\nFROM ventes\nORDER BY date_vente\nLIMIT 10;",
      },
    ];
  }
  if (moduleOrder === 3) {
    return [
      {
        label: "1. Synthèse KPI globaux",
        sql: "SELECT\n  COUNT(*) AS nb_ventes,\n  COUNT(DISTINCT v.code_client) AS clients_actifs,\n  SUM(v.quantite) AS qte_totale,\n  SUM(v.quantite * p.prix_unitaire) AS ca_total,\n  SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge_totale,\n  ROUND((SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) * 100.0) / NULLIF(SUM(v.quantite * p.prix_unitaire), 0), 1) AS taux_marge_global_pct\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit;",
      },
      {
        label: "2. KPI par région",
        sql: "SELECT\n  r.region,\n  r.responsable,\n  COUNT(*) AS nb_ventes,\n  COUNT(DISTINCT v.code_client) AS clients_actifs,\n  SUM(v.quantite) AS qte_totale,\n  SUM(v.quantite * p.prix_unitaire) AS ca_total,\n  SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge_totale\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c ON c.code_client = v.code_client\nINNER JOIN regions r ON r.code_region = c.code_region\nGROUP BY r.region, r.responsable\nORDER BY ca_total DESC, r.region ASC;",
      },
      {
        label: "3. Segments > 35M (HAVING)",
        sql: "SELECT\n  c.segment,\n  COUNT(*) AS nb_ventes,\n  COUNT(DISTINCT v.code_client) AS clients_actifs,\n  SUM(v.quantite * p.prix_unitaire) AS ca_total\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c ON c.code_client = v.code_client\nGROUP BY c.segment\nHAVING SUM(v.quantite * p.prix_unitaire) > 35000000\nORDER BY ca_total DESC;",
      },
      {
        label: "4. Pivot CA par canal (CASE / FILTER)",
        sql: "SELECT\n  r.region,\n  SUM(CASE WHEN v.canal = 'Boutique'   THEN v.quantite * p.prix_unitaire ELSE 0 END) AS ca_boutique,\n  SUM(CASE WHEN v.canal = 'En ligne'   THEN v.quantite * p.prix_unitaire ELSE 0 END) AS ca_en_ligne,\n  SUM(CASE WHEN v.canal = 'Partenaire' THEN v.quantite * p.prix_unitaire ELSE 0 END) AS ca_partenaire,\n  SUM(v.quantite * p.prix_unitaire) AS ca_total\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c ON c.code_client = v.code_client\nINNER JOIN regions r ON r.code_region = c.code_region\nGROUP BY r.region\nORDER BY r.region;",
      },
    ];
  }
  if (moduleOrder === 4) {
    return [
      {
        label: "1. Ventes enrichies (4 tables)",
        sql: "SELECT\n  v.id_vente,\n  v.date_vente,\n  p.produit,\n  c.client,\n  c.segment,\n  r.region,\n  v.quantite,\n  (v.quantite * p.prix_unitaire) AS chiffre_affaires,\n  (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c  ON c.code_client  = v.code_client\nINNER JOIN regions r  ON r.code_region  = c.code_region\nORDER BY v.date_vente, v.id_vente\nLIMIT 10;",
      },
      {
        label: "2. Contrôle cardinalité (avant/après)",
        sql: "SELECT\n  (SELECT COUNT(*) FROM ventes) AS nb_ventes_source,\n  (SELECT SUM(quantite) FROM ventes) AS qte_source,\n  (SELECT COUNT(*)\n   FROM ventes v\n   INNER JOIN produits p ON p.code_produit = v.code_produit\n   INNER JOIN clients c  ON c.code_client  = v.code_client\n   INNER JOIN regions r  ON r.code_region  = c.code_region) AS nb_ventes_enrichies,\n  (SELECT SUM(v.quantite)\n   FROM ventes v\n   INNER JOIN produits p ON p.code_produit = v.code_produit\n   INNER JOIN clients c  ON c.code_client  = v.code_client\n   INNER JOIN regions r  ON r.code_region  = c.code_region) AS qte_enrichie;",
      },
      {
        label: "3. Catalogue complet (LEFT JOIN)",
        sql: "SELECT\n  p.code_produit,\n  p.produit,\n  p.categorie,\n  COUNT(v.id_vente) AS nb_ventes,\n  COALESCE(SUM(v.quantite * p.prix_unitaire), 0) AS ca_total\nFROM produits p\nLEFT JOIN ventes v ON v.code_produit = p.code_produit\nGROUP BY p.code_produit, p.produit, p.categorie\nORDER BY ca_total DESC, p.code_produit;",
      },
      {
        label: "4. Anti-jointure : produits jamais vendus",
        sql: "SELECT p.code_produit, p.produit, p.categorie, p.prix_unitaire\nFROM produits p\nLEFT JOIN ventes v ON v.code_produit = p.code_produit\nWHERE v.id_vente IS NULL\nORDER BY p.code_produit;",
      },
    ];
  }
  if (moduleOrder === 5) {
    return [
      {
        label: "1. Ventes > panier moyen (scalaire)",
        sql: "SELECT\n  v.id_vente,\n  v.date_vente,\n  p.produit,\n  v.quantite,\n  (v.quantite * p.prix_unitaire) AS ca_vente\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nWHERE (v.quantite * p.prix_unitaire) > (\n  SELECT AVG(v2.quantite * p2.prix_unitaire)\n  FROM ventes v2\n  INNER JOIN produits p2 ON p2.code_produit = v2.code_produit\n)\nORDER BY ca_vente DESC, v.id_vente\nLIMIT 10;",
      },
      {
        label: "2. Clients > CA moyen (table dérivée)",
        sql: "SELECT\n  t.code_client,\n  c.client,\n  c.segment,\n  t.ca_client\nFROM (\n  SELECT v.code_client, SUM(v.quantite * p.prix_unitaire) AS ca_client\n  FROM ventes v\n  INNER JOIN produits p ON p.code_produit = v.code_produit\n  GROUP BY v.code_client\n) AS t\nINNER JOIN clients c ON c.code_client = t.code_client\nWHERE t.ca_client > (\n  SELECT AVG(s.ca_client)\n  FROM (\n    SELECT v2.code_client, SUM(v2.quantite * p2.prix_unitaire) AS ca_client\n    FROM ventes v2\n    INNER JOIN produits p2 ON p2.code_produit = v2.code_produit\n    GROUP BY v2.code_client\n  ) AS s\n)\nORDER BY t.ca_client DESC, t.code_client;",
      },
      {
        label: "3. Clients VIP qté = 5 (EXISTS)",
        sql: "SELECT c.code_client, c.client, c.segment, c.code_region\nFROM clients c\nWHERE EXISTS (\n  SELECT 1\n  FROM ventes v\n  WHERE v.code_client = c.code_client\n    AND v.quantite = 5\n)\nORDER BY c.code_client;",
      },
      {
        label: "4. Produits jamais vendus (NOT EXISTS)",
        sql: "SELECT p.code_produit, p.produit, p.categorie, p.prix_unitaire\nFROM produits p\nWHERE NOT EXISTS (\n  SELECT 1\n  FROM ventes v\n  WHERE v.code_produit = p.code_produit\n)\nORDER BY p.code_produit;",
      },
    ];
  }
  if (moduleOrder === 6) {
    return [
      {
        label: "1. Pipeline CTE CA vs Objectifs",
        sql: "WITH ca_mensuel AS (\n  SELECT\n    DATE_TRUNC('month', v.date_vente) AS mois,\n    COUNT(*) AS nb_ventes,\n    SUM(v.quantite * p.prix_unitaire) AS ca_realise\n  FROM ventes v\n  INNER JOIN produits p ON p.code_produit = v.code_produit\n  GROUP BY DATE_TRUNC('month', v.date_vente)\n),\nobjectifs_mensuels AS (\n  SELECT mois, objectif_ca FROM objectifs\n)\nSELECT\n  c.mois,\n  c.nb_ventes,\n  c.ca_realise,\n  o.objectif_ca,\n  (c.ca_realise - o.objectif_ca) AS ecart_ca,\n  ROUND((c.ca_realise * 100.0) / NULLIF(o.objectif_ca, 0), 1) AS taux_atteinte_pct\nFROM ca_mensuel c\nINNER JOIN objectifs_mensuels o ON o.mois = c.mois\nORDER BY c.mois;",
      },
      {
        label: "2. Suivi annuel 12 mois (LEFT JOIN)",
        sql: "WITH ca_mensuel AS (\n  SELECT\n    DATE_TRUNC('month', v.date_vente) AS mois,\n    COUNT(*) AS nb_ventes,\n    SUM(v.quantite * p.prix_unitaire) AS ca_realise\n  FROM ventes v\n  INNER JOIN produits p ON p.code_produit = v.code_produit\n  GROUP BY DATE_TRUNC('month', v.date_vente)\n)\nSELECT\n  o.mois,\n  COALESCE(c.nb_ventes, 0) AS nb_ventes,\n  COALESCE(c.ca_realise, 0) AS ca_realise,\n  o.objectif_ca,\n  CASE\n    WHEN COALESCE(c.ca_realise, 0) = 0 THEN 'À venir / Aucune vente'\n    WHEN c.ca_realise >= o.objectif_ca THEN 'Objectif atteint'\n    ELSE 'Sous objectif'\n  END AS statut_mois\nFROM objectifs o\nLEFT JOIN ca_mensuel c ON c.mois = o.mois\nORDER BY o.mois;",
      },
      {
        label: "3. Clients > CA moyen (2 CTE propres)",
        sql: "WITH ca_par_client AS (\n  SELECT v.code_client, SUM(v.quantite * p.prix_unitaire) AS ca_client\n  FROM ventes v\n  INNER JOIN produits p ON p.code_produit = v.code_produit\n  GROUP BY v.code_client\n),\nmoyenne_globale AS (\n  SELECT ROUND(AVG(ca_client), 0) AS ca_moyen FROM ca_par_client\n)\nSELECT\n  cp.code_client,\n  c.client,\n  c.segment,\n  cp.ca_client,\n  m.ca_moyen,\n  (cp.ca_client - m.ca_moyen) AS ecart_vs_moyenne\nFROM ca_par_client cp\nINNER JOIN clients c ON c.code_client = cp.code_client\nCROSS JOIN moyenne_globale m\nWHERE cp.ca_client > m.ca_moyen\nORDER BY cp.ca_client DESC, cp.code_client;",
      },
      {
        label: "4. Calendrier 6 mois (WITH RECURSIVE)",
        sql: "WITH RECURSIVE calendrier(mois_num, mois_date) AS (\n  SELECT 1, date('2026-01-01')\n  UNION ALL\n  SELECT mois_num + 1, date(mois_date, '+1 month')\n  FROM calendrier\n  WHERE mois_num < 6\n)\nSELECT cal.mois_num, cal.mois_date, COALESCE(o.objectif_ca, 0) AS objectif_ca\nFROM calendrier cal\nLEFT JOIN objectifs o ON o.mois = cal.mois_date\nORDER BY cal.mois_num;",
      },
    ];
  }
  if (moduleOrder === 7) {
    return [
      {
        label: "1. Classement produits (DENSE_RANK)",
        sql: "WITH ca_produits AS (\n  SELECT p.categorie, p.code_produit, p.produit, COALESCE(SUM(v.quantite * p.prix_unitaire), 0) AS ca_total\n  FROM produits p\n  LEFT JOIN ventes v ON v.code_produit = p.code_produit\n  GROUP BY p.categorie, p.code_produit, p.produit\n)\nSELECT\n  categorie,\n  produit,\n  ca_total,\n  ROW_NUMBER() OVER (PARTITION BY categorie ORDER BY ca_total DESC, code_produit) AS num_ligne,\n  RANK()       OVER (PARTITION BY categorie ORDER BY ca_total DESC) AS rang,\n  DENSE_RANK() OVER (PARTITION BY categorie ORDER BY ca_total DESC) AS rang_dense\nFROM ca_produits\nORDER BY categorie, rang_dense, code_produit;",
      },
      {
        label: "2. Top 2 clients par segment + part %",
        sql: "WITH ca_clients AS (\n  SELECT c.segment, c.code_client, c.client, SUM(v.quantite * p.prix_unitaire) AS ca_client\n  FROM ventes v\n  INNER JOIN produits p ON p.code_produit = v.code_produit\n  INNER JOIN clients c  ON c.code_client  = v.code_client\n  GROUP BY c.segment, c.code_client, c.client\n),\nclassement AS (\n  SELECT\n    segment, code_client, client, ca_client,\n    RANK() OVER (PARTITION BY segment ORDER BY ca_client DESC) AS rang,\n    DENSE_RANK() OVER (PARTITION BY segment ORDER BY ca_client DESC) AS rang_dense,\n    ROUND((ca_client * 100.0) / SUM(ca_client) OVER (PARTITION BY segment), 1) AS part_segment_pct\n  FROM ca_clients\n)\nSELECT * FROM classement\nWHERE rang_dense <= 2\nORDER BY segment, rang_dense, code_client;",
      },
      {
        label: "3. Cumul mensuel + évolution LAG (%)",
        sql: "WITH ca_mensuel AS (\n  SELECT DATE_TRUNC('month', v.date_vente) AS mois, SUM(v.quantite * p.prix_unitaire) AS ca_mois\n  FROM ventes v\n  INNER JOIN produits p ON p.code_produit = v.code_produit\n  GROUP BY DATE_TRUNC('month', v.date_vente)\n)\nSELECT\n  mois,\n  ca_mois,\n  SUM(ca_mois) OVER (ORDER BY mois) AS ca_cumule,\n  LAG(ca_mois) OVER (ORDER BY mois) AS ca_mois_precedent,\n  (ca_mois - LAG(ca_mois) OVER (ORDER BY mois)) AS variation_ca,\n  ROUND(((ca_mois - LAG(ca_mois) OVER (ORDER BY mois)) * 100.0) / NULLIF(LAG(ca_mois) OVER (ORDER BY mois), 0), 1) AS variation_pct\nFROM ca_mensuel\nORDER BY mois;",
      },
      {
        label: "4. Moyenne mobile 3 mois (ROWS BETWEEN)",
        sql: "WITH ca_mensuel AS (\n  SELECT DATE_TRUNC('month', v.date_vente) AS mois, SUM(v.quantite * p.prix_unitaire) AS ca_mois\n  FROM ventes v\n  INNER JOIN produits p ON p.code_produit = v.code_produit\n  GROUP BY DATE_TRUNC('month', v.date_vente)\n)\nSELECT\n  mois,\n  ca_mois,\n  ROUND(AVG(ca_mois) OVER (ORDER BY mois ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 0) AS moyenne_mobile_3m\nFROM ca_mensuel\nORDER BY mois;",
      },
    ];
  }
  if (moduleOrder === 8) {
    return [
      {
        label: "1. Créer la vue v_ventes_enrichies",
        sql: "CREATE OR REPLACE VIEW v_ventes_enrichies AS\nSELECT\n  v.id_vente, v.date_vente, DATE_TRUNC('month', v.date_vente) AS mois_vente,\n  v.canal, v.quantite, p.code_produit, p.produit, p.categorie,\n  (v.quantite * p.prix_unitaire) AS chiffre_affaires,\n  (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge,\n  c.code_client, c.client, c.segment, r.code_region, r.region, r.responsable\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c  ON c.code_client  = v.code_client\nINNER JOIN regions r  ON r.code_region  = c.code_region;\n\nSELECT id_vente, mois_vente, produit, client, region, chiffre_affaires, marge\nFROM v_ventes_enrichies\nORDER BY date_vente, id_vente\nLIMIT 10;",
      },
      {
        label: "2. KPI express depuis la vue",
        sql: "CREATE OR REPLACE VIEW v_ventes_enrichies AS\nSELECT\n  v.id_vente, v.date_vente, p.categorie, r.region,\n  (v.quantite * p.prix_unitaire) AS chiffre_affaires,\n  (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c  ON c.code_client  = v.code_client\nINNER JOIN regions r  ON r.code_region  = c.code_region;\n\nSELECT region, categorie, COUNT(*) AS nb_ventes, SUM(chiffre_affaires) AS ca_total, SUM(marge) AS marge_totale\nFROM v_ventes_enrichies\nGROUP BY region, categorie\nORDER BY region, ca_total DESC;",
      },
      {
        label: "3. Synthèse matérialisée (16 lignes)",
        sql: "CREATE MATERIALIZED VIEW mv_synthese_mensuelle_region AS\nSELECT\n  DATE_TRUNC('month', v.date_vente) AS mois,\n  r.code_region, r.region, r.responsable,\n  COUNT(*) AS nb_ventes,\n  COUNT(DISTINCT v.code_client) AS clients_actifs,\n  SUM(v.quantite) AS qte_totale,\n  SUM(v.quantite * p.prix_unitaire) AS ca_total,\n  SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge_totale\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c  ON c.code_client  = v.code_client\nINNER JOIN regions r  ON r.code_region  = c.code_region\nGROUP BY DATE_TRUNC('month', v.date_vente), r.code_region, r.region, r.responsable;\n\nSELECT * FROM mv_synthese_mensuelle_region ORDER BY mois, region;",
      },
      {
        label: "4. Contrôle total synthèse (109,2 M)",
        sql: "CREATE MATERIALIZED VIEW mv_synthese_mensuelle_region AS\nSELECT\n  DATE_TRUNC('month', v.date_vente) AS mois,\n  r.code_region, r.region,\n  SUM(v.quantite * p.prix_unitaire) AS ca_total,\n  SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge_totale\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c  ON c.code_client  = v.code_client\nINNER JOIN regions r  ON r.code_region  = c.code_region\nGROUP BY DATE_TRUNC('month', v.date_vente), r.code_region, r.region;\n\nSELECT COUNT(*) AS nb_lignes, SUM(ca_total) AS ca_total_verifie, SUM(marge_totale) AS marge_totale_verifiee\nFROM mv_synthese_mensuelle_region;",
      },
    ];
  }
  if (moduleOrder === 9) {
    return [
      {
        label: "1. Transaction INSERT + UPDATE + ROLLBACK",
        sql: "BEGIN;\nINSERT INTO produits (code_produit, produit, categorie, prix_unitaire, cout_unitaire)\nVALUES ('P999', 'Webcam HD Test', 'Accessoires', 45000, 28000);\n\nUPDATE produits\nSET prix_unitaire = 49000\nWHERE code_produit = 'P999'\nRETURNING code_produit, produit, prix_unitaire, cout_unitaire;\n\nROLLBACK;",
      },
      {
        label: "2. Vérifier intégrité après ROLLBACK",
        sql: "SELECT COUNT(*) AS nb_produits_actuels, MIN(prix_unitaire) AS prix_min, MAX(prix_unitaire) AS prix_max\nFROM produits;",
      },
      {
        label: "3. Test DELETE RETURNING + ROLLBACK",
        sql: "BEGIN;\nINSERT INTO produits (code_produit, produit, categorie, prix_unitaire, cout_unitaire)\nVALUES ('P999', 'Webcam HD Test', 'Accessoires', 45000, 28000);\n\nDELETE FROM produits\nWHERE code_produit = 'P999'\nRETURNING code_produit, produit, prix_unitaire;\n\nROLLBACK;",
      },
      {
        label: "4. Tester le blocage CHECK (prix négatif)",
        sql: "-- Cette insertion doit être BLOQUÉE par CHECK (prix_unitaire >= 0) !\nINSERT INTO produits (code_produit, produit, categorie, prix_unitaire, cout_unitaire)\nVALUES ('P998', 'Produit Invalide', 'Test', -5000, 1000);",
      },
    ];
  }
  if (moduleOrder === 10) {
    return [
      {
        label: "1. Plan EXPLAIN AVANT index (SCAN)",
        sql: "DROP INDEX IF EXISTS idx_ventes_client_date;\n\nEXPLAIN\nSELECT id_vente, date_vente, code_produit, quantite\nFROM ventes\nWHERE code_client = 'C010'\n  AND date_vente >= '2026-02-01';",
      },
      {
        label: "2. Créer index composite + EXPLAIN APRÈS",
        sql: "CREATE INDEX IF NOT EXISTS idx_ventes_client_date\n  ON ventes (code_client, date_vente);\n\nEXPLAIN\nSELECT id_vente, date_vente, code_produit, quantite\nFROM ventes\nWHERE code_client = 'C010'\n  AND date_vente >= '2026-02-01';",
      },
      {
        label: "3. Filtre date indexé (plage directe)",
        sql: "CREATE INDEX IF NOT EXISTS idx_ventes_date ON ventes (date_vente);\n\nEXPLAIN\nSELECT id_vente, date_vente, quantite\nFROM ventes\nWHERE date_vente >= '2026-01-01'\n  AND date_vente < '2026-02-01';",
      },
      {
        label: "4. Filtre qui casse l'index (EXTRACT)",
        sql: "CREATE INDEX IF NOT EXISTS idx_ventes_date ON ventes (date_vente);\n\nEXPLAIN\nSELECT id_vente, date_vente, quantite\nFROM ventes\nWHERE EXTRACT(MONTH FROM date_vente) = 1;",
      },
    ];
  }
  if (moduleOrder === 11) {
    return [
      {
        label: "1. Créer la vue v_ventes_power_bi",
        sql: "CREATE OR REPLACE VIEW v_ventes_power_bi AS\nSELECT\n  v.id_vente, v.date_vente,\n  DATE_TRUNC('month', v.date_vente) AS mois_vente,\n  EXTRACT(YEAR FROM v.date_vente) AS annee,\n  EXTRACT(MONTH FROM v.date_vente) AS mois_num,\n  v.canal, v.quantite,\n  p.code_produit, p.produit, p.categorie, p.prix_unitaire, p.cout_unitaire,\n  (v.quantite * p.prix_unitaire) AS chiffre_affaires,\n  (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge,\n  CASE\n    WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 300000 THEN 'Fort'\n    WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 150000 THEN 'Moyen'\n    ELSE 'Faible'\n  END AS statut_marge,\n  c.code_client, c.client, c.segment,\n  r.code_region, r.region, r.responsable\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c  ON c.code_client  = v.code_client\nINNER JOIN regions r  ON r.code_region  = c.code_region;\n\nSELECT id_vente, mois_vente, produit, region, chiffre_affaires, marge, statut_marge\nFROM v_ventes_power_bi\nORDER BY date_vente, id_vente\nLIMIT 10;",
      },
      {
        label: "2. Réconciliation SQL ↔ Power BI",
        sql: "CREATE OR REPLACE VIEW v_ventes_power_bi AS\nSELECT\n  v.id_vente, v.code_client, v.quantite,\n  (v.quantite * p.prix_unitaire) AS chiffre_affaires,\n  (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c  ON c.code_client  = v.code_client\nINNER JOIN regions r  ON r.code_region  = c.code_region;\n\nSELECT\n  COUNT(*) AS nb_ventes_ref,\n  COUNT(DISTINCT code_client) AS clients_actifs_ref,\n  SUM(quantite) AS qte_totale_ref,\n  SUM(chiffre_affaires) AS ca_total_ref,\n  SUM(marge) AS marge_totale_ref,\n  ROUND((SUM(marge) * 100.0) / NULLIF(SUM(chiffre_affaires), 0), 1) AS taux_marge_pct_ref\nFROM v_ventes_power_bi;",
      },
      {
        label: "3. Synthèse Direction : Part % par canal",
        sql: "WITH par_canal AS (\n  SELECT\n    v.canal,\n    COUNT(*) AS nb_ventes,\n    SUM(v.quantite * p.prix_unitaire) AS ca_canal,\n    SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge_canal\n  FROM ventes v\n  INNER JOIN produits p ON p.code_produit = v.code_produit\n  GROUP BY v.canal\n)\nSELECT\n  canal,\n  nb_ventes,\n  ca_canal,\n  marge_canal,\n  ROUND((ca_canal * 100.0) / NULLIF(SUM(ca_canal) OVER (), 0), 1) AS part_ca_pct\nFROM par_canal\nORDER BY ca_canal DESC;",
      },
      {
        label: "4. Constat Recommandation 1 (produits dormants)",
        sql: "SELECT\n  p.code_produit,\n  p.produit,\n  p.categorie,\n  p.prix_unitaire,\n  ROUND(((p.prix_unitaire - p.cout_unitaire) * 100.0) / NULLIF(p.prix_unitaire, 0), 1) AS taux_marge_pct,\n  COUNT(v.id_vente) AS nb_ventes\nFROM produits p\nLEFT JOIN ventes v ON v.code_produit = p.code_produit\nGROUP BY p.code_produit, p.produit, p.categorie, p.prix_unitaire, p.cout_unitaire\nORDER BY nb_ventes ASC, taux_marge_pct DESC;",
      },
    ];
  }
  return [
    {
      label: "Explorer produits",
      sql: "SELECT code_produit, produit, categorie, prix_unitaire, cout_unitaire\nFROM produits;",
    },
    {
      label: "Ventes × Produits (JOIN)",
      sql: "SELECT\n  p.produit,\n  COUNT(*) AS nb_ventes,\n  SUM(v.quantite) AS qte_totale,\n  SUM(v.quantite * p.prix_unitaire) AS ca_total\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nGROUP BY p.produit\nORDER BY ca_total DESC;",
    },
    {
      label: "Clients par segment",
      sql: "SELECT segment, COUNT(*) AS nb_clients\nFROM clients\nGROUP BY segment\nORDER BY nb_clients DESC;",
    },
  ];
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`) as HTMLScriptElement | null;
    if (existing) {
      if (window.loadPyodide) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Impossible de charger le moteur SQL.")), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.koryxaPyodide = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Impossible de charger le moteur SQL local."));
    document.head.appendChild(script);
  });
}

async function getInitializedSqlRuntime(): Promise<SqlPyodideRuntime> {
  const win = window as unknown as SqlWindow;
  if (win.__koryxaSqlDbReady) return win.__koryxaSqlDbReady;

  const initPromise: Promise<SqlPyodideRuntime> = (async () => {
    if (!win.__koryxaPyodidePromise) {
      win.__koryxaPyodidePromise = (async () => {
        if (!win.loadPyodide) {
          await loadScript(PYODIDE_LOADER_URL);
        }
        if (!win.loadPyodide) {
          throw new Error("Le moteur SQL du navigateur n'est pas disponible.");
        }
        return win.loadPyodide({ indexURL: PYODIDE_INDEX_URL });
      })();
    }

    const [pyodide, regionsCsv, produitsCsv, clientsCsv, ventesCsv, objectifsCsv] = await Promise.all([
      win.__koryxaPyodidePromise,
      fetch("/resources/sql-data-analyst/regions.csv").then((r) => r.text()),
      fetch("/resources/sql-data-analyst/produits.csv").then((r) => r.text()),
      fetch("/resources/sql-data-analyst/clients.csv").then((r) => r.text()),
      fetch("/resources/sql-data-analyst/ventes.csv").then((r) => r.text()),
      fetch("/resources/sql-data-analyst/objectifs.csv").then((r) => r.text()),
    ]);

    if (pyodide.loadPackage) {
      try {
        await pyodide.loadPackage("sqlite3");
      } catch {
        await pyodide.loadPackage("https://cdn.jsdelivr.net/pyodide/v0.26.4/full/sqlite3-1.0.0.zip");
      }
    }

    const setupPy = `
import sqlite3, csv, io, json, re

_koryxa_conn = sqlite3.connect(":memory:", isolation_level=None)
_koryxa_conn.row_factory = sqlite3.Row
_cur = _koryxa_conn.cursor()

_cur.executescript("""
PRAGMA foreign_keys = ON;
CREATE TABLE regions (
  code_region TEXT PRIMARY KEY,
  region TEXT NOT NULL,
  responsable TEXT NOT NULL
);
CREATE TABLE produits (
  code_produit TEXT PRIMARY KEY,
  produit TEXT NOT NULL,
  categorie TEXT NOT NULL,
  prix_unitaire REAL NOT NULL CHECK (prix_unitaire >= 0),
  cout_unitaire REAL NOT NULL CHECK (cout_unitaire >= 0)
);
CREATE TABLE clients (
  code_client TEXT PRIMARY KEY,
  client TEXT NOT NULL,
  segment TEXT NOT NULL,
  code_region TEXT REFERENCES regions(code_region),
  email TEXT
);
CREATE TABLE ventes (
  id_vente TEXT PRIMARY KEY,
  date_vente TEXT NOT NULL,
  code_produit TEXT NOT NULL REFERENCES produits(code_produit),
  code_client TEXT NOT NULL REFERENCES clients(code_client),
  quantite INTEGER NOT NULL CHECK (quantite > 0),
  canal TEXT NOT NULL
);
CREATE TABLE objectifs (
  mois TEXT PRIMARY KEY,
  objectif_ca REAL NOT NULL CHECK (objectif_ca >= 0)
);
""")

def _load_csv(raw_text, table_name, numeric_cols=set(), int_cols=set()):
    reader = csv.DictReader(io.StringIO(raw_text.strip()), delimiter=';')
    cols = reader.fieldnames or []
    placeholders = ",".join(["?"] * len(cols))
    col_sql = ",".join(cols)
    rows = []
    for r in reader:
        vals = []
        for c in cols:
            v = (r.get(c) or "").strip()
            if v == "":
                vals.append(None)
            elif c in int_cols:
                vals.append(int(float(v.replace(",", "."))))
            elif c in numeric_cols:
                vals.append(float(v.replace(",", ".")))
            else:
                vals.append(v)
        rows.append(vals)
    _cur.executemany(f"INSERT INTO {table_name} ({col_sql}) VALUES ({placeholders})", rows)

_load_csv(${JSON.stringify(regionsCsv)}, "regions")
_load_csv(${JSON.stringify(produitsCsv)}, "produits", numeric_cols={"prix_unitaire", "cout_unitaire"})
_load_csv(${JSON.stringify(clientsCsv)}, "clients")
_load_csv(${JSON.stringify(ventesCsv)}, "ventes", int_cols={"quantite"})
_load_csv(${JSON.stringify(objectifsCsv)}, "objectifs", numeric_cols={"objectif_ca"})
_koryxa_conn.commit()

# Fonctions de compatibilité PostgreSQL pour le Laboratoire SQL navigateur
def _pg_date_trunc(part, val):
    if val is None:
        return None
    s = str(val).strip()
    p = (part or "").strip().lower()
    if p == "month" and len(s) >= 7:
        return s[:7] + "-01"
    if p == "year" and len(s) >= 4:
        return s[:4] + "-01-01"
    if p == "day" and len(s) >= 10:
        return s[:10]
    return s

def _pg_split_part(val, delim, pos):
    if val is None or delim is None or pos is None:
        return None
    parts = str(val).split(str(delim))
    idx = int(pos) - 1
    if 0 <= idx < len(parts):
        return parts[idx]
    return ""

def _pg_concat(*args):
    return "".join("" if a is None else str(a) for a in args)

def _pg_left(val, n):
    if val is None or n is None:
        return None
    return str(val)[: max(0, int(n))]

def _pg_right(val, n):
    if val is None or n is None:
        return None
    k = max(0, int(n))
    return "" if k == 0 else str(val)[-k:]

def _pg_initcap(val):
    return None if val is None else str(val).title()

def _pg_to_char(val, fmt):
    if val is None:
        return None
    s = str(val).strip()
    f = (fmt or "").strip().upper()
    if f == "YYYY-MM" and len(s) >= 7:
        return s[:7]
    if f == "DD/MM/YYYY" and len(s) >= 10:
        return f"{s[8:10]}/{s[5:7]}/{s[0:4]}"
    return s

_koryxa_conn.create_function("DATE_TRUNC", 2, _pg_date_trunc)
_koryxa_conn.create_function("SPLIT_PART", 3, _pg_split_part)
_koryxa_conn.create_function("CONCAT", -1, _pg_concat)
_koryxa_conn.create_function("LEFT", 2, _pg_left)
_koryxa_conn.create_function("RIGHT", 2, _pg_right)
_koryxa_conn.create_function("INITCAP", 1, _pg_initcap)
_koryxa_conn.create_function("TO_CHAR", 2, _pg_to_char)

def _rewrite_extract(match):
    field = match.group(1).strip().upper()
    expr = match.group(2).strip()
    fmt_map = {"YEAR": "%Y", "MONTH": "%m", "DAY": "%d", "DOW": "%w"}
    if field == "QUARTER":
        return f"((CAST(strftime('%m', {expr}) AS INTEGER) - 1) / 3 + 1)"
    fmt = fmt_map.get(field)
    if not fmt:
        return match.group(0)
    return f"CAST(strftime('{fmt}', {expr}) AS INTEGER)"

def _split_sql_statements(sql_text):
    stmts = []
    buf = []
    in_single = False
    in_double = False
    i = 0
    n = len(sql_text)
    while i < n:
        ch = sql_text[i]
        if ch == "-" and not in_single and not in_double and i + 1 < n and sql_text[i + 1] == "-":
            while i < n and sql_text[i] != "\\n":
                i += 1
            continue
        if ch == "'" and not in_double:
            in_single = not in_single
        elif ch == '"' and not in_single:
            in_double = not in_double
        if ch == ";" and not in_single and not in_double:
            s = "".join(buf).strip()
            if s:
                stmts.append(s)
            buf = []
        else:
            buf.append(ch)
        i += 1
    rem = "".join(buf).strip()
    if rem:
        stmts.append(rem)
    return stmts

def _run_koryxa_sql(raw_sql):
    cleaned = raw_sql.strip()
    if not cleaned:
        return json.dumps({"error": "Écris une requête SQL avant d'exécuter."})
    # Compatibilité légère avec le préfixe de schéma et la syntaxe PostgreSQL
    cleaned = re.sub(r"\\bformation_sql\\.", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\\bSET\\s+search_path[^;]*;?", "", cleaned, flags=re.IGNORECASE).strip()
    cleaned = re.sub(r"::(numeric|integer|int|float|real|text|date)\\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\\bILIKE\\b", "LIKE", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\\bEXTRACT\\s*\\(\\s*(YEAR|MONTH|DAY|DOW|QUARTER)\\s+FROM\\s+([^)]+)\\)", _rewrite_extract, cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\\bNULLS\\s+(FIRST|LAST)\\b", "", cleaned, flags=re.IGNORECASE)
    # Compatibilité CREATE OR REPLACE VIEW & CREATE MATERIALIZED VIEW pour le Labo SQL
    cleaned = re.sub(
        r"\\bCREATE\\s+OR\\s+REPLACE\\s+VIEW\\s+([a-zA-Z_][a-zA-Z0-9_]*)\\s+AS\\b",
        r"DROP VIEW IF EXISTS \\1; CREATE VIEW \\1 AS",
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(r"\\bWITH\\s+(NO\\s+)?DATA\\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(
        r"\\bCREATE\\s+MATERIALIZED\\s+VIEW\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\\s+AS\\b",
        r"DROP TABLE IF EXISTS \\1; CREATE TABLE \\1 AS",
        cleaned,
        flags=re.IGNORECASE,
    )

    stmts = _split_sql_statements(cleaned)
    if not stmts:
        return json.dumps({"error": "Aucune instruction SQL exécutable détectée."})

    cur = _koryxa_conn.cursor()
    last_cols = []
    last_rows = []
    last_rowcount = 0
    try:
        for stmt in stmts:
            # Traduction EXPLAIN / EXPLAIN ANALYZE (PostgreSQL) -> EXPLAIN QUERY PLAN (Labo navigateur)
            exec_stmt = re.sub(
                r"^EXPLAIN\\s+(?:ANALYZE\\s+)?(?!QUERY\\s+PLAN\\b)",
                "EXPLAIN QUERY PLAN ",
                stmt.strip(),
                flags=re.IGNORECASE,
            )
            cur.execute(exec_stmt)
            if cur.description:
                last_cols = [d[0] for d in cur.description]
                last_rows = [list(r) for r in cur.fetchmany(200)]
            else:
                last_rowcount = cur.rowcount
        if last_cols:
            return json.dumps({"columns": last_cols, "rows": last_rows, "truncated": len(last_rows) == 200})
        return json.dumps({"columns": [], "rows": [], "message": f"Requête exécutée ({max(0, last_rowcount)} ligne(s) affectée(s))."})
    except Exception as exc:
        if _koryxa_conn.in_transaction:
            try:
                _koryxa_conn.execute("ROLLBACK")
            except Exception:
                pass
        return json.dumps({"error": str(exc)})
`;
    await pyodide.runPythonAsync(setupPy);
    return pyodide;
  })();

  win.__koryxaSqlDbReady = initPromise;
  initPromise.catch(() => {
    win.__koryxaSqlDbReady = undefined;
  });

  return initPromise;
}

export default function SqlInteractiveLab({ moduleOrder }: { moduleOrder: number }) {
  const presets = getPresetsForModule(moduleOrder);
  const [sql, setSql] = useState(presets[0].sql);

  useEffect(() => {
    setSql(getPresetsForModule(moduleOrder)[0].sql);
    setColumns([]);
    setRows([]);
    setError(null);
    setInfoMessage(null);
  }, [moduleOrder]);
  const [running, setRunning] = useState(false);
  const [engineReady, setEngineReady] = useState(false);
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<unknown[][]>([]);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const runningRef = useRef(false);

  const runQuery = useCallback(async (queryToRun: string) => {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(true);
    setError(null);
    setInfoMessage(null);
    const t0 = performance.now();

    try {
      const pyodide = await getInitializedSqlRuntime();
      setEngineReady(true);
      const rawResult = await pyodide.runPythonAsync(
        `_run_koryxa_sql(${JSON.stringify(queryToRun)})`
      );
      const parsed = JSON.parse(String(rawResult)) as {
        columns?: string[];
        rows?: unknown[][];
        truncated?: boolean;
        message?: string;
        error?: string;
      };
      setElapsedMs(Math.max(1, Math.round(performance.now() - t0)));

      if (parsed.error) {
        setError(parsed.error);
        setColumns([]);
        setRows([]);
      } else {
        setColumns(parsed.columns || []);
        setRows(parsed.rows || []);
        if (parsed.message) {
          setInfoMessage(parsed.message);
        } else if (parsed.truncated) {
          setInfoMessage("Affichage limité aux 200 premières lignes.");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'exécution SQL.");
    } finally {
      setRunning(false);
      runningRef.current = false;
    }
  }, []);

  return (
    <section className="rounded-3xl border border-emerald-200/80 bg-white p-5 sm:p-7 shadow-[0_4px_20px_rgba(11,37,69,0.06)] space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B2545] text-emerald-300">
            <Database size={20} />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#008b58]">
              Pratique directe dans le navigateur · 0 installation
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2545] tracking-tight">
              Laboratoire SQL interactif
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
              Les 5 vraies tables de la base <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-bold text-[#0B2545]">formation_sql</code> sont déjà chargées. Écris ta requête et exécute-la en direct.
            </p>
          </div>
        </div>
        {engineReady && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-[#008b58] shrink-0">
            <CheckCircle2 size={13} /> Base prête
          </span>
        )}
      </div>

      {/* Inspecter les 5 tables en 1 clic */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
          Tables :
        </span>
        {TABLES.map((t) => (
          <button
            key={t.name}
            type="button"
            onClick={() => {
              const q = `SELECT *\nFROM ${t.name}\nLIMIT 10;`;
              setSql(q);
              runQuery(q);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F8FAFC] px-3 py-1 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] hover:bg-emerald-50 hover:text-[#008b58] transition"
          >
            <Table2 size={12} className="text-[#00a86b]" />
            <span>{t.name}</span>
            <span className="text-[10px] font-medium text-slate-400">({t.desc})</span>
          </button>
        ))}
      </div>

      {/* Exemples guidés du module */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
          Exemples :
        </span>
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setSql(p.sql);
              runQuery(p.sql);
            }}
            className="rounded-lg bg-emerald-50/80 border border-emerald-200/80 px-3 py-1 text-xs font-bold text-[#008b58] hover:bg-[#00a86b] hover:text-white transition"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Éditeur SQL */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1528] shadow-sm">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[11px] font-semibold text-slate-400">
          <span>Éditeur SQL · Ctrl + Entrée pour exécuter</span>
          <button
            type="button"
            onClick={() => setSql(presets[0].sql)}
            className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition"
          >
            <RotateCcw size={12} /> Réinitialiser
          </button>
        </div>
        <textarea
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              runQuery(sql);
            }
          }}
          rows={6}
          spellCheck={false}
          className="w-full resize-y bg-[#0B1528] p-4 font-mono text-xs sm:text-sm leading-6 text-emerald-300 outline-none placeholder:text-slate-500"
          placeholder="SELECT * FROM produits LIMIT 5;"
        />
        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#0F1D36] px-4 py-2.5">
          <span className="text-[11px] text-slate-400">
            {running
              ? engineReady
                ? "Exécution en cours…"
                : "Initialisation de la base formation_sql (quelques secondes au 1er clic)…"
              : elapsedMs !== null
              ? `${rows.length} ligne${rows.length > 1 ? "s" : ""} · ${elapsedMs} ms`
              : "Clique sur Exécuter pour voir le tableau résultat"}
          </span>
          <button
            type="button"
            onClick={() => runQuery(sql)}
            disabled={running}
            className="inline-flex items-center gap-2 rounded-full bg-[#00a86b] px-5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#008b58] transition disabled:opacity-60"
          >
            {running ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} className="fill-white" />}
            {running ? "Exécution…" : "Exécuter SQL"}
          </button>
        </div>
      </div>

      {/* Erreur SQL claire */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs sm:text-sm text-rose-800">
          <AlertCircle size={17} className="mt-0.5 shrink-0 text-rose-600" />
          <div>
            <p className="font-bold">Erreur dans ta requête SQL</p>
            <p className="mt-0.5 font-mono text-xs">{error}</p>
          </div>
        </div>
      )}

      {infoMessage && (
        <p className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-[#008b58]">
          {infoMessage}
        </p>
      )}

      {/* Tableau résultat */}
      {columns.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead className="bg-[#F4F7FA] text-[#0B2545]">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col}
                    className="border-b border-slate-200 px-3.5 py-2.5 font-mono text-xs font-extrabold whitespace-nowrap"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-6 text-center text-slate-500">
                    La requête a réussi mais n&apos;a retourné aucune ligne.
                  </td>
                </tr>
              ) : (
                rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-emerald-50/40 transition">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3.5 py-2 text-slate-700 whitespace-nowrap font-medium"
                      >
                        {cell === null || cell === undefined ? (
                          <span className="italic text-slate-400">NULL</span>
                        ) : (
                          String(cell)
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
