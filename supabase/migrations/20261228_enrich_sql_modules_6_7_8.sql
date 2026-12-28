-- ============================================================================
-- KORYXA FORMATION — SQL DATA ANALYST (POSTGRESQL)
-- Enrichissement approfondi des MODULES 6, 7 et 8 (qualité formateur senior)
--   • Module 6 (order_index = 6) : Structurer les analyses avec les CTE (WITH, pipelines, WITH RECURSIVE)
--   • Module 7 (order_index = 7) : Analyser avec les fonctions de fenêtre (OVER, PARTITION BY, RANK, DENSE_RANK, SUM OVER, LAG)
--   • Module 8 (order_index = 8) : Créer des vues et des vues matérialisées (CREATE OR REPLACE VIEW, MATERIALIZED VIEW, REFRESH)
-- À exécuter dans le SQL Editor Supabase (idempotent, conserve is_published = TRUE)
-- ============================================================================

-- ============================================================================
-- PARTIE 1 — MODULE 6 : STRUCTURER LES ANALYSES AVEC LES CTE (order_index = 6)
-- ============================================================================

WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 6
),
lesson_updates(slug, title, summary, order_index, estimated_minutes, objectives, content_md, validation_prompt) AS (
    VALUES
    (
        'cte-with',
        'Structurer une requête avec WITH',
        'Remplacer les sous-requêtes imbriquées illisibles par des CTE (Common Table Expressions) claires, nommées par étape métier et réutilisables dans toute la requête.',
        0,
        50,
        '["Écrire une CTE propre avec WITH nom_etape AS (...) et comprendre sa portée", "Réécrire une requête complexe du Module 5 (clients > CA moyen) sans dupliquer la logique", "Comparer le CA mensuel aux objectifs grâce à deux CTE dédiées", "Donner des noms métier explicites et tester chaque CTE individuellement"]'::jsonb,
        $m6l0$# Structurer une requête avec WITH

## 1. Mise en situation : dire adieu aux sous-requêtes « poupées russes »

Souviens-toi de la requête du Module 5 pour trouver les clients au-dessus du CA moyen : nous avions dû écrire **deux fois exactement le même calcul** (`SUM(v.quantite * p.prix_unitaire) ... GROUP BY v.code_client`), imbriqué dans deux sous-requêtes `FROM (...)` l'une dans l'autre.

En entreprise, une vraie analyse financière ou commerciale comporte souvent **3, 4 ou 5 étapes successives** (nettoyer → enrichir → agréger au mois → joindre aux objectifs → calculer les écarts). Si tu imbriques tout dans des parenthèses, ta requête devient impossible à relire, à déboguer et à maintenir.

C'est exactement pour cela que les Data Analysts seniors utilisent presque systématiquement les **CTE (*Common Table Expressions*)** introduites par le mot-clé **`WITH`**.

---

## 2. Anatomie d'une CTE : lire SQL de haut en bas comme un scénario

Une CTE est une **table temporaire nommée** qui n'existe que pendant l'exécution de ta requête :

```sql
WITH nom_etape_1 AS (
    SELECT ...
),
nom_etape_2 AS (
    SELECT ...
    FROM nom_etape_1
)
SELECT ...
FROM nom_etape_2;
```

### Règles de syntaxe essentielles
- On écrit le mot-clé **`WITH` une seule fois tout en haut**.
- S'il y a plusieurs CTE, on les sépare par une **virgule `,`** (et **pas** de virgule après la dernière CTE, juste avant le `SELECT` final !).
- Une CTE ne crée rien de permanent dans la base : elle disparaît dès que le résultat est renvoyé.

---

## 3. Avant / Après : la magie des CTE sur nos clients au-dessus de la moyenne

Regarde à quel point la requête du Module 5 devient limpide dès qu'on la découpe en **2 étapes nommées** (`ca_par_client` puis `moyenne_globale`) :

```sql
WITH ca_par_client AS (
    -- Étape 1 : calculer le CA cumulé de chaque client UNE SEULE FOIS
    SELECT
        v.code_client,
        COUNT(*) AS nb_ventes,
        SUM(v.quantite * p.prix_unitaire) AS ca_client
    FROM ventes v
    INNER JOIN produits p ON p.code_produit = v.code_produit
    GROUP BY v.code_client
),
moyenne_globale AS (
    -- Étape 2 : réutiliser ca_par_client pour obtenir le CA moyen (= 2 730 000 FCFA)
    SELECT ROUND(AVG(ca_client), 0) AS ca_moyen
    FROM ca_par_client
)
-- Étape finale : isoler les 16 clients au-dessus de la moyenne et mesurer leur écart
SELECT
    cp.code_client,
    c.client,
    c.segment,
    cp.ca_client,
    m.ca_moyen,
    (cp.ca_client - m.ca_moyen) AS ecart_vs_moyenne
FROM ca_par_client cp
INNER JOIN clients c ON c.code_client = cp.code_client
CROSS JOIN moyenne_globale m
WHERE cp.ca_client > m.ca_moyen
ORDER BY cp.ca_client DESC, cp.code_client
LIMIT 6;
```

Extrait exact du résultat sur notre base :

| code_client | client | segment | ca_client | ca_moyen | ecart_vs_moyenne |
|---|---|---|---:|---:|---:|
| C003 | Client 003 | PME | 4 550 000 | 2 730 000 | 1 820 000 |
| C008 | Client 008 | Particulier | 4 550 000 | 2 730 000 | 1 820 000 |
| C013 | Client 013 | Grand compte | 4 550 000 | 2 730 000 | 1 820 000 |
| C018 | Client 018 | PME | 4 550 000 | 2 730 000 | 1 820 000 |

**Double bénéfice immédiat** : zéro code dupliqué, et tu peux afficher facilement `m.ca_moyen` et `ecart_vs_moyenne` directement dans le tableau final !

---

## 4. Cas métier réel : comparer le CA mensuel aux `objectifs` (2 tables de grains différents !)

Souviens-toi du danger vu au Module 4 :
- La table `ventes` est au grain **transaction** (`120` lignes, jour par jour).
- La table `objectifs` est au grain **mois** (`12` lignes : `2026-01-01` à `2026-12-01`).

Si tu joignais directement `ventes` et `objectifs`, chaque objectif mensuel serait répété ~30 fois et `SUM(objectif_ca)` serait multiplié par 30 !

**La solution propre avec 2 CTE** : on ramène d'abord `ventes` au **grain mensuel**, puis on joint `1 ligne par mois ↔ 1 ligne par mois` (cardinalité **1 → 1** parfaite !) :

```sql
WITH ca_mensuel AS (
    SELECT
        DATE_TRUNC('month', v.date_vente) AS mois,
        COUNT(*) AS nb_ventes,
        SUM(v.quantite * p.prix_unitaire) AS ca_realise
    FROM ventes v
    INNER JOIN produits p ON p.code_produit = v.code_produit
    GROUP BY DATE_TRUNC('month', v.date_vente)
),
objectifs_mensuels AS (
    SELECT mois, objectif_ca
    FROM objectifs
)
SELECT
    c.mois,
    c.nb_ventes,
    c.ca_realise,
    o.objectif_ca,
    (c.ca_realise - o.objectif_ca) AS ecart_ca,
    ROUND((c.ca_realise * 100.0) / NULLIF(o.objectif_ca, 0), 1) AS taux_atteinte_pct
FROM ca_mensuel c
INNER JOIN objectifs_mensuels o ON o.mois = c.mois
ORDER BY c.mois;
```

Résultat exact sur nos 4 mois d'activité réelle :

| mois | nb_ventes | ca_realise | objectif_ca | ecart_ca | taux_atteinte_pct |
|---|---:|---:|---:|---:|---:|
| 2026-01-01 | 31 | 27 720 000 | 9 250 000 | +18 470 000 | 299.7 % |
| 2026-02-01 | 28 | 26 355 000 | 9 500 000 | +16 855 000 | 277.4 % |
| 2026-03-01 | 31 | 27 825 000 | 9 750 000 | +18 075 000 | 285.4 % |
| 2026-04-01 | 30 | 27 300 000 | 10 000 000 | +17 300 000 | 273.0 % |

*(Et si tu veux voir les **12 mois de l'année**, il te suffit de partir de `FROM objectifs_mensuels o LEFT JOIN ca_mensuel c ON c.mois = o.mois` avec `COALESCE(c.ca_realise, 0)` !)*

---

## 5. Bonnes pratiques de nommage et débogage

- **Un nom = une responsabilité et un grain clair** : `ventes_enrichies`, `ca_mensuel`, `ca_par_client` (jamais `cte1`, `tmp`, `t2`).
- **Déboguer une CTE en 2 secondes** : pour vérifier que l'étape 1 renvoie le bon nombre de lignes, remplace provisoirement le `SELECT` final par `SELECT COUNT(*) FROM ca_mensuel;` ou `SELECT * FROM ca_mensuel LIMIT 10;`.

---

## 6. Mini auto-vérification (teste-toi avant la Leçon 2)

1. **Question** : Pourquoi ne faut-il PAS joindre `ventes` et `objectifs` directement sans CTE d'agrégation préalable ?
   - **Réponse** : Parce que `ventes` est au grain journalier (~30 lignes/mois) et `objectifs` au grain mensuel (1 ligne/mois). Joindre directement répéterait `objectif_ca` 30 fois par mois et fausserait tout total d'objectif.
2. **Question** : Combien de fois écrit-on le mot-clé `WITH` quand on définit 3 CTE successives ?
   - **Réponse** : Une seule fois tout en haut ; les CTE suivantes sont séparées par une virgule `,`.
3. **Question** : Une CTE reste-t-elle stockée dans la base après la fin de la requête ?
   - **Réponse** : Non, elle n'existe que pendant l'exécution de cette requête (pour sauvegarder durablement, on utilise une **Vue**, vue au Module 8).$m6l0$,
        'Quel problème de cardinalité une CTE permet-elle de résoudre proprement lorsqu''on compare ventes et objectifs, et comment teste-t-on une CTE intermédiaire ?'
    ),
    (
        'cte-multiples-recursives',
        'Enchaîner plusieurs CTE et découvrir la récursivité',
        'Concevoir de vrais pipelines analytiques multi-étapes (nettoyage → agrégation → KPI → contrôle) et découvrir WITH RECURSIVE pour générer des calendriers ou parcourir des hiérarchies.',
        1,
        55,
        '["Construire un pipeline SQL modulaire en 3 à 4 CTE chaînées où chaque étape vérifie son grain", "Comprendre le fonctionnement d''une CTE récursive (membre ancre + UNION ALL + membre récursif + condition d''arrêt)", "Générer une série de mois complète avec WITH RECURSIVE (ou generate_series en PostgreSQL) pour détecter les mois sans vente", "Éviter les pièges classiques : récursion infinie et sur-découpage inutile"]'::jsonb,
        $m6l1$# Enchaîner plusieurs CTE et découvrir la récursivité

## 1. Penser comme un Analytics Engineer : le pipeline en 3 couches

Dans les équipes Data modernes (notamment avec PostgreSQL et **dbt**, que tu retrouveras en Data Engineering), une requête complexe suit presque toujours une architecture claire en **3 étapes enchaînées** :

1. **CTE 1 — Base enrichie / nettoyée** (`base_ventes`) : jointures contrôlées, calcul de `ca`, `marge`, `mois`.
2. **CTE 2 — Agrégation au grain cible** (`perf_mensuelle` ou `perf_clients`) : `GROUP BY` propre.
3. **CTE 3 — Enrichissement métier / seuils** (`synthese_finale`) : comparaison aux objectifs, statuts `CASE`, taux d'atteinte.

### Exemple complet : pipeline de suivi annuel sur les 12 mois (`objectifs` + `ventes`)

```sql
WITH base_ventes AS (
    SELECT
        DATE_TRUNC('month', v.date_vente) AS mois,
        v.quantite,
        (v.quantite * p.prix_unitaire) AS ca,
        (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge
    FROM ventes v
    INNER JOIN produits p ON p.code_produit = v.code_produit
),
ca_mensuel AS (
    SELECT
        mois,
        COUNT(*) AS nb_ventes,
        SUM(ca) AS ca_realise,
        SUM(marge) AS marge_realisee
    FROM base_ventes
    GROUP BY mois
),
suivi_annuel AS (
    SELECT
        o.mois,
        COALESCE(c.nb_ventes, 0) AS nb_ventes,
        COALESCE(c.ca_realise, 0) AS ca_realise,
        o.objectif_ca,
        (COALESCE(c.ca_realise, 0) - o.objectif_ca) AS ecart_ca,
        ROUND((COALESCE(c.ca_realise, 0) * 100.0) / NULLIF(o.objectif_ca, 0), 1) AS taux_atteinte_pct
    FROM objectifs o
    LEFT JOIN ca_mensuel c ON c.mois = o.mois
)
SELECT
    mois,
    nb_ventes,
    ca_realise,
    objectif_ca,
    ecart_ca,
    taux_atteinte_pct,
    CASE
        WHEN ca_realise = 0 THEN 'À venir / Aucune vente'
        WHEN ca_realise >= objectif_ca THEN 'Objectif atteint'
        ELSE 'Sous objectif'
    END AS statut_mois
FROM suivi_annuel
ORDER BY mois;
```

Regarde comme chaque étape a **un rôle unique, lisible et testable séparément** :
- De janvier à avril (`2026-01-01` à `2026-04-01`) → `'Objectif atteint'` (`273 %` à `299,7 %`).
- De mai à décembre (`2026-05-01` à `2026-12-01`) → `'À venir / Aucune vente'` (`0 FCFA` réalisé face aux objectifs de `10,25 M` à `12 M`).

---

## 2. Découvrir `WITH RECURSIVE` : quand une CTE s'appelle elle-même

Parfois, une table ne contient **pas** toutes les lignes dont tu as besoin — par exemple :
- Générer un **calendrier complet de 12 mois** même s'il y a des trous dans les ventes.
- Parcourir un **organigramme d'entreprise** (Directeur → Manager → Analyste) ou une **nomenclature produit** (Catégorie → Sous-catégorie → Article) dont tu ne connais pas la profondeur à l'avance.

C'est exactement ce que permet **`WITH RECURSIVE`**. Une CTE récursive comporte **toujours 3 pièces obligatoires** :

1. **Le point de départ (membre ancre)** : la toute première ligne (ex. mois n°1 = `'2026-01-01'`).
2. **`UNION ALL`** : ajoute les lignes suivantes sans écraser les précédentes.
3. **Le membre récursif + sa condition d'arrêt (`WHERE`)** : calcule la ligne `n + 1` à partir de la ligne `n`, et **s'arrête** dès que la condition devient fausse !

### Exemple concret : générer un calendrier de 6 mois et y coller les objectifs

*(Syntaxe PostgreSQL pure avec `INTERVAL '1 month'` :)*
```sql
WITH RECURSIVE calendrier(mois_num, mois_date) AS (
    -- 1. Point de départ (ancre)
    SELECT 1, DATE '2026-01-01'
    UNION ALL
    -- 2. Étape récursive + condition d'arrêt stricte (mois_num < 6)
    SELECT mois_num + 1, (mois_date + INTERVAL '1 month')::date
    FROM calendrier
    WHERE mois_num < 6
)
SELECT
    cal.mois_num,
    cal.mois_date,
    COALESCE(o.objectif_ca, 0) AS objectif_ca
FROM calendrier cal
LEFT JOIN objectifs o ON o.mois = cal.mois_date
ORDER BY cal.mois_num;
```

*(Astuce pour le Laboratoire navigateur : remplace `(mois_date + INTERVAL '1 month')::date` par `date(mois_date, '+1 month')` et `DATE '2026-01-01'` par `date('2026-01-01')` — le résultat est rigoureusement identique !)*

Résultat exact :

| mois_num | mois_date | objectif_ca |
|---:|---|---:|
| 1 | 2026-01-01 | 9 250 000 |
| 2 | 2026-02-01 | 9 500 000 |
| 3 | 2026-03-01 | 9 750 000 |
| 4 | 2026-04-01 | 10 000 000 |
| 5 | 2026-05-01 | 10 250 000 |
| 6 | 2026-06-01 | 10 500 000 |

> **Astuce bonus PostgreSQL** : pour une simple série de dates en production sur PostgreSQL, tu as aussi la fonction native ultra-rapide `generate_series('2026-01-01'::date, '2026-12-01'::date, INTERVAL '1 month')`. En revanche, pour une hiérarchie (arbre de managers ou catégories), `WITH RECURSIVE` est indispensable !

---

## 3. Les 3 erreurs à éviter avec les CTE

- **Oublier la condition d'arrêt dans `WITH RECURSIVE`** : si tu oublies `WHERE mois_num < 6` (ou si un graphe contient une boucle `A → B → A`), la requête tourne à l'infini jusqu'à saturer la mémoire !
- **Créer 8 mini-CTE inutiles pour une requête simple** : si une requête tient clairement en 6 lignes avec un seul `GROUP BY`, ne la découpe pas artificiellement.
- **Perdre le fil du grain** : commente toujours le grain de chaque CTE (`-- 1 ligne par mois`, `-- 1 ligne par client`).

---

## 4. Mini auto-vérification (teste-toi avant la pratique)

1. **Question** : Quels sont les 3 composants indispensables d'une CTE récursive ?
   - **Réponse** : Un membre ancre (point de départ), un `UNION ALL`, et un membre récursif doté d'une **condition d'arrêt** stricte (`WHERE ...`) qui garantit la convergence.
2. **Question** : Dans un pipeline de 3 CTE (`base_ventes`, `ca_mensuel`, `suivi_annuel`), la 3e CTE peut-elle interroger directement la 2e ?
   - **Réponse** : Oui ! Chaque CTE peut interroger toutes les CTE déclarées avant elle dans le même bloc `WITH`.
3. **Question** : Pourquoi partir de `objectifs LEFT JOIN ca_mensuel` plutôt que `INNER JOIN` pour un suivi annuel ?
   - **Réponse** : Pour conserver visibles les 12 mois de l'année, y compris les mois futurs ou sans vente (qui afficheraient `0` via `COALESCE` au lieu de disparaître).$m6l1$,
        'Quels sont les éléments obligatoires d''une CTE récursive pour éviter une boucle infinie, et comment organiser un pipeline SQL en 3 CTE lisibles ?'
    )
)
INSERT INTO public.lessons (
    module_id, slug, title, summary, order_index, lesson_type,
    estimated_minutes, objectives, content_md, source_refs, validation_prompt, is_published
)
SELECT
    tm.module_id, lu.slug, lu.title, lu.summary, lu.order_index, 'lesson',
    lu.estimated_minutes, lu.objectives, lu.content_md,
    '["KORYXA SQL Data Analyst", "PostgreSQL 16+"]'::jsonb,
    lu.validation_prompt, TRUE
FROM lesson_updates lu
CROSS JOIN target_module tm
ON CONFLICT (module_id, slug) DO UPDATE SET
    title = EXCLUDED.title,
    summary = EXCLUDED.summary,
    order_index = EXCLUDED.order_index,
    estimated_minutes = EXCLUDED.estimated_minutes,
    objectives = EXCLUDED.objectives,
    content_md = EXCLUDED.content_md,
    source_refs = EXCLUDED.source_refs,
    validation_prompt = EXCLUDED.validation_prompt,
    is_published = TRUE;

-- Exercice guidé enrichi du Module 6
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 6
)
UPDATE public.exercises e
SET
    brief_md = $ex6$Construis un **pipeline analytique modulaire avec des CTE (`WITH`)** directement dans le **Laboratoire SQL interactif** ci-dessous :

1. **Pipeline CA mensuel vs Objectifs (4 mois actifs)** : crée une CTE `ca_mensuel` (grain : 1 ligne par mois via `DATE_TRUNC('month', date_vente)`) et une CTE `objectifs_mensuels`, joins-les sur `mois`, puis calcule `ecart_ca` (`ca_realise - objectif_ca`) et `taux_atteinte_pct` (protégé par `NULLIF`).
2. **Suivi annuel complet sur les 12 mois** : reprends ton pipeline en partant de `objectifs LEFT JOIN ca_mensuel` avec `COALESCE(..., 0)` et ajoute une colonne `statut_mois` (`'Objectif atteint'`, `'Sous objectif'`, `'À venir / Aucune vente'`).
3. **Refactoring propre des clients VIP** : réécris l'analyse « clients au-dessus du CA moyen » avec deux CTE (`ca_par_client` et `moyenne_globale`) afin d'afficher `ca_client`, `ca_moyen` et `ecart_vs_moyenne` sans dupliquer le calcul.
4. **Découverte de `WITH RECURSIVE`** : génère une série de 6 mois (`2026-01-01` à `2026-06-01`) avec `WITH RECURSIVE` et relie-la à `objectifs`.$ex6$,
    expected_result_md = $exp6$- **Mission 1** : 4 mois (`2026-01-01` à `2026-04-01`) avec des taux d'atteinte exacts de **`299.7 %`**, **`277.4 %`**, **`285.4 %`** et **`273.0 %`**.
- **Mission 2** : les **12 mois** de 2026 apparaissent (4 mois `'Objectif atteint'`, 8 mois `'À venir / Aucune vente'`).
- **Mission 3** : **16 clients** au-dessus de `2 730 000 FCFA`, avec les 8 premiers à `+1 820 000 FCFA` d'écart.
- **Mission 4** : exactement **6 lignes** de janvier à juin 2026 reliées aux objectifs mensuels (`9,25 M` à `10,5 M`).$exp6$,
    hints = '["Écris WITH une seule fois tout en haut, puis sépare tes CTE par des virgules.", "Utilise DATE_TRUNC(''month'', v.date_vente) pour aligner le grain de ventes sur objectifs.mois.", "Protège toujours la division par NULLIF(o.objectif_ca, 0).", "Dans WITH RECURSIVE, vérifie que ta condition d''arrêt (ex. WHERE mois_num < 6) est bien présente !"]'::jsonb,
    solution_md = $sol6$-- 1. Pipeline CA mensuel vs Objectifs (4 mois actifs)
WITH ca_mensuel AS (
    SELECT
        DATE_TRUNC('month', v.date_vente) AS mois,
        COUNT(*) AS nb_ventes,
        SUM(v.quantite * p.prix_unitaire) AS ca_realise
    FROM ventes v
    INNER JOIN produits p ON p.code_produit = v.code_produit
    GROUP BY DATE_TRUNC('month', v.date_vente)
),
objectifs_mensuels AS (
    SELECT mois, objectif_ca FROM objectifs
)
SELECT
    c.mois,
    c.nb_ventes,
    c.ca_realise,
    o.objectif_ca,
    (c.ca_realise - o.objectif_ca) AS ecart_ca,
    ROUND((c.ca_realise * 100.0) / NULLIF(o.objectif_ca, 0), 1) AS taux_atteinte_pct
FROM ca_mensuel c
INNER JOIN objectifs_mensuels o ON o.mois = c.mois
ORDER BY c.mois;

-- 2. Suivi annuel complet sur les 12 mois
WITH ca_mensuel AS (
    SELECT
        DATE_TRUNC('month', v.date_vente) AS mois,
        COUNT(*) AS nb_ventes,
        SUM(v.quantite * p.prix_unitaire) AS ca_realise
    FROM ventes v
    INNER JOIN produits p ON p.code_produit = v.code_produit
    GROUP BY DATE_TRUNC('month', v.date_vente)
)
SELECT
    o.mois,
    COALESCE(c.nb_ventes, 0) AS nb_ventes,
    COALESCE(c.ca_realise, 0) AS ca_realise,
    o.objectif_ca,
    (COALESCE(c.ca_realise, 0) - o.objectif_ca) AS ecart_ca,
    ROUND((COALESCE(c.ca_realise, 0) * 100.0) / NULLIF(o.objectif_ca, 0), 1) AS taux_atteinte_pct,
    CASE
        WHEN COALESCE(c.ca_realise, 0) = 0 THEN 'À venir / Aucune vente'
        WHEN c.ca_realise >= o.objectif_ca THEN 'Objectif atteint'
        ELSE 'Sous objectif'
    END AS statut_mois
FROM objectifs o
LEFT JOIN ca_mensuel c ON c.mois = o.mois
ORDER BY o.mois;

-- 3. Clients au-dessus du CA moyen via 2 CTE
WITH ca_par_client AS (
    SELECT v.code_client, SUM(v.quantite * p.prix_unitaire) AS ca_client
    FROM ventes v
    INNER JOIN produits p ON p.code_produit = v.code_produit
    GROUP BY v.code_client
),
moyenne_globale AS (
    SELECT ROUND(AVG(ca_client), 0) AS ca_moyen FROM ca_par_client
)
SELECT cp.code_client, c.client, c.segment, cp.ca_client, m.ca_moyen, (cp.ca_client - m.ca_moyen) AS ecart_vs_moyenne
FROM ca_par_client cp
INNER JOIN clients c ON c.code_client = cp.code_client
CROSS JOIN moyenne_globale m
WHERE cp.ca_client > m.ca_moyen
ORDER BY cp.ca_client DESC, cp.code_client;

-- 4. Calendrier 6 mois récursif (compatible Labo SQL)
WITH RECURSIVE calendrier(mois_num, mois_date) AS (
    SELECT 1, date('2026-01-01')
    UNION ALL
    SELECT mois_num + 1, date(mois_date, '+1 month')
    FROM calendrier
    WHERE mois_num < 6
)
SELECT cal.mois_num, cal.mois_date, COALESCE(o.objectif_ca, 0) AS objectif_ca
FROM calendrier cal
LEFT JOIN objectifs o ON o.mois = cal.mois_date
ORDER BY cal.mois_num;$sol6$,
    is_published = TRUE
FROM target_module tm
WHERE e.course_id = tm.course_id
  AND e.module_id = tm.module_id
  AND e.slug = 'pipeline-cte-objectifs';

-- Ressource théorique enrichie du Module 6
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 6
)
UPDATE public.theory_resources r
SET
    summary = 'Aide-mémoire complet sur les CTE WITH, pipelines multi-étapes et requêtes récursives WITH RECURSIVE.',
    content_md = $res6$### Aide-mémoire rapide du Module 6

- **Syntaxe** : `WITH etape_1 AS (...), etape_2 AS (SELECT ... FROM etape_1) SELECT ... FROM etape_2;`
- **Un seul `WITH`** en tête de requête ; virgule entre chaque CTE ; **aucune virgule** avant le `SELECT` final.
- **Aligner les grains** : agrège d'abord `ventes` au mois (`DATE_TRUNC`) avant de joindre `objectifs` (cardinalité 1 ↔ 1).
- **`WITH RECURSIVE`** : membre ancre + `UNION ALL` + membre récursif + **condition d'arrêt obligatoire**.

### Documentation officielle PostgreSQL

- [Requêtes WITH (Common Table Expressions et récursivité)](https://www.postgresql.org/docs/current/queries-with.html)$res6$,
    is_published = TRUE
FROM target_module tm
WHERE r.course_id = tm.course_id
  AND r.module_id = tm.module_id
  AND r.slug = 'postgresql-with';

-- QCM enrichi du Module 6 (6 questions équilibrées A/B/C/D, is_active = TRUE)
WITH target_module AS (
    SELECT m.id
    FROM public.modules m
    JOIN public.courses c ON c.id = m.course_id
    WHERE c.slug = 'sql-data-analyst' AND m.order_index = 6
),
seed(order_index, question_type, question, options, answer, difficulty, skill, explanation) AS (
    VALUES
    (
        1, 'qcm',
        'Quel mot-clé introduit une CTE (Common Table Expression) en SQL ?',
        jsonb_build_array('A) OVER', 'B) WITH', 'C) CREATE TABLE', 'D) RETURNING'),
        'B', 'debutant', 'Syntaxe CTE',
        'WITH déclare une ou plusieurs tables temporaires nommées au début de la requête.'
    ),
    (
        2, 'comprehension',
        'Pourquoi utilise-t-on une CTE d''agrégation mensuelle avant de joindre ventes à objectifs ?',
        jsonb_build_array('A) Pour éviter de répéter objectif_ca sur chaque vente et fausser la somme des objectifs', 'B) Parce que PostgreSQL interdit les jointures sur des dates', 'C) Pour supprimer automatiquement les valeurs NULL', 'D) Pour trier les objectifs par ordre alphabétique'),
        'A', 'intermediaire', 'Alignement de grain',
        'Agrégée au mois, la CTE ventes a exactement 1 ligne par mois, alignée 1-à-1 avec la table objectifs.'
    ),
    (
        3, 'true_false',
        'Dans un bloc WITH, une deuxième CTE peut interroger directement la première CTE déclarée juste avant elle.',
        jsonb_build_array('A) Faux, les CTE sont toujours totalement isolées', 'B) Vrai uniquement avec WITH RECURSIVE', 'C) Vrai : elles s''enchaînent en pipeline de haut en bas', 'D) Faux, il faut créer une table physique'),
        'C', 'debutant', 'Pipelines CTE',
        'Les CTE d''un même bloc WITH peuvent se référencer dans l''ordre de déclaration pour former un pipeline modulaire.'
    ),
    (
        4, 'comprehension',
        'Quel est le risque principal si l''on oublie la condition d''arrêt dans une CTE WITH RECURSIVE ?',
        jsonb_build_array('A) La requête renvoie toujours 0 ligne', 'B) La requête convertit les dates en texte', 'C) La requête supprime la table source', 'D) La récursion boucle indéfiniment jusqu''à saturer les ressources'),
        'D', 'intermediaire', 'CTE récursives',
        'Une CTE récursive doit toujours comporter une condition d''arrêt (ex. WHERE mois_num < 12) pour converger.'
    ),
    (
        5, 'qcm',
        'Comment sépare-t-on deux CTE consécutives dans un même bloc WITH ?',
        jsonb_build_array('A) Par un point-virgule ;', 'B) Par une virgule , sans répéter le mot-clé WITH', 'C) En répétant WITH devant chaque CTE', 'D) Par le mot-clé AND'),
        'B', 'debutant', 'Syntaxe multi-CTE',
        'On écrit WITH une seule fois, puis chaque CTE suivante est introduite après une virgule.'
    ),
    (
        6, 'mini_challenge',
        'Que devient une CTE une fois l''exécution de la requête terminée ?',
        jsonb_build_array('A) Elle reste enregistrée dans le schéma comme une vue permanente', 'B) Elle remplace la table d''origine', 'C) Elle disparaît : sa durée de vie est limitée à la requête en cours', 'D) Elle est exportée en fichier CSV'),
        'C', 'avance', 'Cycle de vie CTE',
        'Une CTE est éphémère (portée d''une seule requête). Pour persister une logique partagée, on crée une vue (Module 8).'
    )
)
INSERT INTO public.quiz_questions (
    module_id, order_index, question_type, question, options, answer, difficulty, skill, explanation, is_active, is_final_test
)
SELECT
    tm.id, s.order_index, s.question_type, s.question, s.options, s.answer,
    s.difficulty, s.skill, s.explanation, TRUE, FALSE
FROM target_module tm
CROSS JOIN seed s
ON CONFLICT (module_id, order_index) DO UPDATE SET
    question_type = EXCLUDED.question_type,
    question = EXCLUDED.question,
    options = EXCLUDED.options,
    answer = EXCLUDED.answer,
    difficulty = EXCLUDED.difficulty,
    skill = EXCLUDED.skill,
    explanation = EXCLUDED.explanation,
    is_active = TRUE,
    is_final_test = FALSE;


-- ============================================================================
-- PARTIE 2 — MODULE 7 : ANALYSER AVEC LES FONCTIONS DE FENÊTRE (order_index = 7)
-- ============================================================================

WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 7
),
lesson_updates(slug, title, summary, order_index, estimated_minutes, objectives, content_md, validation_prompt) AS (
    VALUES
    (
        'window-ranking',
        'Classer avec les fonctions de fenêtre',
        'Maîtriser OVER(), PARTITION BY et les fonctions de classement (ROW_NUMBER, RANK, DENSE_RANK) ainsi que les parts de marché (%) sans jamais écraser le détail des lignes.',
        0,
        60,
        '["Comprendre la différence fondamentale entre GROUP BY (qui compresse les lignes) et OVER() (qui conserve chaque ligne)", "Distinguer précisément ROW_NUMBER(), RANK() et DENSE_RANK() sur nos vrais ex-aequo clients", "Calculer la part en % de chaque client dans son segment avec SUM(ca) OVER (PARTITION BY segment)", "Filtrer un Top N par groupe proprement grâce à une CTE + WHERE rang <= N"]'::jsonb,
        $m7l0$# Classer avec les fonctions de fenêtre

## 1. La révolution mentale : `GROUP BY` compresse, `OVER()` conserve le détail !

Les **fonctions de fenêtre** (*Window Functions*) sont la compétence n°1 qui différencie un débutant SQL d'un **Data Analyst confirmé** en entretien technique.

Pourquoi sont-elles si puissantes ?
- Avec **`GROUP BY segment`**, tes 40 clients sont **écrasés** en 3 lignes (tu perds le détail de chaque client).
- Avec une **fonction de fenêtre `OVER (...)`**, tu gardes **toutes tes lignes détaillées** tout en calculant à côté un rang, un total de groupe, une part de marché ou une comparaison au mois précédent !

### Anatomie de la clause `OVER (...)`

```sql
FONCTION() OVER (
    PARTITION BY colonne_groupe   -- optionnel : redémarre le calcul pour chaque groupe
    ORDER BY colonne_tri DESC     -- définit l'ordre à l'intérieur de la fenêtre
)
```

- **`PARTITION BY`** joue le rôle d'un « mini-GROUP BY temporaire » qui **ne fusionne pas les lignes**.
- Si tu omets `PARTITION BY`, la fenêtre englobe **toute la table** (ex. `SUM(ca) OVER ()` = total global sur chaque ligne).

---

## 2. `ROW_NUMBER()` vs `RANK()` vs `DENSE_RANK()` : la preuve sur nos vrais ex-aequo !

Ces 3 fonctions numérotent les lignes dans chaque partition, mais elles réagissent différemment en cas **d'égalité (ex-aequo)** :

| Fonction | En cas d'égalité (ex. 2 clients à `4 550 000`) | Rang suivant (`3 640 000`) | Usage typique |
|---|---|---|---|
| **`ROW_NUMBER()`** | Attribue toujours des numéros uniques (`1, 2`) | `3` (arbitraire sans 2e tri) | Garder exactement 1 ligne par groupe (ex. dernière commande d'un client) |
| **`RANK()`** | Même rang (`1, 1`) puis **laisse un trou** | **`3`** (saute le 2 !) | Podium olympique |
| **`DENSE_RANK()`** | Même rang (`1, 1`) **sans jamais laisser de trou** | **`2`** | **Top N métier** (Top 2 niveaux de CA par segment ou catégorie) |

### Démonstration directe sur nos vrais clients par segment (`formation_sql`)

```sql
WITH ca_clients AS (
    SELECT
        c.segment,
        c.code_client,
        c.client,
        SUM(v.quantite * p.prix_unitaire) AS ca_client
    FROM ventes v
    INNER JOIN produits p ON p.code_produit = v.code_produit
    INNER JOIN clients c  ON c.code_client  = v.code_client
    GROUP BY c.segment, c.code_client, c.client
),
classement AS (
    SELECT
        segment,
        code_client,
        client,
        ca_client,
        ROW_NUMBER() OVER (PARTITION BY segment ORDER BY ca_client DESC, code_client) AS num_ligne,
        RANK()       OVER (PARTITION BY segment ORDER BY ca_client DESC) AS rang,
        DENSE_RANK() OVER (PARTITION BY segment ORDER BY ca_client DESC) AS rang_dense,
        ROUND((ca_client * 100.0) / SUM(ca_client) OVER (PARTITION BY segment), 1) AS part_segment_pct
    FROM ca_clients
)
SELECT *
FROM classement
WHERE rang_dense <= 2
ORDER BY segment, rang_dense, code_client;
```

Regarde le résultat réel obtenu sur `Grand compte` et `PME` — la différence saute aux yeux :

| segment | code_client | ca_client | num_ligne | rang (`RANK`) | rang_dense (`DENSE_RANK`) | part_segment_pct |
|---|---|---:|---:|---:|---:|---:|
| Grand compte | C013 | 4 550 000 | 1 | **1** | **1** | 12.5 % |
| Grand compte | C028 | 4 550 000 | 2 | **1** | **1** | 12.5 % |
| Grand compte | C010 | 3 640 000 | 3 | **3** *(trou !)* | **2** *(propre !)* | 10.0 % |
| PME | C003 | 4 550 000 | 1 | **1** | **1** | 13.2 % |
| PME | C018 | 4 550 000 | 2 | **1** | **1** | 13.2 % |
| PME | C033 | 4 550 000 | 3 | **1** | **1** | 13.2 % |
| PME | C015 | 3 640 000 | 4 | **4** *(saute 2 & 3 !)* | **2** *(propre !)* | 10.5 % |

Regarde aussi la dernière colonne : **`SUM(ca_client) OVER (PARTITION BY segment)`** calcule le CA total du segment sur chaque ligne client, ce qui permet de calculer immédiatement que `C013` pèse **12,5 % du CA Grand compte** !

---

## 3. Piège n°1 en SQL : tu ne peux PAS filtrer une fonction de fenêtre dans `WHERE` !

Tout comme les agrégats, une fonction de fenêtre est évaluée **APRÈS `WHERE` et `GROUP BY`** (au moment du `SELECT`).

Si tu écris `WHERE DENSE_RANK() OVER (...) <= 2`, PostgreSQL renvoie une erreur (`window functions are not allowed in WHERE`).

**Le pattern standard des pros** (que tu viens de voir ci-dessus) :
1. Calcule le rang dans une **CTE** (`classement`).
2. Filtre `WHERE rang_dense <= 2` dans le `SELECT` final !

---

## 4. Mini auto-vérification (teste-toi avant la Leçon 2)

1. **Question** : Trois clients PME sont ex-aequo en 1re place (`4 550 000`). Quel rang recevra le 4e client (`3 640 000`) avec `RANK()` vs `DENSE_RANK()` ?
   - **Réponse** : `4` avec `RANK()` (qui laisse un trou pour les places 2 et 3), et `2` avec `DENSE_RANK()` (aucun trou).
2. **Question** : Que fait `PARTITION BY categorie` à l'intérieur de `OVER (...)` ?
   - **Réponse** : Il redémarre le classement (ou le calcul) à 1 pour chaque catégorie distincte, tout en gardant toutes les lignes produits visibles.
3. **Question** : Comment filtrer uniquement le Top 2 par catégorie en PostgreSQL ?
   - **Réponse** : Calculer `DENSE_RANK() OVER (PARTITION BY categorie ORDER BY ca DESC) AS rang` dans une CTE, puis appliquer `WHERE rang <= 2` dans la requête finale.$m7l0$,
        'Explique la différence concrète entre ROW_NUMBER, RANK et DENSE_RANK en cas d''égalité, et pourquoi il faut une CTE pour filtrer WHERE rang <= 2.'
    ),
    (
        'window-lag-cumul',
        'Calculer cumuls et évolutions avec LAG',
        'Maîtriser les analyses temporelles avancées en SQL : cumul progressif (YTD / running total) avec SUM() OVER (ORDER BY), comparaisons mois sur mois avec LAG() et LEAD(), et moyennes mobiles.',
        1,
        60,
        '["Calculer un chiffre d''affaires cumulé (running total / YTD) avec SUM(ca) OVER (ORDER BY mois)", "Accéder à la période précédente ou suivante avec LAG() et LEAD() sans auto-jointure complexe", "Calculer une variation MoM (Month-over-Month) en valeur et en pourcentage sécurisé par NULLIF", "Comprendre le cadre de fenêtre (ROWS BETWEEN) pour construire une moyenne mobile"]'::jsonb,
        $m7l1$# Calculer cumuls et évolutions avec LAG

## 1. Mise en situation : les 3 questions temporelles de tous les comités de direction

Dès qu'un dirigeant voit un tableau de CA mensuel, il te pose toujours les **3 mêmes questions** :
1. *« Où en est notre **cumul depuis janvier** (YTD) à fin mars ? »*
2. *« Est-ce qu'on a **progressé ou reculé** par rapport au mois précédent (MoM en valeur et en %) ? »*
3. *« Quelle est notre **tendance lissée** sur les 3 derniers mois (moyenne mobile) ? »*

Sans fonctions de fenêtre, répondre à ça demandait des auto-jointures complexes et lentes. Avec **`SUM() OVER`** et **`LAG()`**, tout tient dans **une seule requête limpide**.

---

## 2. Le cumul progressif (Running Total / YTD) : `SUM(...) OVER (ORDER BY ...)`

La différence entre `SUM(ca) OVER ()` et `SUM(ca) OVER (ORDER BY mois)` est énorme :
- **`SUM(ca) OVER ()`** (sans `ORDER BY`) = somme **totale** de toute la période (`109 200 000`) répétée sur chaque ligne.
- **`SUM(ca) OVER (ORDER BY mois)`** (avec `ORDER BY`) = **somme cumulée progressive** du 1er mois jusqu'au mois courant !

*(Si ta base couvre plusieurs années 2025, 2026, 2027, ajoute **`PARTITION BY EXTRACT(YEAR FROM mois)`** pour que le cumul YTD reparte proprement à zéro chaque 1er janvier !)*

---

## 3. Comparer au mois précédent avec `LAG()` (et au suivant avec `LEAD()`)

- **`LAG(colonne, 1) OVER (ORDER BY mois)`** va lire la valeur de la **ligne précédente** dans l'ordre chronologique. (Pour la toute première ligne — janvier — il n'y a pas de mois précédent, donc `LAG` renvoie proprement `NULL`).
- **`LEAD(colonne, 1) OVER (ORDER BY mois)`** fait l'inverse : il lit la valeur de la **ligne suivante**.

### Requête complète de pilotage mensuel sur nos vraies données `formation_sql`

```sql
WITH ca_mensuel AS (
    -- Étape 1 : toujours agréger au grain mensuel AVANT les fenêtres temporelles !
    SELECT
        DATE_TRUNC('month', v.date_vente) AS mois,
        COUNT(*) AS nb_ventes,
        SUM(v.quantite * p.prix_unitaire) AS ca_mois
    FROM ventes v
    INNER JOIN produits p ON p.code_produit = v.code_produit
    GROUP BY DATE_TRUNC('month', v.date_vente)
)
SELECT
    mois,
    nb_ventes,
    ca_mois,
    SUM(ca_mois) OVER (ORDER BY mois) AS ca_cumule,
    LAG(ca_mois) OVER (ORDER BY mois) AS ca_mois_precedent,
    (ca_mois - LAG(ca_mois) OVER (ORDER BY mois)) AS variation_ca,
    ROUND(
        ((ca_mois - LAG(ca_mois) OVER (ORDER BY mois)) * 100.0)
        / NULLIF(LAG(ca_mois) OVER (ORDER BY mois), 0),
        1
    ) AS variation_pct
FROM ca_mensuel
ORDER BY mois;
```

Résultat exact sur notre entreprise (vérifie le cumul final : **`109 200 000 FCFA`** !) :

| mois | nb_ventes | ca_mois | ca_cumule | ca_mois_precedent | variation_ca | variation_pct |
|---|---:|---:|---:|---:|---:|---:|
| 2026-01-01 | 31 | 27 720 000 | 27 720 000 | *NULL* | *NULL* | *NULL* |
| 2026-02-01 | 28 | 26 355 000 | 54 075 000 | 27 720 000 | -1 365 000 | -4.9 % |
| 2026-03-01 | 31 | 27 825 000 | 81 900 000 | 26 355 000 | +1 470 000 | +5.6 % |
| 2026-04-01 | 30 | 27 300 000 | **109 200 000** | 27 825 000 | -525 000 | -1.9 % |

Regarde la lecture immédiate que tu peux présenter à la direction :
- La baisse apparente de février (`-4,9 %`) s'explique avant tout par le nombre de jours (`28` jours vs `31` en janvier !).
- Mars rebondit de **`+5,6 %`** (`+1 470 000 FCFA`), et le cumul T1+Avril atteint exactement **`109 200 000 FCFA`**.

---

## 4. Aller plus loin : la moyenne mobile avec `ROWS BETWEEN`

Pour lisser les variations mensuelles sur une fenêtre glissante de **3 mois** (les 2 mois précédents + le mois courant), on précise le cadre exact (*window frame*) :

```sql
ROUND(
    AVG(ca_mois) OVER (
        ORDER BY mois
        ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
    ),
    0
) AS moyenne_mobile_3m
```

- En janvier : moyenne sur 1 mois (`27 720 000`).
- En février : moyenne sur 2 mois (`27 037 500`).
- En mars : moyenne sur 3 mois (`27 300 000`).
- En avril : moyenne glissante février–avril (`27 160 000`).

---

## 5. Les 3 pièges classiques à éviter avec `LAG` et `SUM OVER`

1. **Appliquer `LAG()` directement sur les ventes brutes sans `GROUP BY mois` d'abord** : tu comparerais une vente du 3 janvier à une vente du 2 janvier au lieu de comparer mois par mois ! Toujours agréger d'abord dans une CTE.
2. **Oublier `NULLIF(LAG(...), 0)` dans le taux d'évolution %** : si le mois précédent était à `0 FCFA`, ta requête plante avec `division by zero`.
3. **Oublier `PARTITION BY` sur une base multi-années ou multi-régions** : si tu calcules un cumul par région sans `PARTITION BY region`, le cumul de Kaolack additionnera les ventes de Dakar !

---

## 6. Mini auto-vérification (teste-toi avant la pratique)

1. **Question** : Quelle différence existe entre `SUM(ca_mois) OVER ()` et `SUM(ca_mois) OVER (ORDER BY mois)` ?
   - **Réponse** : Sans `ORDER BY`, c'est le total global constant (`109 200 000`) sur chaque ligne ; avec `ORDER BY mois`, c'est le **cumul progressif** mois après mois.
2. **Question** : Pourquoi `LAG(ca_mois) OVER (ORDER BY mois)` renvoie-t-il `NULL` pour janvier 2026 ?
   - **Réponse** : Parce que janvier est la toute première ligne de la série : il n'existe aucun mois antérieur dans la fenêtre.
3. **Question** : Comment faire repartir un cumul annuel (YTD) à zéro chaque 1er janvier sur une base de 3 ans ?
   - **Réponse** : Ajouter `PARTITION BY EXTRACT(YEAR FROM mois)` : `SUM(ca_mois) OVER (PARTITION BY EXTRACT(YEAR FROM mois) ORDER BY mois)`.

---

## 7. Checklist pro du Module 7

- J'agrège d'abord au bon grain dans une CTE avant d'appliquer `RANK`, `DENSE_RANK`, `SUM OVER` ou `LAG`.
- Je choisis `DENSE_RANK` pour un Top N métier avec ex-aequo et `ROW_NUMBER` pour une sélection stricte de 1 ligne par groupe.
- Je filtre toujours un rang de fenêtre dans une requête externe (après une CTE), jamais dans `WHERE`.
- Je sécurise chaque pourcentage d'évolution avec `NULLIF(LAG(...), 0)`.$m7l1$,
        'Quel rôle joue ORDER BY à l''intérieur de SUM(...) OVER (...), et pourquoi faut-il agréger les ventes par mois dans une CTE avant d''utiliser LAG() ?'
    )
)
INSERT INTO public.lessons (
    module_id, slug, title, summary, order_index, lesson_type,
    estimated_minutes, objectives, content_md, source_refs, validation_prompt, is_published
)
SELECT
    tm.module_id, lu.slug, lu.title, lu.summary, lu.order_index, 'lesson',
    lu.estimated_minutes, lu.objectives, lu.content_md,
    '["KORYXA SQL Data Analyst", "PostgreSQL 16+"]'::jsonb,
    lu.validation_prompt, TRUE
FROM lesson_updates lu
CROSS JOIN target_module tm
ON CONFLICT (module_id, slug) DO UPDATE SET
    title = EXCLUDED.title,
    summary = EXCLUDED.summary,
    order_index = EXCLUDED.order_index,
    estimated_minutes = EXCLUDED.estimated_minutes,
    objectives = EXCLUDED.objectives,
    content_md = EXCLUDED.content_md,
    source_refs = EXCLUDED.source_refs,
    validation_prompt = EXCLUDED.validation_prompt,
    is_published = TRUE;

-- Exercice guidé enrichi du Module 7
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 7
)
UPDATE public.exercises e
SET
    brief_md = $ex7$Réalise ces **4 analyses de niveau Data Analyst confirmé** avec les fonctions de fenêtre directement dans le **Laboratoire SQL interactif** ci-dessous :

1. **Classement produits par catégorie (`DENSE_RANK`)** : calcule le CA de chaque produit (y compris les 3 produits à `0` via `LEFT JOIN`), puis classe les produits dans chaque `categorie` par CA décroissant avec `ROW_NUMBER`, `RANK` et `DENSE_RANK`.
2. **Top 2 niveaux de clients par segment + part de marché (%)** : agrège le CA par `(segment, code_client)`, calcule `RANK`, `DENSE_RANK` et la part en % du segment (`SUM(ca_client) OVER (PARTITION BY segment)`), puis filtre `WHERE rang_dense <= 2`.
3. **Série mensuelle : cumul YTD + évolution MoM (`LAG`)** : agrège le CA par mois dans une CTE, puis calcule `ca_cumule`, `ca_mois_precedent`, `variation_ca` et `variation_pct` (protégé par `NULLIF`).
4. **Moyenne mobile sur 3 mois (`ROWS BETWEEN`)** : ajoute à la série mensuelle la moyenne glissante des 3 derniers mois (`ROWS BETWEEN 2 PRECEDING AND CURRENT ROW`).$ex7$,
    expected_result_md = $exp7$- **Mission 1** : les 6 produits classés dans leurs 4 catégories (`Laptop Pro 14` = rang 1 en Informatique, `Bureau Compact` = rang 1 en Mobilier, `Imprimante Laser` = rang 1 en Bureautique).
- **Mission 2** : on observe clairement les ex-aequo : en `Grand compte`, `C013`/`C028` sont rang 1 (`12,5 %` chacun) puis `C010`/`C025`/`C040` ont **`RANK = 3`** mais **`DENSE_RANK = 2`** (`10,0 %`).
- **Mission 3** : cumul mensuel exact (`27,72 M` → `54,075 M` → `81,9 M` → **`109,2 M`**) et variations MoM (`NULL`, `-4,9 %`, `+5,6 %`, `-1,9 %`).
- **Mission 4** : moyenne mobile 3 mois lissée autour de `27,16 M – 27,72 M`.$exp7$,
    hints = '["Agrège toujours les ventes par client ou par mois dans une 1re CTE avant d''appliquer OVER (...).", "Pour filtrer WHERE rang_dense <= 2, place le calcul de fenêtre dans une CTE intermédiaire.", "Pour le cumul progressif : SUM(ca_mois) OVER (ORDER BY mois).", "Pour la variation % : ROUND(((ca_mois - LAG(ca_mois) OVER (ORDER BY mois)) * 100.0) / NULLIF(LAG(ca_mois) OVER (ORDER BY mois), 0), 1)."]'::jsonb,
    solution_md = $sol7$-- 1. Classement produits par catégorie
WITH ca_produits AS (
    SELECT p.categorie, p.code_produit, p.produit, COALESCE(SUM(v.quantite * p.prix_unitaire), 0) AS ca_total
    FROM produits p
    LEFT JOIN ventes v ON v.code_produit = p.code_produit
    GROUP BY p.categorie, p.code_produit, p.produit
)
SELECT
    categorie,
    produit,
    ca_total,
    ROW_NUMBER() OVER (PARTITION BY categorie ORDER BY ca_total DESC, code_produit) AS num_ligne,
    RANK()       OVER (PARTITION BY categorie ORDER BY ca_total DESC) AS rang,
    DENSE_RANK() OVER (PARTITION BY categorie ORDER BY ca_total DESC) AS rang_dense
FROM ca_produits
ORDER BY categorie, rang_dense, code_produit;

-- 2. Top 2 niveaux de clients par segment + part %
WITH ca_clients AS (
    SELECT c.segment, c.code_client, c.client, SUM(v.quantite * p.prix_unitaire) AS ca_client
    FROM ventes v
    INNER JOIN produits p ON p.code_produit = v.code_produit
    INNER JOIN clients c  ON c.code_client  = v.code_client
    GROUP BY c.segment, c.code_client, c.client
),
classement AS (
    SELECT
        segment, code_client, client, ca_client,
        RANK() OVER (PARTITION BY segment ORDER BY ca_client DESC) AS rang,
        DENSE_RANK() OVER (PARTITION BY segment ORDER BY ca_client DESC) AS rang_dense,
        ROUND((ca_client * 100.0) / SUM(ca_client) OVER (PARTITION BY segment), 1) AS part_segment_pct
    FROM ca_clients
)
SELECT * FROM classement
WHERE rang_dense <= 2
ORDER BY segment, rang_dense, code_client;

-- 3 & 4. Cumul mensuel, variation MoM (LAG) et moyenne mobile 3 mois
WITH ca_mensuel AS (
    SELECT DATE_TRUNC('month', v.date_vente) AS mois, SUM(v.quantite * p.prix_unitaire) AS ca_mois
    FROM ventes v
    INNER JOIN produits p ON p.code_produit = v.code_produit
    GROUP BY DATE_TRUNC('month', v.date_vente)
)
SELECT
    mois,
    ca_mois,
    SUM(ca_mois) OVER (ORDER BY mois) AS ca_cumule,
    LAG(ca_mois) OVER (ORDER BY mois) AS ca_mois_precedent,
    (ca_mois - LAG(ca_mois) OVER (ORDER BY mois)) AS variation_ca,
    ROUND(((ca_mois - LAG(ca_mois) OVER (ORDER BY mois)) * 100.0) / NULLIF(LAG(ca_mois) OVER (ORDER BY mois), 0), 1) AS variation_pct,
    ROUND(AVG(ca_mois) OVER (ORDER BY mois ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 0) AS moyenne_mobile_3m
FROM ca_mensuel
ORDER BY mois;$sol7$,
    is_published = TRUE
FROM target_module tm
WHERE e.course_id = tm.course_id
  AND e.module_id = tm.module_id
  AND e.slug = 'classement-cumul-evolution';

-- Ressource théorique enrichie du Module 7
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 7
)
UPDATE public.theory_resources r
SET
    summary = 'Aide-mémoire complet OVER(), PARTITION BY, ROW_NUMBER/RANK/DENSE_RANK, SUM OVER, LAG/LEAD et moyennes mobiles.',
    content_md = $res7$### Aide-mémoire rapide du Module 7

- **Principe** : une fonction de fenêtre (`OVER(...)`) calcule un indicateur **sans fusionner les lignes**.
- **Classements** : `ROW_NUMBER()` (unique `1,2,3`), `RANK()` (trous `1,1,3`), `DENSE_RANK()` (sans trou `1,1,2`).
- **Filtrer un Top N** : calculer le rang dans une CTE, puis `WHERE rang <= N`.
- **Cumul** : `SUM(ca) OVER (ORDER BY mois)` ; **Période précédente** : `LAG(ca) OVER (ORDER BY mois)`.
- **Moyenne mobile 3 mois** : `AVG(ca) OVER (ORDER BY mois ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)`.

### Documentation officielle PostgreSQL

- [Tutoriel officiel PostgreSQL — Fonctions de fenêtre](https://www.postgresql.org/docs/current/tutorial-window.html)
- [Référence complète des fonctions de fenêtre](https://www.postgresql.org/docs/current/functions-window.html)$res7$,
    is_published = TRUE
FROM target_module tm
WHERE r.course_id = tm.course_id
  AND r.module_id = tm.module_id
  AND r.slug = 'postgresql-window';

-- QCM enrichi du Module 7 (6 questions équilibrées A/B/C/D, is_active = TRUE)
WITH target_module AS (
    SELECT m.id
    FROM public.modules m
    JOIN public.courses c ON c.id = m.course_id
    WHERE c.slug = 'sql-data-analyst' AND m.order_index = 7
),
seed(order_index, question_type, question, options, answer, difficulty, skill, explanation) AS (
    VALUES
    (
        1, 'qcm',
        'Quelle fonction de fenêtre permet de lire la valeur de la ligne précédente (ex. CA du mois précédent) ?',
        jsonb_build_array('A) LEAD', 'B) RANK', 'C) LAG', 'D) SUM'),
        'C', 'debutant', 'Fonctions LAG/LEAD',
        'LAG() accède à la ligne précédente selon l''ordre défini dans OVER (ORDER BY ...).'
    ),
    (
        2, 'comprehension',
        'Deux clients sont ex-aequo en 1re place. Quel rang attribue DENSE_RANK() au client suivant contre RANK() ?',
        jsonb_build_array('A) DENSE_RANK donne 2, tandis que RANK donne 3', 'B) DENSE_RANK donne 3, tandis que RANK donne 2', 'C) Les deux donnent 2', 'D) Les deux donnent 1'),
        'A', 'intermediaire', 'RANK vs DENSE_RANK',
        'RANK() laisse un trou après des ex-aequo (1, 1, 3) tandis que DENSE_RANK() reste contigu (1, 1, 2).'
    ),
    (
        3, 'true_false',
        'Une fonction de fenêtre avec OVER() réduit le nombre de lignes du résultat exactement comme GROUP BY.',
        jsonb_build_array('A) Vrai', 'B) Faux : elle conserve toutes les lignes détaillées tout en ajoutant la colonne calculée', 'C) Vrai uniquement avec PARTITION BY', 'D) Vrai uniquement avec SUM'),
        'B', 'debutant', 'Grain et OVER()',
        'Contrairement à GROUP BY, une fonction de fenêtre préserve le grain détaillé des lignes.'
    ),
    (
        4, 'comprehension',
        'Comment filtrer uniquement les lignes où DENSE_RANK() <= 2 en PostgreSQL ?',
        jsonb_build_array('A) En écrivant directement WHERE DENSE_RANK() OVER (...) <= 2', 'B) En écrivant HAVING DENSE_RANK() <= 2', 'C) En mettant DENSE_RANK() dans GROUP BY', 'D) En calculant le rang dans une CTE (ou sous-requête) puis en filtrant WHERE rang <= 2 dans le SELECT final'),
        'D', 'intermediaire', 'Filtrage Top N',
        'Les fonctions de fenêtre sont évaluées après WHERE : il faut les encapsuler dans une CTE pour filtrer dessus.'
    ),
    (
        5, 'qcm',
        'Que calcule l''expression SUM(ca_mois) OVER (ORDER BY mois) sur une série mensuelle ?',
        jsonb_build_array('A) La moyenne mensuelle', 'B) Le cumul progressif (running total) du CA mois après mois', 'C) Uniquement le premier mois', 'D) Le nombre de mois'),
        'B', 'debutant', 'Cumuls progressifs',
        'Ajouter ORDER BY dans SUM(...) OVER (...) transforme le total global en somme cumulée progressive.'
    ),
    (
        6, 'mini_challenge',
        'Quelle expression calcule la part en % de chaque client dans le chiffre d''affaires de son propre segment ?',
        jsonb_build_array('A) (ca_client * 100.0) / SUM(ca_client) OVER (PARTITION BY segment)', 'B) (ca_client * 100.0) / COUNT(*) GROUP BY segment', 'C) LAG(ca_client) / segment', 'D) RANK() OVER (ORDER BY segment)'),
        'A', 'avance', 'Part de marché OVER',
        'SUM(ca_client) OVER (PARTITION BY segment) donne le total du segment sur chaque ligne client sans perdre le détail.'
    )
)
INSERT INTO public.quiz_questions (
    module_id, order_index, question_type, question, options, answer, difficulty, skill, explanation, is_active, is_final_test
)
SELECT
    tm.id, s.order_index, s.question_type, s.question, s.options, s.answer,
    s.difficulty, s.skill, s.explanation, TRUE, FALSE
FROM target_module tm
CROSS JOIN seed s
ON CONFLICT (module_id, order_index) DO UPDATE SET
    question_type = EXCLUDED.question_type,
    question = EXCLUDED.question,
    options = EXCLUDED.options,
    answer = EXCLUDED.answer,
    difficulty = EXCLUDED.difficulty,
    skill = EXCLUDED.skill,
    explanation = EXCLUDED.explanation,
    is_active = TRUE,
    is_final_test = FALSE;


-- ============================================================================
-- PARTIE 3 — MODULE 8 : VUES ET VUES MATÉRIALISÉES (order_index = 8)
-- ============================================================================

WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 8
),
lesson_updates(slug, title, summary, order_index, estimated_minutes, objectives, content_md, validation_prompt) AS (
    VALUES
    (
        'creer-vues',
        'Créer des vues analytiques',
        'Industrialiser tes meilleures requêtes en vues SQL réutilisables (CREATE OR REPLACE VIEW) servant de contrat de données propre, sécurisé et stable pour toute l''équipe et Power BI.',
        0,
        50,
        '["Comprendre la différence entre une CTE (éphémère) et une Vue (enregistrée dans la base)", "Créer une vue analytique propre v_ventes_enrichies avec colonnes et types explicites", "Protéger les données sensibles (ex. masquer les emails clients) grâce à une couche de vues dédiée", "Éviter SELECT * dans une vue durable pour garantir la stabilité des rapports en aval"]'::jsonb,
        $m8l0$# Créer des vues analytiques

## 1. Mise en situation : arrêter de copier-coller les mêmes 4 jointures 20 fois par semaine

Tu viens d'écrire une superbe requête qui relie `ventes`, `produits`, `clients` et `regions`, calcule `chiffre_affaires`, `marge` et `mois_vente`, et garantit 120 lignes sans erreur.

Mais demain :
- un collègue veut le CA par région,
- le marketing veut les ventes par canal,
- Power BI a besoin d'une source propre et fiable sans exposer les emails personnels des clients.

Si chacun réécrit les 4 jointures de son côté, quelqu'un finira par oublier un filtre ou inverser une formule de marge, et **deux tableaux de bord afficheront deux chiffres différents pour le même mois** !

La solution industrielle en PostgreSQL : **encapsuler cette logique officielle dans une Vue (`CREATE VIEW`)**.

---

## 2. Qu'est-ce qu'une Vue SQL exactement ?

Une **vue standard** (`VIEW`) est **une requête `SELECT` enregistrée sous un nom dans la base**, que tout le monde peut ensuite interroger exactement comme une vraie table (`SELECT * FROM v_ventes_enrichies;`).

- **Elle ne duplique pas les données** sur le disque (zéro stockage supplémentaire).
- **Elle est toujours 100 % fraîche** : dès qu'une nouvelle vente arrive dans `ventes`, la vue la reflète instantanément à la milliseconde.
- **Elle agit comme un contrat de données** (*Data Contract*) et une **barrière de sécurité** : tu n'exposes que les colonnes utiles au reporting (pas d'`email`, pas de données confidentielles).

---

## 3. Créer la vue officielle `v_ventes_enrichies` de notre formation

Voici une vue de qualité production — remarque les **colonnes explicites** (zéro `SELECT *` !), l'absence de la colonne personnelle `c.email`, et la présence de `mois_vente` prêt pour les graphiques :

```sql
CREATE OR REPLACE VIEW v_ventes_enrichies AS
SELECT
    v.id_vente,
    v.date_vente,
    DATE_TRUNC('month', v.date_vente) AS mois_vente,
    v.canal,
    v.quantite,
    p.code_produit,
    p.produit,
    p.categorie,
    p.prix_unitaire,
    p.cout_unitaire,
    (v.quantite * p.prix_unitaire) AS chiffre_affaires,
    (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge,
    c.code_client,
    c.client,
    c.segment,
    r.code_region,
    r.region,
    r.responsable
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
INNER JOIN clients c  ON c.code_client  = v.code_client
INNER JOIN regions r  ON r.code_region  = c.code_region;
```

### Regarde comme toutes tes analyses deviennent instantanées ensuite !

Au lieu d'écrire 18 lignes de jointures à chaque fois, toute l'équipe écrit désormais **5 lignes** :

```sql
SELECT
    region,
    COUNT(*) AS nb_ventes,
    SUM(chiffre_affaires) AS ca_total,
    SUM(marge) AS marge_totale
FROM v_ventes_enrichies
GROUP BY region
ORDER BY ca_total DESC;
```

---

## 4. Pourquoi `SELECT *` est strictement interdit dans une vue durable

En PostgreSQL, lorsque tu crées une vue avec `SELECT * FROM clients`, PostgreSQL fige la liste des colonnes **au moment du `CREATE VIEW`**.
- Si plus tard un développeur ajoute une colonne `mot_de_passe_hash` ou `telephone_prive`, ou renomme une colonne, la vue devient incohérente ou expose accidentellement des données sensibles lors d'une recréation.
- De plus, `CREATE OR REPLACE VIEW` autorise d'**ajouter de nouvelles colonnes à la fin**, mais interdit de renommer ou changer le type d'une colonne existante (pour ne pas casser Power BI ou les requêtes dépendantes — il faut alors `DROP VIEW` volontairement).

---

## 5. Mini auto-vérification (teste-toi avant la Leçon 2)

1. **Question** : Une vue standard (`CREATE VIEW`) stocke-t-elle une copie physique des données sur le disque ?
   - **Réponse** : Non ! Elle ne stocke que la définition SQL de la requête et recalcule des données toujours à jour à chaque lecture.
2. **Question** : Quel avantage de gouvernance/sécurité apporte une vue exposée à Power BI ?
   - **Réponse** : Elle définit une source unique de vérité (formules de CA et marge unifiées) et masque les colonnes sensibles (comme `email`) tout en garantissant des noms de colonnes stables.
3. **Question** : Quelle commande permet de supprimer proprement une vue qui n'est plus utile ?
   - **Réponse** : `DROP VIEW IF EXISTS nom_vue;`$m8l0$,
        'Pourquoi une vue analytique ne doit-elle jamais utiliser SELECT *, et quelle différence existe entre une CTE et une vue standard ?'
    ),
    (
        'vues-materialisees',
        'Utiliser les vues matérialisées',
        'Arbitrer entre fraîcheur temps réel et vitesse de lecture grâce aux vues matérialisées PostgreSQL (CREATE MATERIALIZED VIEW, indexation, REFRESH MATERIALIZED VIEW CONCURRENTLY).',
        1,
        55,
        '["Comparer précisément une Vue standard et une Vue matérialisée (stockage, fraîcheur, vitesse, indexation)", "Créer une vue matérialisée de synthèse mensuelle prête pour le reporting haute vitesse", "Actualiser proprement les données avec REFRESH MATERIALIZED VIEW et comprendre l''option CONCURRENTLY", "Définir une stratégie d''actualisation réaliste en entreprise (cron, dbt, Airflow)"]'::jsonb,
        $m8l1$# Utiliser les vues matérialisées

## 1. Le problème de performance dans la vraie vie

Sur notre base pédagogique de 120 ventes, une vue standard `v_ventes_enrichies` répond en **2 millisecondes**.

Maintenant imagine que tu travailles dans une grande banque, une télécom ou un e-commerce avec **40 millions de transactions** :
- Chaque fois qu'un directeur ouvre son tableau de bord Power BI, la vue standard relance 4 jointures + un gros `GROUP BY` sur 40 millions de lignes → **18 secondes d'attente par clic** !
- Si 50 managers ouvrent le rapport lundi à 9 h, le serveur PostgreSQL s'écroule.

C'est exactement pour résoudre ce problème que PostgreSQL propose les **Vues Matérialisées (`MATERIALIZED VIEW`)**.

---

## 2. Vue standard vs Vue matérialisée : le comparatif décisif

| Critère | Vue standard (`CREATE VIEW`) | Vue matérialisée (`CREATE MATERIALIZED VIEW`) |
|---|---|---|
| **Stockage disque** | Aucun (juste la requête SQL) | **Oui** (stocke physiquement le résultat pré-calculé) |
| **Fraîcheur des données** | **Temps réel** (instantanée) | **Photo figée** au moment du dernier `REFRESH` |
| **Vitesse de lecture** | Recalculée à chaque `SELECT` | **Ultra-rapide** (quelques millisecondes même sur 50 M lignes) |
| **Peut recevoir des index ?** | Non | **Oui !** (`CREATE INDEX` / `CREATE UNIQUE INDEX`) |
| **Quand l'utiliser ?** | Données temps réel, petits/moyens volumes, filtrage sécurité | **Dashboards lourds, synthèses mensuelles/journalières, KPI direction** |

---

## 3. Créer, indexer et rafraîchir une vue matérialisée en PostgreSQL

### Étape 1 : Créer la synthèse mensuelle matérialisée

```sql
CREATE MATERIALIZED VIEW mv_synthese_mensuelle_region AS
SELECT
    DATE_TRUNC('month', v.date_vente)::date AS mois,
    r.code_region,
    r.region,
    r.responsable,
    COUNT(*) AS nb_ventes,
    COUNT(DISTINCT v.code_client) AS clients_actifs,
    SUM(v.quantite) AS qte_totale,
    SUM(v.quantite * p.prix_unitaire) AS ca_total,
    SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge_totale
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
INNER JOIN clients c  ON c.code_client  = v.code_client
INNER JOIN regions r  ON r.code_region  = c.code_region
GROUP BY
    DATE_TRUNC('month', v.date_vente)::date,
    r.code_region,
    r.region,
    r.responsable
WITH DATA;
```

Extrait réel des résultats pré-calculés (`16` lignes au total : `4 mois × 4 régions`) :

| mois | region | nb_ventes | qte_totale | ca_total | marge_totale |
|---|---|---:|---:|---:|---:|
| 2026-01-01 | Dakar | 8 | 23 | 6 720 000 | 1 857 000 |
| 2026-01-01 | Kaolack | 8 | 21 | 6 265 000 | 1 758 000 |
| 2026-01-01 | Saint-Louis | 8 | 24 | 7 350 000 | 1 982 000 |
| 2026-01-01 | Thiès | 7 | 24 | 7 385 000 | 1 977 000 |

### Étape 2 : Créer un index unique (indispensable pour les rafraîchissements sans blocage !)

```sql
CREATE UNIQUE INDEX idx_mv_synthese_mois_region
    ON mv_synthese_mensuelle_region (mois, code_region);
```

### Étape 3 : Actualiser les données (`REFRESH`)

```sql
-- Actualisation standard (bloque brièvement les lectures pendant le recalcul)
REFRESH MATERIALIZED VIEW mv_synthese_mensuelle_region;

-- Actualisation PRO sans bloquer Power BI ni les utilisateurs (exige un UNIQUE INDEX !)
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_synthese_mensuelle_region;
```

---

## 4. Choisir et documenter sa stratégie d'actualisation

Une vue matérialisée **ne se met jamais à jour toute seule**. Un Data Analyst pro documente toujours **3 informations** avant de la livrer :
1. **Fréquence de `REFRESH`** : toutes les nuits à 02 h 00 (reporting journalier), toutes les heures (suivi opérationnel), ou après chaque chargement ETL (Airflow / dbt / cron).
2. **Mode utilisé** : `CONCURRENTLY` dès que des dashboards sont consultés en journée.
3. **Tolérance de fraîcheur acceptée par le métier** : *« Les chiffres du tableau de bord direction sont mis à jour chaque matin à 06 h 00 (J-1). »*

---

## 5. Mini auto-vérification (teste-toi avant la pratique)

1. **Question** : Quel est le compromis fondamental d'une vue matérialisée par rapport à une vue standard ?
   - **Réponse** : On gagne une vitesse de lecture spectaculaire (résultat stocké + indexable), en échange d'une **fraîcheur différée** (données à jour uniquement au dernier `REFRESH`).
2. **Question** : Quelle condition est obligatoire en PostgreSQL pour exécuter `REFRESH MATERIALIZED VIEW CONCURRENTLY` ?
   - **Réponse** : La vue matérialisée doit posséder au moins un **`UNIQUE INDEX`** couvrant toutes ses lignes (sans clause `WHERE`).
3. **Question** : Si un client vient d'acheter il y a 5 secondes et que l'écran doit afficher son statut en temps réel, choisis-tu une vue standard ou matérialisée ?
   - **Réponse** : Une **vue standard** (ou une requête indexée directe), car une vue matérialisée n'est pas temps réel.

---

## 6. Checklist pro du Module 8

- Mes vues listent explicitement leurs colonnes (zéro `SELECT *`) et masquent les données personnelles inutiles.
- Le grain de chaque vue est documenté (`1 ligne par vente` ou `1 ligne par mois × région`).
- Mes vues matérialisées disposent d'un `UNIQUE INDEX` et d'une stratégie de `REFRESH` planifiée.$m8l1$,
        'Quel compromis existe entre une vue standard et une vue matérialisée, et quelle condition exige REFRESH MATERIALIZED VIEW CONCURRENTLY en PostgreSQL ?'
    )
)
INSERT INTO public.lessons (
    module_id, slug, title, summary, order_index, lesson_type,
    estimated_minutes, objectives, content_md, source_refs, validation_prompt, is_published
)
SELECT
    tm.module_id, lu.slug, lu.title, lu.summary, lu.order_index, 'lesson',
    lu.estimated_minutes, lu.objectives, lu.content_md,
    '["KORYXA SQL Data Analyst", "PostgreSQL 16+"]'::jsonb,
    lu.validation_prompt, TRUE
FROM lesson_updates lu
CROSS JOIN target_module tm
ON CONFLICT (module_id, slug) DO UPDATE SET
    title = EXCLUDED.title,
    summary = EXCLUDED.summary,
    order_index = EXCLUDED.order_index,
    estimated_minutes = EXCLUDED.estimated_minutes,
    objectives = EXCLUDED.objectives,
    content_md = EXCLUDED.content_md,
    source_refs = EXCLUDED.source_refs,
    validation_prompt = EXCLUDED.validation_prompt,
    is_published = TRUE;

-- Exercice guidé enrichi du Module 8
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 8
)
UPDATE public.exercises e
SET
    brief_md = $ex8$Construis la **couche de vues analytiques** prête pour le reporting directement dans le **Laboratoire SQL interactif** ci-dessous (et teste aussi `REFRESH MATERIALIZED VIEW` dans ton pgAdmin local) :

1. **Créer la vue détaillée `v_ventes_enrichies`** : expose explicitement les dimensions (`id_vente`, `date_vente`, `mois_vente`, `canal`, `produit`, `categorie`, `client`, `segment`, `region`, `responsable`) et les mesures (`quantite`, `chiffre_affaires`, `marge`) **sans exposer `c.email`**, puis vérifie qu'elle retourne exactement **120 lignes**.
2. **Interroger la vue en 5 lignes** : utilise `v_ventes_enrichies` pour afficher le CA et la marge par `region` et par `categorie`.
3. **Créer la synthèse mensuelle (`mv_synthese_mensuelle_region`)** : agrège par `(mois, code_region, region, responsable)` avec `nb_ventes`, `clients_actifs`, `qte_totale`, `ca_total` et `marge_totale`, puis contrôle que la somme des `16` lignes retombe exactement sur **`109 200 000 FCFA`**.
4. **Rédiger la commande d'indexation & d'actualisation PostgreSQL** : écris le `CREATE UNIQUE INDEX` sur `(mois, code_region)` et la commande `REFRESH MATERIALIZED VIEW CONCURRENTLY`.$ex8$,
    expected_result_md = $exp8$- **Mission 1** : vue `v_ventes_enrichies` créée sans `SELECT *` ni `email`, retournant exactement **`120` lignes**.
- **Mission 2** : requêtes KPI simplifiées en 5 lignes interrogeant directement la vue.
- **Mission 3** : synthèse mensuelle de **`16` lignes** (`4 mois × 4 régions`) dont le `SUM(ca_total)` égale exactement **`109 200 000 FCFA`**.
- **Mission 4** : index unique sur `(mois, code_region)` + commande `REFRESH MATERIALIZED VIEW CONCURRENTLY` prêts pour PostgreSQL.$exp8$,
    hints = '["Liste toujours tes colonnes explicitement dans CREATE OR REPLACE VIEW (n''inclus pas c.email).", "Dans le Labo navigateur, tu peux enchaîner CREATE OR REPLACE VIEW ...; suivi de SELECT * FROM v_ventes_enrichies LIMIT 10; dans le même bloc.", "Pour vérifier l''intégrité de ta synthèse mensuelle : SELECT COUNT(*) AS nb_lignes, SUM(ca_total) AS total_ca FROM mv_synthese_mensuelle_region;.", "En PostgreSQL, REFRESH MATERIALIZED VIEW CONCURRENTLY nécessite un CREATE UNIQUE INDEX sur la clé du grain (mois, code_region)."]'::jsonb,
    solution_md = $sol8$-- 1. Vue détaillée sans données personnelles
CREATE OR REPLACE VIEW v_ventes_enrichies AS
SELECT
    v.id_vente,
    v.date_vente,
    DATE_TRUNC('month', v.date_vente) AS mois_vente,
    v.canal,
    v.quantite,
    p.code_produit,
    p.produit,
    p.categorie,
    (v.quantite * p.prix_unitaire) AS chiffre_affaires,
    (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge,
    c.code_client,
    c.client,
    c.segment,
    r.code_region,
    r.region,
    r.responsable
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
INNER JOIN clients c  ON c.code_client  = v.code_client
INNER JOIN regions r  ON r.code_region  = c.code_region;

-- Contrôle : 120 lignes
SELECT COUNT(*) AS nb_lignes, SUM(chiffre_affaires) AS ca_total FROM v_ventes_enrichies;

-- 2. Requête reporting ultra-courte depuis la vue
SELECT region, categorie, COUNT(*) AS nb_ventes, SUM(chiffre_affaires) AS ca_total, SUM(marge) AS marge_totale
FROM v_ventes_enrichies
GROUP BY region, categorie
ORDER BY region, ca_total DESC;

-- 3 & 4. Vue matérialisée mensuelle + index unique + refresh (PostgreSQL)
CREATE MATERIALIZED VIEW mv_synthese_mensuelle_region AS
SELECT
    DATE_TRUNC('month', v.date_vente) AS mois,
    r.code_region,
    r.region,
    r.responsable,
    COUNT(*) AS nb_ventes,
    COUNT(DISTINCT v.code_client) AS clients_actifs,
    SUM(v.quantite) AS qte_totale,
    SUM(v.quantite * p.prix_unitaire) AS ca_total,
    SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge_totale
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
INNER JOIN clients c  ON c.code_client  = v.code_client
INNER JOIN regions r  ON r.code_region  = c.code_region
GROUP BY DATE_TRUNC('month', v.date_vente), r.code_region, r.region, r.responsable;

-- Index unique & actualisation sans blocage (PostgreSQL)
-- CREATE UNIQUE INDEX idx_mv_synthese_mois_region ON mv_synthese_mensuelle_region (mois, code_region);
-- REFRESH MATERIALIZED VIEW CONCURRENTLY mv_synthese_mensuelle_region;$sol8$,
    is_published = TRUE
FROM target_module tm
WHERE e.course_id = tm.course_id
  AND e.module_id = tm.module_id
  AND e.slug = 'vues-reporting';

-- Ressource théorique enrichie du Module 8
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 8
)
UPDATE public.theory_resources r
SET
    summary = 'Aide-mémoire complet CREATE OR REPLACE VIEW, CREATE MATERIALIZED VIEW, indexation et REFRESH CONCURRENTLY.',
    content_md = $res8$### Aide-mémoire rapide du Module 8

- **Vue standard** (`CREATE OR REPLACE VIEW`) : toujours fraîche, 0 stockage, masque les données sensibles, **jamais de `SELECT *`**.
- **Vue matérialisée** (`CREATE MATERIALIZED VIEW`) : résultat stocké et indexable, lecture ultra-rapide, fraîcheur = dernier `REFRESH`.
- **Rafraîchissement sans blocage** : créer un `UNIQUE INDEX` sur la clé de grain, puis exécuter `REFRESH MATERIALIZED VIEW CONCURRENTLY nom_vue;`.

### Documentation officielle PostgreSQL

- [CREATE VIEW — Référence officielle](https://www.postgresql.org/docs/current/sql-createview.html)
- [CREATE MATERIALIZED VIEW & REFRESH](https://www.postgresql.org/docs/current/sql-creatematerializedview.html)$res8$,
    is_published = TRUE
FROM target_module tm
WHERE r.course_id = tm.course_id
  AND r.module_id = tm.module_id
  AND r.slug = 'postgresql-create-view';

-- QCM enrichi du Module 8 (6 questions équilibrées A/B/C/D, is_active = TRUE)
WITH target_module AS (
    SELECT m.id
    FROM public.modules m
    JOIN public.courses c ON c.id = m.course_id
    WHERE c.slug = 'sql-data-analyst' AND m.order_index = 8
),
seed(order_index, question_type, question, options, answer, difficulty, skill, explanation) AS (
    VALUES
    (
        1, 'qcm',
        'Quelle commande crée ou met à jour une vue standard en PostgreSQL ?',
        jsonb_build_array('A) CREATE INDEX', 'B) CREATE OR REPLACE VIEW', 'C) CREATE ROLE', 'D) ALTER TABLE'),
        'B', 'debutant', 'Vues standard',
        'CREATE OR REPLACE VIEW définit ou met à jour la requête SQL encapsulée par une vue.'
    ),
    (
        2, 'true_false',
        'Une vue matérialisée stocke physiquement son résultat sur le disque et se met à jour automatiquement à chaque nouvelle vente.',
        jsonb_build_array('A) Vrai', 'B) Faux : elle stocke son résultat, mais exige un REFRESH MATERIALIZED VIEW pour se mettre à jour', 'C) Faux : elle ne stocke jamais rien', 'D) Vrai uniquement si elle a un index'),
        'B', 'debutant', 'Vues matérialisées',
        'Une vue matérialisée persiste le résultat calculé mais reste figée jusqu''au prochain REFRESH MATERIALIZED VIEW.'
    ),
    (
        3, 'comprehension',
        'Pourquoi évite-t-on SELECT * dans une vue analytique destinée à Power BI ou à une équipe ?',
        jsonb_build_array('A) SELECT * interdit les filtres WHERE', 'B) SELECT * supprime les index de la table source', 'C) Le contrat de colonnes devient instable et risque d''exposer des colonnes sensibles', 'D) PostgreSQL rejette toujours SELECT * dans les vues'),
        'C', 'intermediaire', 'Contrat de données',
        'Lister explicitement les colonnes stabilise le schéma exposé aux dashboards et empêche toute fuite de colonnes sensibles.'
    ),
    (
        4, 'qcm',
        'Quelle commande actualise les données d''une vue matérialisée sans bloquer les utilisateurs qui la lisent ?',
        jsonb_build_array('A) REFRESH MATERIALIZED VIEW CONCURRENTLY nom_vue', 'B) UPDATE VIEW nom_vue', 'C) RELOAD TABLE nom_vue', 'D) RESET MATERIALIZED VIEW nom_vue'),
        'A', 'intermediaire', 'Actualisation sans blocage',
        'REFRESH MATERIALIZED VIEW CONCURRENTLY recalcule la vue en arrière-plan sans bloquer les lectures (à condition d''avoir un UNIQUE INDEX).'
    ),
    (
        5, 'comprehension',
        'Quelle condition est obligatoire en PostgreSQL pour pouvoir exécuter REFRESH MATERIALIZED VIEW CONCURRENTLY ?',
        jsonb_build_array('A) La vue doit contenir moins de 1000 lignes', 'B) La vue doit utiliser SELECT *', 'C) La vue ne doit contenir aucun GROUP BY', 'D) La vue matérialisée doit posséder un index unique (CREATE UNIQUE INDEX)'),
        'D', 'avance', 'Index sur vue matérialisée',
        'PostgreSQL a besoin d''un index unique pour identifier précisément quelles lignes ont changé pendant le rafraîchissement concurrent.'
    ),
    (
        6, 'mini_challenge',
        'Un dashboard direction agrège 30 millions de lignes et accepte une mise à jour nocturne (J-1). Quel objet PostgreSQL est le plus adapté ?',
        jsonb_build_array('A) Une CTE récursive', 'B) Une vue matérialisée indexée actualisée chaque nuit', 'C) Un simple fichier CSV sur le bureau', 'D) Une vue standard sans index'),
        'B', 'avance', 'Architecture reporting',
        'La vue matérialisée pré-calculée + indexée offre une lecture quasi instantanée tout en respectant le besoin métier J-1.'
    )
)
INSERT INTO public.quiz_questions (
    module_id, order_index, question_type, question, options, answer, difficulty, skill, explanation, is_active, is_final_test
)
SELECT
    tm.id, s.order_index, s.question_type, s.question, s.options, s.answer,
    s.difficulty, s.skill, s.explanation, TRUE, FALSE
FROM target_module tm
CROSS JOIN seed s
ON CONFLICT (module_id, order_index) DO UPDATE SET
    question_type = EXCLUDED.question_type,
    question = EXCLUDED.question,
    options = EXCLUDED.options,
    answer = EXCLUDED.answer,
    difficulty = EXCLUDED.difficulty,
    skill = EXCLUDED.skill,
    explanation = EXCLUDED.explanation,
    is_active = TRUE,
    is_final_test = FALSE;

-- ============================================================================
-- VÉRIFICATION FINALE DES MODULES 6, 7 ET 8
-- ============================================================================
SELECT
    m.order_index AS mod,
    l.order_index AS lecon,
    l.slug,
    l.title,
    LENGTH(l.content_md) AS chars_count,
    l.is_published
FROM public.lessons l
JOIN public.modules m ON m.id = l.module_id
JOIN public.courses c ON c.id = m.course_id
WHERE c.slug = 'sql-data-analyst' AND m.order_index IN (6, 7, 8)
ORDER BY m.order_index, l.order_index;
