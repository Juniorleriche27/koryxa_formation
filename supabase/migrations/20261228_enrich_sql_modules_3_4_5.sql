-- ============================================================================
-- KORYXA FORMATION — SQL DATA ANALYST (POSTGRESQL)
-- Enrichissement approfondi des MODULES 3, 4 et 5 (qualité formateur senior)
--   • Module 3 (order_index = 3) : Agréger les données (COUNT, SUM, AVG, GROUP BY, HAVING, FILTER)
--   • Module 4 (order_index = 4) : Relier les tables avec les jointures (INNER, LEFT, cardinalité, anti-jointure)
--   • Module 5 (order_index = 5) : Utiliser les sous-requêtes (scalaires, IN, dérivées, EXISTS / NOT EXISTS)
-- À exécuter dans le SQL Editor Supabase (idempotent, conserve is_published = TRUE)
-- ============================================================================

-- ============================================================================
-- PARTIE 1 — MODULE 3 : AGRÉGER LES DONNÉES (order_index = 3)
-- ============================================================================

WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 3
),
lesson_updates(slug, title, summary, order_index, estimated_minutes, objectives, content_md, validation_prompt) AS (
    VALUES
    (
        'agregations-sql',
        'Calculer des agrégats',
        'Résumer des milliers de transactions en KPI fiables avec COUNT(*), COUNT(colonne), COUNT(DISTINCT ...), SUM, AVG, MIN et MAX tout en évitant les pièges des valeurs NULL et des moyennes non pondérées.',
        0,
        50,
        '["Distinguer précisément COUNT(*), COUNT(colonne) et COUNT(DISTINCT colonne)", "Calculer des indicateurs globaux fiables avec SUM, AVG, MIN et MAX sur formation_sql", "Comprendre comment chaque fonction d''agrégation traite les valeurs NULL", "Éviter le piège classique de la moyenne de moyennes et calculer un taux global pondéré"]'::jsonb,
        $m3l0$# Calculer des agrégats

## 1. Mise en situation : résumer 120 transactions en 1 ligne de décision

Dans les Modules 1 et 2, chaque ligne de résultat correspondait encore à **une vente** ou **un client**. C'est utile pour inspecter le détail, mais un comité de direction commence toujours par une question de **synthèse** :

- *« Quel est notre chiffre d'affaires total sur la période ? »*
- *« Combien de clients uniques ont réellement acheté ? »*
- *« Quel est notre panier moyen, notre plus petite vente et notre plus grosse vente ? »*

En SQL, les **fonctions d'agrégation** prennent un ensemble de lignes (120 ventes, 100 000 ventes ou 50 millions de ventes) et le **compressent en une seule valeur résumée**.

---

## 2. Les 5 fonctions d'agrégation indispensables

| Fonction | Ce qu'elle calcule | Comportement face à `NULL` | Exemple sur `formation_sql` |
|---|---|---|---|
| `COUNT(*)` | Nombre total de **lignes** | Compte **toutes** les lignes, même avec des `NULL` | `COUNT(*) AS nb_ventes` |
| `COUNT(col)` | Nombre de valeurs **non nulles** | **Ignore** les `NULL` | `COUNT(email) AS clients_avec_email` |
| `COUNT(DISTINCT col)` | Nombre de valeurs **uniques** non nulles | **Ignore** les `NULL` et les doublons | `COUNT(DISTINCT code_client) AS clients_actifs` |
| `SUM(col)` | Somme des valeurs numériques | **Ignore** les `NULL` (renvoie `NULL` si 0 ligne) | `SUM(quantite) AS qte_totale` |
| `AVG(col)` | Moyenne arithmétique (`SUM / COUNT(col)`) | **Ignore** les `NULL` au numérateur **et** au dénominateur | `ROUND(AVG(prix_unitaire), 0)` |
| `MIN(col)` / `MAX(col)` | Plus petite / plus grande valeur (nombre, date ou texte) | **Ignore** les `NULL` | `MIN(date_vente)`, `MAX(date_vente)` |

---

## 3. Tableau de bord global réel de notre entreprise (`formation_sql`)

Voici la requête de synthèse exécutive que tout Data Analyst sait écrire dès son premier jour :

```sql
SELECT
    COUNT(*) AS nb_ventes,
    COUNT(DISTINCT v.code_client) AS clients_actifs,
    SUM(v.quantite) AS qte_totale,
    SUM(v.quantite * p.prix_unitaire) AS ca_total,
    SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge_totale,
    ROUND(
        (SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) * 100.0)
        / NULLIF(SUM(v.quantite * p.prix_unitaire), 0),
        1
    ) AS taux_marge_global_pct,
    ROUND(AVG(v.quantite * p.prix_unitaire), 0) AS panier_moyen,
    MIN(v.quantite * p.prix_unitaire) AS plus_petite_vente,
    MAX(v.quantite * p.prix_unitaire) AS plus_grosse_vente
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit;
```

Résultat exact sur notre base réelle (1 seule ligne ultra-riche) :

| nb_ventes | clients_actifs | qte_totale | ca_total | marge_totale | taux_marge_global_pct | panier_moyen | plus_petite_vente | plus_grosse_vente |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 120 | 40 | 360 | 109 200 000 | 29 880 000 | 27.4 | 910 000 | 175 000 | 2 625 000 |

### Comment lire ce résultat en 5 secondes devant un manager
- **120 ventes** réalisées auprès de **40 clients distincts** (soit une moyenne de `120 / 40 = 3` commandes par client).
- **360 articles** vendus pour **109,2 M FCFA de chiffre d'affaires** et **29,88 M FCFA de marge nette** (**27,4 %** de taux de marge global).
- Un panier moyen de **910 000 FCFA**, avec des transactions allant de **175 000 FCFA** (`1 × Bureau Compact`) à **2 625 000 FCFA** (`5 × Laptop Pro 14`).

---

## 4. Les 3 pièges classiques qui faussent les KPI en entreprise

### Piège n°1 : Confondre `COUNT(*)`, `COUNT(colonne)` et `COUNT(DISTINCT colonne)`

Imagine une table `ventes` de 120 lignes où 40 clients ont chacun acheté 3 fois :
- `COUNT(*)` renvoie **`120`** (le nombre de transactions).
- `COUNT(code_client)` renvoie aussi **`120`** (car chaque vente a un client non nul — ça **ne compte PAS** les clients uniques !).
- `COUNT(DISTINCT code_client)` renvoie **`40`** (le vrai nombre de clients actifs).

Et pour un audit qualité rapide d'une colonne `email` :
```sql
SELECT
    COUNT(*) AS total_clients,
    COUNT(email) AS clients_avec_email,
    COUNT(*) - COUNT(email) AS emails_manquants
FROM clients;
```
En une seule ligne, tu connais exactement le taux de complétude de la colonne `email` !

### Piège n°2 : Moyenner des pourcentages ou des moyennes (`AVG` non pondéré)

C'est une erreur qui coûte très cher en présentation financière. Regarde nos deux produits extrêmes :
- Supposons 1 vente de `Casque USB` à **35 000 FCFA** (taux de marge = **40,0 %**, marge = `14 000`).
- Et 10 ventes de `Laptop Pro 14` à **5 250 000 FCFA** (taux de marge = **26,7 %**, marge = `1 400 000`).

Si tu calcules `AVG(taux_marge_produit)`, SQL fait `(40.0 + 26.7) / 2 = 33.3 %` → **TOTALEMENT FAUX** !
Le **vrai** taux de marge global de l'entreprise est toujours **le rapport des sommes** :

```sql
-- VRAI taux de marge pondéré : SUM(marge) / SUM(CA)
ROUND((SUM(marge) * 100.0) / NULLIF(SUM(ca), 0), 1)
-- Ici : (1 414 000 / 5 285 000) * 100 = 26.8 % !
```

> **Règle d'or de Finance / BI** : un ratio global (taux de marge, taux de conversion, prix moyen vendu) se calcule **toujours** par **`SUM(numérateur) / SUM(dénominateur)`**, jamais par `AVG(ratio_ligne)`.

### Piège n°3 : `SUM` sur un filtre qui renvoie 0 ligne

Si une requête filtrée (`WHERE date_vente >= '2027-01-01'`) ne trouve aucune ligne :
- `COUNT(*)` renvoie **`0`**.
- `SUM(quantite)` renvoie **`NULL`** (pas `0` !).
Pense à entourer `COALESCE(SUM(...), 0)` si ton rapport attend `0` au lieu d'une cellule vide.

---

## 5. Mini auto-vérification (teste-toi avant la Leçon 2)

1. **Question** : Quelle différence exacte existe entre `COUNT(*)`, `COUNT(email)` et `COUNT(DISTINCT code_client)` ?
   - **Réponse** : `COUNT(*)` compte toutes les lignes (y compris les `NULL`), `COUNT(email)` compte uniquement les lignes où `email` n'est pas `NULL`, et `COUNT(DISTINCT code_client)` compte le nombre de clients uniques non nuls.
2. **Question** : Pourquoi ne faut-il pas calculer le taux de marge global de l'entreprise avec `AVG(taux_marge_ligne)` ?
   - **Réponse** : Parce que `AVG` donne le même poids à une petite vente de 35 000 FCFA qu'à une vente de 2 625 000 FCFA. Il faut toujours calculer `SUM(marge) * 100.0 / NULLIF(SUM(ca), 0)`.
3. **Question** : Que renvoie `SUM(quantite)` si la clause `WHERE` ne sélectionne aucune ligne ?
   - **Réponse** : `NULL` (d'où l'utilité de `COALESCE(SUM(quantite), 0)`).$m3l0$,
        'Explique la différence entre COUNT(*), COUNT(colonne) et COUNT(DISTINCT colonne), et pourquoi on calcule un taux de marge global avec SUM(marge)/SUM(CA) plutôt que AVG().'
    ),
    (
        'group-by-having',
        'Regrouper avec GROUP BY et HAVING',
        'Ventiler les KPI par segment, région ou mois avec GROUP BY, filtrer les groupes agrégés avec HAVING et bâtir des tableaux croisés dynamiques directement en SQL avec FILTER et CASE.',
        1,
        55,
        '["Comprendre la notion de grain (1 ligne par dimension) et la règle stricte du GROUP BY", "Distinguer clairement WHERE (filtre avant agrégation) et HAVING (filtre après agrégation)", "Trier et filtrer des KPI par segment, région ou produit", "Construire des agrégations conditionnelles (pivot SQL) avec FILTER (WHERE ...) et SUM(CASE WHEN ...)"]'::jsonb,
        $m3l1$# Regrouper avec GROUP BY et HAVING

## 1. Comprendre `GROUP BY` : définir le grain de ton tableau

Une agrégation globale renvoie **1 seule ligne** pour toute l'entreprise. Mais la direction veut comparer :
- le CA **par segment client** (`Particulier`, `Grand compte`, `PME`),
- le CA **par région** (`Dakar`, `Thiès`, `Saint-Louis`, `Kaolack`),
- le CA **par mois et par canal**.

C'est exactement ce que fait **`GROUP BY`** : PostgreSQL découpe la table en **paquets** (un paquet par valeur unique des colonnes du `GROUP BY`), puis applique `COUNT`, `SUM`, `AVG` **à l'intérieur de chaque paquet**.

### La règle absolue du `GROUP BY` (source de 90 % des erreurs SQL)

> **Chaque colonne présente dans le `SELECT` doit être SOIT à l'intérieur d'une fonction d'agrégation (`SUM`, `COUNT`, `AVG`, `MIN`, `MAX`), SOIT listée dans le `GROUP BY`.**

Si tu écris `SELECT c.segment, r.region, SUM(ca) ... GROUP BY c.segment;` sans mettre `r.region` dans le `GROUP BY`, PostgreSQL bloque immédiatement (`column "r.region" must appear in the GROUP BY clause`), car pour un seul segment il existe plusieurs régions et SQL ne peut pas deviner laquelle afficher !

---

## 2. Exemple concret : KPI commerciaux par segment client

```sql
SELECT
    c.segment,
    COUNT(*) AS nb_ventes,
    COUNT(DISTINCT v.code_client) AS clients_actifs,
    SUM(v.quantite) AS qte_totale,
    SUM(v.quantite * p.prix_unitaire) AS ca_total,
    ROUND(AVG(v.quantite * p.prix_unitaire), 0) AS panier_moyen
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
INNER JOIN clients c ON c.code_client = v.code_client
GROUP BY c.segment
ORDER BY ca_total DESC;
```

Résultat exact sur notre base `formation_sql` (grain = **1 ligne par segment**) :

| segment | nb_ventes | clients_actifs | qte_totale | ca_total | panier_moyen |
|---|---:|---:|---:|---:|---:|
| Particulier | 39 | 13 | 126 | 38 220 000 | 980 000 |
| Grand compte | 42 | 14 | 120 | 36 400 000 | 866 667 |
| PME | 39 | 13 | 114 | 34 580 000 | 886 667 |

Vérification express d'analyste : `38 220 000 + 36 400 000 + 34 580 000 = 109 200 000 FCFA` et `39 + 42 + 39 = 120 ventes`. **La somme des groupes retombe exactement sur le total global !**

---

## 3. `WHERE` vs `HAVING` : la différence qui tombe à tous les entretiens

Reprenons l'ordre réel d'exécution complet d'une requête SQL :

1. **`FROM` / `JOIN`** — Assemble les tables.
2. **`WHERE`** — Filtre **les lignes individuelles AVANT** de les regrouper.
3. **`GROUP BY`** — Regroupe les lignes survivantes par dimension.
4. **`HAVING`** — Filtre **les groupes APRÈS** calcul des agrégats (`SUM`, `COUNT`, `AVG`).
5. **`SELECT`** — Prépare les colonnes finales.
6. **`ORDER BY` / `LIMIT`** — Trie et limite le résultat.

### Démonstration immédiate sur nos données

**Question métier** : *« Donne-moi les segments dont le chiffre d'affaires total dépasse **35 000 000 FCFA** (en comptant uniquement les ventes des 4 premiers mois de 2026). »*

```sql
SELECT
    c.segment,
    COUNT(*) AS nb_ventes,
    SUM(v.quantite * p.prix_unitaire) AS ca_total
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
INNER JOIN clients c ON c.code_client = v.code_client
WHERE v.date_vente BETWEEN '2026-01-01' AND '2026-04-30'   -- filtre AVANT agrégation (ligne par ligne)
GROUP BY c.segment
HAVING SUM(v.quantite * p.prix_unitaire) > 35000000        -- filtre APRÈS agrégation (sur le groupe)
ORDER BY ca_total DESC;
```

Résultat exact : seuls **`Particulier`** (`38 220 000`) et **`Grand compte`** (`36 400 000`) passent le seuil. Le segment `PME` (`34 580 000`) est filtré par `HAVING`.

> **Piège classique** : si tu mets `WHERE SUM(v.quantite * p.prix_unitaire) > 35000000`, PostgreSQL renvoie une erreur (`aggregate functions are not allowed in WHERE`). Inversement, si tu veux filtrer `v.canal = 'En ligne'`, mets-le dans **`WHERE`** (pas dans `HAVING`) : filtrer tôt réduit le volume avant le calcul et rend la requête beaucoup plus rapide !

---

## 4. L'arme secrète du Data Analyst : les agrégations conditionnelles (pivot SQL)

Comment obtenir **en un seul tableau** le chiffre d'affaires de chaque région **éclaté en 3 colonnes** (`ca_boutique`, `ca_en_ligne`, `ca_partenaire`), exactement comme un tableau croisé dynamique Excel ?

PostgreSQL offre **deux syntaxes** ultra-puissantes :

### Méthode 1 : `SUM(CASE WHEN ... THEN ... ELSE 0 END)` (universelle sur tous les SQL)

```sql
SELECT
    r.region,
    SUM(CASE WHEN v.canal = 'Boutique'   THEN v.quantite * p.prix_unitaire ELSE 0 END) AS ca_boutique,
    SUM(CASE WHEN v.canal = 'En ligne'   THEN v.quantite * p.prix_unitaire ELSE 0 END) AS ca_en_ligne,
    SUM(CASE WHEN v.canal = 'Partenaire' THEN v.quantite * p.prix_unitaire ELSE 0 END) AS ca_partenaire,
    SUM(v.quantite * p.prix_unitaire) AS ca_total
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
INNER JOIN clients c ON c.code_client = v.code_client
INNER JOIN regions r ON r.code_region = c.code_region
GROUP BY r.region
ORDER BY r.region;
```

### Méthode 2 : La clause PostgreSQL `FILTER (WHERE ...)` (encore plus lisible !)

```sql
SELECT
    c.segment,
    COUNT(*) AS total_ventes,
    COUNT(*) FILTER (WHERE v.canal = 'Boutique') AS ventes_boutique,
    COUNT(*) FILTER (WHERE v.canal = 'En ligne') AS ventes_en_ligne,
    COUNT(*) FILTER (WHERE v.canal = 'Partenaire') AS ventes_partenaire,
    COALESCE(SUM(v.quantite * p.prix_unitaire) FILTER (WHERE v.canal = 'En ligne'), 0) AS ca_en_ligne
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
INNER JOIN clients c ON c.code_client = v.code_client
GROUP BY c.segment
ORDER BY c.segment;
```

Résultat du pivot par région :

| region | ca_boutique | ca_en_ligne | ca_partenaire | ca_total |
|---|---:|---:|---:|---:|
| Dakar | 15 750 000 | 6 300 000 | 5 250 000 | 27 300 000 |
| Kaolack | 15 750 000 | 6 300 000 | 5 250 000 | 27 300 000 |
| Saint-Louis | 15 750 000 | 6 300 000 | 5 250 000 | 27 300 000 |
| Thiès | 15 750 000 | 6 300 000 | 5 250 000 | 27 300 000 |

Regarde l'insight immédiat : dans chaque région, le canal **Boutique** pèse plus de **57 % du CA** (`15,75 M` sur `27,3 M`) parce que c'est par ce canal que se vendent les `Laptop Pro 14` !

---

## 5. Mini auto-vérification (teste-toi avant la pratique)

1. **Question** : Pourquoi `WHERE SUM(ca) > 35000000` provoque-t-il une erreur SQL ?
   - **Réponse** : Parce que `WHERE` s'exécute **avant** `GROUP BY`, donc avant que `SUM(ca)` ne soit calculé. Pour filtrer sur le résultat d'une agrégation, il faut utiliser `HAVING SUM(ca) > 35000000`.
2. **Question** : Si je veux le CA par `(region, canal)`, que dois-je mettre dans `GROUP BY` ?
   - **Réponse** : `GROUP BY r.region, v.canal` — toutes les colonnes non agrégées du `SELECT` doivent être dans le `GROUP BY`.
3. **Question** : À quoi sert `FILTER (WHERE ...)` en PostgreSQL ?
   - **Réponse** : À ne compter ou sommer que les lignes qui vérifient une condition précise, ce qui permet de créer plusieurs KPI conditionnels côte à côte en un seul passage sur la table.

---

## 6. Checklist pro du Module 3

- J'ai vérifié que la somme de mes groupes `GROUP BY` retombe exactement sur le total global (`109 200 000 FCFA` / `120 ventes`).
- J'ai mis mes filtres de lignes dans `WHERE` et mes filtres d'agrégats dans `HAVING`.
- J'ai utilisé `COUNT(DISTINCT code_client)` pour les clients uniques et `SUM(marge) / NULLIF(SUM(ca), 0)` pour le taux de marge global.$m3l1$,
        'Explique clairement la différence entre WHERE et HAVING, et montre comment produire le CA par canal en colonnes grâce à CASE ou FILTER.'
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

-- Exercice guidé enrichi du Module 3
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 3
)
UPDATE public.exercises e
SET
    brief_md = $ex3$Le comité de direction te demande un **rapport KPI agrégé** sur `formation_sql`. Réalise ces **4 analyses** directement dans le **Laboratoire SQL interactif** ci-dessous :

1. **Synthèse exécutive globale** : calcule en une seule ligne `nb_ventes`, `clients_actifs` (`COUNT(DISTINCT ...)`), `qte_totale`, `ca_total`, `marge_totale` et `taux_marge_global_pct` (pondéré !).
2. **Tableau KPI par région** : calcule pour chaque `region` (et son `responsable`) les 5 KPI (`nb_ventes`, `clients_actifs`, `qte_totale`, `ca_total`, `marge_totale`), triés par `ca_total DESC`.
3. **Filtrage de groupes avec `HAVING`** : calcule `nb_ventes`, `clients_actifs` et `ca_total` par `segment` client, et ne conserve avec `HAVING` que les segments dont le `ca_total` dépasse strictement `35 000 000`.
4. **Pivot SQL par canal** : affiche pour chaque `region` le CA `Boutique`, `En ligne`, `Partenaire` et le `ca_total` sur une même ligne grâce à `SUM(CASE WHEN ...)` ou `FILTER (WHERE ...)`.$ex3$,
    expected_result_md = $exp3$- **Mission 1** : `120` ventes, `40` clients actifs, `360` unités, **`109 200 000`** CA total, **`29 880 000`** marge totale, **`27.4 %`** de taux de marge global.
- **Mission 2** : 4 régions (`Dakar`, `Thiès`, `Saint-Louis`, `Kaolack`), chacune à `30` ventes, `10` clients actifs, `90` unités, `27 300 000` CA et `7 470 000` marge.
- **Mission 3** : exactement **2 segments** dépassent 35 M FCFA → `Particulier` (`38 220 000`) et `Grand compte` (`36 400 000`).
- **Mission 4** : pour chaque région, `Boutique = 15 750 000`, `En ligne = 6 300 000`, `Partenaire = 5 250 000`, `Total = 27 300 000`.$exp3$,
    hints = '["Pour les clients uniques, utilise toujours COUNT(DISTINCT v.code_client).", "Toute colonne non agrégée du SELECT (ex. r.region, r.responsable) doit figurer dans le GROUP BY.", "Pour filtrer un total agrégé (> 35000000), utilise HAVING après GROUP BY, jamais WHERE.", "Pour le pivot canal : SUM(CASE WHEN v.canal = ''Boutique'' THEN v.quantite * p.prix_unitaire ELSE 0 END) AS ca_boutique."]'::jsonb,
    solution_md = $sol3$-- 1. Synthèse globale
SELECT
    COUNT(*) AS nb_ventes,
    COUNT(DISTINCT v.code_client) AS clients_actifs,
    SUM(v.quantite) AS qte_totale,
    SUM(v.quantite * p.prix_unitaire) AS ca_total,
    SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge_totale,
    ROUND((SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) * 100.0) / NULLIF(SUM(v.quantite * p.prix_unitaire), 0), 1) AS taux_marge_global_pct
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit;

-- 2. KPI par région
SELECT
    r.region,
    r.responsable,
    COUNT(*) AS nb_ventes,
    COUNT(DISTINCT v.code_client) AS clients_actifs,
    SUM(v.quantite) AS qte_totale,
    SUM(v.quantite * p.prix_unitaire) AS ca_total,
    SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge_totale
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
INNER JOIN clients c ON c.code_client = v.code_client
INNER JOIN regions r ON r.code_region = c.code_region
GROUP BY r.region, r.responsable
ORDER BY ca_total DESC, r.region ASC;

-- 3. Segments > 35M FCFA avec HAVING
SELECT
    c.segment,
    COUNT(*) AS nb_ventes,
    COUNT(DISTINCT v.code_client) AS clients_actifs,
    SUM(v.quantite * p.prix_unitaire) AS ca_total
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
INNER JOIN clients c ON c.code_client = v.code_client
GROUP BY c.segment
HAVING SUM(v.quantite * p.prix_unitaire) > 35000000
ORDER BY ca_total DESC;

-- 4. Pivot CA par canal et par région
SELECT
    r.region,
    SUM(CASE WHEN v.canal = 'Boutique'   THEN v.quantite * p.prix_unitaire ELSE 0 END) AS ca_boutique,
    SUM(CASE WHEN v.canal = 'En ligne'   THEN v.quantite * p.prix_unitaire ELSE 0 END) AS ca_en_ligne,
    SUM(CASE WHEN v.canal = 'Partenaire' THEN v.quantite * p.prix_unitaire ELSE 0 END) AS ca_partenaire,
    SUM(v.quantite * p.prix_unitaire) AS ca_total
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
INNER JOIN clients c ON c.code_client = v.code_client
INNER JOIN regions r ON r.code_region = c.code_region
GROUP BY r.region
ORDER BY r.region;$sol3$,
    is_published = TRUE
FROM target_module tm
WHERE e.course_id = tm.course_id
  AND e.module_id = tm.module_id
  AND e.slug = 'kpi-par-region';

-- Ressource théorique enrichie du Module 3
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 3
)
UPDATE public.theory_resources r
SET
    summary = 'Aide-mémoire complet COUNT/SUM/AVG/MIN/MAX, GROUP BY, HAVING et agrégations conditionnelles FILTER/CASE.',
    content_md = $res3$### Aide-mémoire rapide du Module 3

- **`COUNT(*)`** compte toutes les lignes ; **`COUNT(col)`** ignore `NULL` ; **`COUNT(DISTINCT col)`** compte les valeurs uniques.
- **Taux global pondéré** : toujours `SUM(marge) * 100.0 / NULLIF(SUM(ca), 0)`, jamais `AVG(taux_ligne)`.
- **Ordre d'exécution** : `FROM/JOIN` → `WHERE` (lignes) → `GROUP BY` → `HAVING` (groupes) → `SELECT` → `ORDER BY`.
- **Pivot SQL** : `SUM(CASE WHEN cond THEN val ELSE 0 END)` ou `COUNT(*) FILTER (WHERE cond)` en PostgreSQL.

### Documentation officielle PostgreSQL

- [Fonctions d'agrégation PostgreSQL](https://www.postgresql.org/docs/current/functions-aggregate.html)
- [Clauses GROUP BY et HAVING](https://www.postgresql.org/docs/current/queries-table-expressions.html#QUERIES-GROUP)$res3$,
    is_published = TRUE
FROM target_module tm
WHERE r.course_id = tm.course_id
  AND r.module_id = tm.module_id
  AND r.slug = 'postgresql-aggregate';

-- QCM enrichi du Module 3 (6 questions équilibrées A/B/C/D, is_active = TRUE)
WITH target_module AS (
    SELECT m.id
    FROM public.modules m
    JOIN public.courses c ON c.id = m.course_id
    WHERE c.slug = 'sql-data-analyst' AND m.order_index = 3
),
seed(order_index, question_type, question, options, answer, difficulty, skill, explanation) AS (
    VALUES
    (
        1, 'qcm',
        'Quelle expression compte correctement le nombre de clients uniques ayant acheté dans la table ventes ?',
        jsonb_build_array('A) COUNT(code_client)', 'B) SUM(code_client)', 'C) COUNT(DISTINCT code_client)', 'D) MAX(code_client)'),
        'C', 'debutant', 'Fonctions COUNT',
        'COUNT(code_client) compte toutes les lignes de vente non nulles (120) ; COUNT(DISTINCT code_client) compte les clients uniques (40).'
    ),
    (
        2, 'comprehension',
        'Pourquoi la clause HAVING existe-t-elle en plus de WHERE ?',
        jsonb_build_array('A) HAVING sert uniquement à trier les lignes', 'B) HAVING filtre les groupes après calcul de GROUP BY et des agrégats', 'C) HAVING remplace ORDER BY', 'D) HAVING s''exécute avant FROM'),
        'B', 'debutant', 'WHERE vs HAVING',
        'WHERE filtre ligne par ligne avant GROUP BY, tandis que HAVING filtre les groupes obtenus après agrégation (ex. HAVING SUM(ca) > 35000000).'
    ),
    (
        3, 'comprehension',
        'Comment calculer un taux de marge global exact pour toute l''entreprise sans biais de pondération ?',
        jsonb_build_array('A) AVG(marge / ca) * 100', 'B) MAX(marge) / MIN(ca)', 'C) COUNT(marge) / COUNT(ca)', 'D) (SUM(marge) * 100.0) / NULLIF(SUM(ca), 0)'),
        'D', 'intermediaire', 'KPI pondérés',
        'Un ratio global doit toujours être le rapport des sommes (SUM(marge) / SUM(ca)), jamais une moyenne non pondérée de taux.'
    ),
    (
        4, 'true_false',
        'Si je sélectionne r.region, r.responsable et SUM(ca), je peux écrire uniquement GROUP BY r.region en PostgreSQL.',
        jsonb_build_array('A) Faux : r.responsable doit aussi être dans le GROUP BY (ou agrégé)', 'B) Vrai dans tous les cas', 'C) Vrai si j''ajoute ORDER BY', 'D) Vrai si j''utilise DISTINCT'),
        'A', 'intermediaire', 'Règle GROUP BY',
        'Toute colonne du SELECT qui n''est pas dans une fonction d''agrégation doit figurer dans la clause GROUP BY.'
    ),
    (
        5, 'qcm',
        'Que renvoie COUNT(*) FILTER (WHERE canal = ''En ligne'') en PostgreSQL ?',
        jsonb_build_array('A) Une erreur car WHERE est interdit dans SELECT', 'B) Uniquement le nombre de lignes où canal vaut ''En ligne''', 'C) Toutes les lignes de la table', 'D) La somme des prix'),
        'B', 'intermediaire', 'Agrégation conditionnelle',
        'La clause FILTER (WHERE ...) permet de calculer des agrégats conditionnels propres côte à côte dans un même SELECT.'
    ),
    (
        6, 'mini_challenge',
        'Si un filtre WHERE ne sélectionne aucune ligne, que renvoient respectivement COUNT(*) et SUM(quantite) ?',
        jsonb_build_array('A) 0 et 0', 'B) NULL et NULL', 'C) 0 et NULL', 'D) Une erreur SQL'),
        'C', 'avance', 'Agrégats et NULL',
        'Sur un ensemble vide, COUNT(*) renvoie 0 alors que SUM(quantite) renvoie NULL (d''où COALESCE(SUM(quantite), 0)).'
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
-- PARTIE 2 — MODULE 4 : RELIER LES TABLES AVEC LES JOINTURES (order_index = 4)
-- ============================================================================

WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 4
),
lesson_updates(slug, title, summary, order_index, estimated_minutes, objectives, content_md, validation_prompt) AS (
    VALUES
    (
        'inner-left-join',
        'Maîtriser INNER JOIN et LEFT JOIN',
        'Relier ventes, produits, clients et régions sans erreur grâce aux jointures explicites, choisir consciemment INNER JOIN ou LEFT JOIN et qualifier proprement chaque colonne avec des alias de table.',
        0,
        60,
        '["Écrire des jointures multi-tables propres avec alias (v, p, c, r) et clause ON explicite", "Comprendre la différence critique entre INNER JOIN et LEFT JOIN sur notre vrai catalogue produits", "Éviter le piège du WHERE qui transforme silencieusement un LEFT JOIN en INNER JOIN", "Enrichir les 120 transactions de ventes avec leurs dimensions produits, clients et régions"]'::jsonb,
        $m4l0$# Maîtriser INNER JOIN et LEFT JOIN

## 1. Mise en situation : la vraie découverte qui attend tout analyste sur `formation_sql`

Dans le Module 0, nous avons vu que notre entreprise est découpée en **5 tables** (`regions`, `produits`, `clients`, `ventes`, `objectifs`) pour éviter les doublons.

Mais pour répondre à une question métier réelle (*« Quel produit du catalogue ne s'est jamais vendu ? »* ou *« Quel est le détail complet des ventes par responsable régional ? »*), tu dois **reconnecter ces tables entre elles**. C'est le rôle des **jointures (`JOIN`)**.

---

## 2. `INNER JOIN` : ne garder que les correspondances des deux côtés

`INNER JOIN` relie deux tables via une condition `ON` (en général clé étrangère = clé primaire) et **ne conserve que les lignes qui trouvent une correspondance dans les DEUX tables**.

### Construire la requête complète `ventes_enrichies` (4 tables reliées)

```sql
SELECT
    v.id_vente,
    v.date_vente,
    v.canal,
    v.quantite,
    p.code_produit,
    p.produit,
    p.categorie,
    p.prix_unitaire,
    (v.quantite * p.prix_unitaire) AS chiffre_affaires,
    (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge,
    c.code_client,
    c.client,
    c.segment,
    r.region,
    r.responsable
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
INNER JOIN clients c  ON c.code_client  = v.code_client
INNER JOIN regions r  ON r.code_region  = c.code_region
ORDER BY v.date_vente, v.id_vente
LIMIT 6;
```

### 3 bonnes pratiques immédiates que tu remarques ici
1. **Alias courts et lisibles** : `ventes v`, `produits p`, `clients c`, `regions r`.
2. **Chaque colonne qualifiée** (`v.code_produit`, `p.produit`) : évite toute erreur `column reference is ambiguous` quand deux tables ont une colonne du même nom.
3. **Jointure uniquement sur des clés stables** (`code_produit`, `code_client`, `code_region`), jamais sur un nom ou un libellé texte susceptible d'être modifié ou mal orthographié.

---

## 3. `LEFT JOIN` : la révélation choc sur notre catalogue produits !

Regarde bien la différence spectaculaire entre `INNER JOIN` et `LEFT JOIN` sur nos vraies données `formation_sql`.

Si tu écris un **`INNER JOIN`** entre `produits` et `ventes` :

```sql
-- ATTENTION : les produits qui n'ont aucune vente DISPARAISSENT en silence !
SELECT
    p.code_produit,
    p.produit,
    COUNT(v.id_vente) AS nb_ventes,
    SUM(v.quantite * p.prix_unitaire) AS ca_total
FROM produits p
INNER JOIN ventes v ON v.code_produit = p.code_produit
GROUP BY p.code_produit, p.produit
ORDER BY ca_total DESC;
```

Résultat : seulement **3 produits** apparaissent (`Laptop Pro 14`, `Imprimante Laser`, `Bureau Compact`). Tu pourrais croire que le catalogue n'a que 3 produits !

Maintenant, remplace simplement `INNER JOIN` par **`LEFT JOIN`** (qui conserve **TOUTES** les lignes de la table de gauche `produits`, même sans aucune vente à droite) :

```sql
-- COMPLET : tous les 6 produits du catalogue apparaissent, même à 0 vente !
SELECT
    p.code_produit,
    p.produit,
    p.categorie,
    COUNT(v.id_vente) AS nb_ventes,
    COALESCE(SUM(v.quantite * p.prix_unitaire), 0) AS ca_total
FROM produits p
LEFT JOIN ventes v ON v.code_produit = p.code_produit
GROUP BY p.code_produit, p.produit, p.categorie
ORDER BY ca_total DESC, p.code_produit;
```

Résultat exact sur notre base réelle :

| code_produit | produit | categorie | nb_ventes | ca_total |
|---|---|---|---:|---:|
| P001 | Laptop Pro 14 | Informatique | 40 | 63 000 000 |
| P003 | Imprimante Laser | Bureautique | 40 | 25 200 000 |
| P005 | Bureau Compact | Mobilier | 40 | 21 000 000 |
| **P002** | **Écran 27 pouces** | **Informatique** | **0** | **0** |
| **P004** | **Chaise Ergo** | **Mobilier** | **0** | **0** |
| **P006** | **Casque USB** | **Accessoires** | **0** | **0** |

**Voilà un vrai travail de Data Analyst** : grâce au `LEFT JOIN`, tu viens de découvrir que **3 produits sur 6 du catalogue (`Écran 27 pouces`, `Chaise Ergo`, `Casque USB`) n'ont généré aucune vente sur toute la période**, alors même que `Casque USB` et `Chaise Ergo` ont nos meilleurs taux de marge !

*(Remarque capitale dans cette requête : on a écrit `COUNT(v.id_vente)` et **NON** `COUNT(*)` ! Pourquoi ? Parce qu'avec un `LEFT JOIN`, une ligne sans correspondance existe quand même avec `v.id_vente = NULL` : `COUNT(*)` aurait affiché `1` vente à tort, alors que `COUNT(v.id_vente)` affiche bien `0` !)*

---

## 4. Le piège caché qui détruit un `LEFT JOIN` : filtrer la table de droite dans `WHERE`

Regarde cette requête piégeuse où un analyste veut **tous les produits** et uniquement leurs ventes du canal `'Boutique'` :

```sql
-- PIÈGE : mettre v.canal = 'Boutique' dans WHERE annule le LEFT JOIN !
-- Les produits sans vente (où v.canal est NULL) sont ÉLIMINÉS par WHERE !
SELECT p.produit, COUNT(v.id_vente) AS ventes_boutique
FROM produits p
LEFT JOIN ventes v ON v.code_produit = p.code_produit
WHERE v.canal = 'Boutique'
GROUP BY p.produit;
```

**La correction de pro** : place le filtre sur la table de droite **directement dans le `ON`** du `LEFT JOIN` :

```sql
-- CORRECT : les 6 produits restent visibles, avec 0 pour ceux sans vente Boutique
SELECT p.produit, COUNT(v.id_vente) AS ventes_boutique
FROM produits p
LEFT JOIN ventes v
       ON v.code_produit = p.code_produit
      AND v.canal = 'Boutique'
GROUP BY p.produit
ORDER BY ventes_boutique DESC, p.produit;
```

---

## 5. Guide de choix rapide entre les types de jointures

| Type | Ce qu'il garde | Quand l'utiliser en Data Analysis |
|---|---|---|
| `INNER JOIN` | Uniquement les correspondances des deux tables | Enrichir une table de faits (`ventes`) avec des référentiels fiables (`produits`, `clients`) |
| `LEFT JOIN` | **Toutes** les lignes de gauche + correspondances de droite (sinon `NULL`) | Auditer un catalogue complet (`produits` même à 0 vente), détecter des inactifs ou des clés absentes |
| `RIGHT JOIN` | L'inverse exact du `LEFT JOIN` | Rarement utilisé : réécris toujours en `LEFT JOIN` pour garder une lecture naturelle de gauche à droite |
| `FULL OUTER JOIN` | Tout à gauche + tout à droite | Réconcilier deux systèmes différents (ex. `ventes` mensuelles vs `objectifs` sur les 12 mois) |

---

## 6. Mini auto-vérification (teste-toi avant la Leçon 2)

1. **Question** : Dans un `LEFT JOIN` entre `produits` (gauche) et `ventes` (droite), pourquoi doit-on écrire `COUNT(v.id_vente)` et non `COUNT(*)` ?
   - **Réponse** : Parce que pour un produit jamais vendu (`P002`), le `LEFT JOIN` conserve quand même 1 ligne avec `v.id_vente = NULL`. `COUNT(*)` compterait `1` vente fausse, alors que `COUNT(v.id_vente)` ignore `NULL` et renvoie bien `0`.
2. **Question** : Pourquoi mettre `WHERE v.canal = 'Boutique'` après un `LEFT JOIN ventes v` casse-t-il le `LEFT JOIN` ?
   - **Réponse** : Parce que pour les lignes sans vente, `v.canal` vaut `NULL`, ce qui ne satisfait pas `= 'Boutique'` : `WHERE` supprime ces lignes et transforme le `LEFT JOIN` en `INNER JOIN`. Il faut mettre `AND v.canal = 'Boutique'` dans la clause `ON`.
3. **Question** : Sur nos 6 produits, combien apparaissent avec `INNER JOIN ventes` contre `LEFT JOIN ventes` ?
   - **Réponse** : `3` produits avec `INNER JOIN`, contre les `6` produits complets avec `LEFT JOIN` (révélant 3 produits à 0 vente).$m4l0$,
        'Quand dois-tu choisir LEFT JOIN plutôt que INNER JOIN, et pourquoi faut-il utiliser COUNT(v.id_vente) plutôt que COUNT(*) après un LEFT JOIN ?'
    ),
    (
        'controler-jointures-cardinalite',
        'Contrôler cardinalité et qualité des jointures',
        'Éviter les bugs financiers silencieux (duplication ou perte de lignes) en maîtrisant la cardinalité (1-1, 1-N, N-N), les contrôles COUNT(*) avant/après et les anti-jointures pour détecter les clés orphelines.',
        1,
        60,
        '["Comprendre les 3 cardinalités (1-1, 1-N, N-N) et pourquoi une jointure N-N multiplie le chiffre d''affaires", "Appliquer le réflexe de contrôle COUNT(*) et SUM(quantite) avant et après chaque jointure", "Écrire des anti-jointures (LEFT JOIN ... WHERE cle_droite IS NULL) pour détecter les anomalies et produits dormants", "Vérifier l''unicité d''une clé avant de joindre deux tables"]'::jsonb,
        $m4l1$# Contrôler cardinalité et qualité des jointures

## 1. Le bug le plus dangereux du métier de Data Analyst : le « fan-out » (multiplication de lignes)

En SQL, une erreur de syntaxe est **gentille** : PostgreSQL te bloque avec un message rouge, tu corriges, fin de l'histoire.

Le bug le plus dangereux est une **requête qui tourne sans aucune erreur**, te sort un beau tableau… mais avec un chiffre d'affaires **multiplié par 2 ou par 3** à cause d'une mauvaise jointure !

Ce phénomène s'appelle la **multiplication de lignes** (ou *fan-out*), et il dépend d'une seule notion : la **cardinalité**.

---

## 2. Comprendre les 3 cardinalités en 2 minutes

Quand tu joins une table `A` (gauche) à une table `B` (droite) sur une clé `k`, demande-toi toujours : *« Pour 1 ligne de A, combien de lignes correspondantes existent dans B ? »*

| Cardinalité | Signification concrète | Effet sur le nombre de lignes de `A` | Exemple |
|---|---|---|---|
| **N → 1** (*Many-to-One*) | Plusieurs lignes de `A` pointent vers **1 seule** ligne unique de `B` | **Grain préservé** (120 ventes restent 120 lignes !) | `ventes` → `produits` sur `code_produit` (clé primaire unique) |
| **1 → N** (*One-to-Many*) | 1 ligne de `A` correspond à **plusieurs** lignes dans `B` | **Explosion attendue** vers le grain le plus fin (`B`) | `clients` (40) → `ventes` (120) = 120 lignes |
| **N → N** (*Many-to-Many*) | Plusieurs lignes à gauche **ET** plusieurs lignes à droite partagent la même clé | **DANGER : produit cartésien partiel !** (`3 × 4 = 12` lignes dupliquées, tous les `SUM` sont faux !) | Joindre directement `ventes` et `objectifs` sur le mois sans avoir agrégé `ventes` d'abord (ou joindre deux tables de faits) |

### Exemple réel du piège N → N à éviter absolument

Suppose que tu aies une table `ventes` (31 ventes en janvier) et une table `promotions` qui a **2 promotions actives** en janvier sur le même produit `P001`.
Si tu joins directement `ventes` et `promotions`, chaque vente de `P001` est **dupliquée 2 fois** → ton `SUM(chiffre_affaires)` double instantanément !

**Règle d'or avant toute jointure sur une table dont tu n'es pas sûr de l'unicité** : vérifie d'abord la clé !

```sql
-- Contrôle d'unicité d'une clé sur une table de référence : doit renvoyer 0 ligne !
SELECT code_produit, COUNT(*) AS nb_occurrences
FROM produits
GROUP BY code_produit
HAVING COUNT(*) > 1;
```

---

## 3. Le protocole de contrôle obligatoire après chaque jointure (3 requêtes en 10 secondes)

Quand tu construis une requête ou une vue multi-tables (`ventes` + `produits` + `clients` + `regions`), un analyste pro vérifie **systématiquement** 3 choses :

### Contrôle 1 : Volume avant vs volume après (`COUNT(*)`)

```sql
SELECT
    (SELECT COUNT(*) FROM ventes) AS nb_ventes_source,
    (SELECT COUNT(*)
     FROM ventes v
     INNER JOIN produits p ON p.code_produit = v.code_produit
     INNER JOIN clients c  ON c.code_client  = v.code_client
     INNER JOIN regions r  ON r.code_region  = c.code_region) AS nb_ventes_enrichies;
```

Résultat exact sur `formation_sql` :

| nb_ventes_source | nb_ventes_enrichies | Diagnostic |
|---:|---:|---|
| 120 | 120 | **OK !** Zéro vente perdue, zéro vente dupliquée. |

- Si `nb_ventes_enrichies < nb_ventes_source` → **Perte de lignes** (clés orphelines éliminées par un `INNER JOIN`).
- Si `nb_ventes_enrichies > nb_ventes_source` → **Duplication** (clé non unique dans une des tables jointes).

### Contrôle 2 : Conservation d'une métrique additive (`SUM(quantite)`)

Vérifie que `SUM(quantite)` dans `ventes` (`360`) est **rigoureusement égal** à `SUM(v.quantite)` après tes jointures (`360`).

### Contrôle 3 : L'anti-jointure pour traquer les clés orphelines et les absents

Une **anti-jointure** est un `LEFT JOIN` suivi de `WHERE cle_table_droite IS NULL`. Elle isole **exactement** les lignes de gauche qui n'ont aucune correspondance à droite :

```sql
-- 1. Y a-t-il des ventes avec un code_produit inconnu ? (Attendu : 0)
SELECT v.id_vente, v.code_produit
FROM ventes v
LEFT JOIN produits p ON p.code_produit = v.code_produit
WHERE p.code_produit IS NULL;

-- 2. Quels produits du catalogue n'ont JAMAIS été vendus ? (Anti-jointure métier !)
SELECT p.code_produit, p.produit, p.categorie, p.prix_unitaire
FROM produits p
LEFT JOIN ventes v ON v.code_produit = p.code_produit
WHERE v.id_vente IS NULL
ORDER BY p.code_produit;
```

Résultat exact de l'anti-jointure produits :

| code_produit | produit | categorie | prix_unitaire |
|---|---|---|---:|
| P002 | Écran 27 pouces | Informatique | 185 000 |
| P004 | Chaise Ergo | Mobilier | 145 000 |
| P006 | Casque USB | Accessoires | 35 000 |

Et contrôle global des clés orphelines sur toute la base :
- Ventes sans produit : **`0`**
- Ventes sans client : **`0`**
- Clients sans région : **`0`**

---

## 4. Rappel critique : pourquoi `SELECT DISTINCT` n'est JAMAIS une solution à une mauvaise jointure

Si ta jointure a fait passer tes 120 ventes à 240 lignes :
- Mettre `SELECT DISTINCT` **cache le problème** au lieu de le réparer, ralentit la base (tri coûteux sur toutes les colonnes), et ne répare **pas** un `SUM(ca)` qui a déjà additionné des lignes dupliquées avant le `DISTINCT` !
- La **vraie** solution consiste toujours à identifier la table qui a plusieurs lignes pour la même clé (avec `GROUP BY cle HAVING COUNT(*) > 1`), puis à **agréger ou filtrer cette table avant de joindre**.

---

## 5. Mini auto-vérification (teste-toi avant la pratique)

1. **Question** : Tu pars de 120 ventes et après un `INNER JOIN` tu obtiens 112 lignes. Que s'est-il passé ?
   - **Réponse** : 8 ventes n'ont pas trouvé de correspondance dans la table jointe (clés orphelines ou `NULL`), et l'`INNER JOIN` les a silencieusement écartées. Une anti-jointure (`LEFT JOIN ... WHERE cle_droite IS NULL`) permet de les identifier immédiatement.
2. **Question** : Comment vérifier en une requête si une colonne `cle` d'une table `B` est bien unique avant de la joindre ?
   - **Réponse** : `SELECT cle, COUNT(*) FROM B GROUP BY cle HAVING COUNT(*) > 1;` — la requête doit renvoyer 0 ligne.
3. **Question** : Comment écrire une anti-jointure pour lister les produits sans aucune vente ?
   - **Réponse** : `SELECT p.code_produit, p.produit FROM produits p LEFT JOIN ventes v ON v.code_produit = p.code_produit WHERE v.id_vente IS NULL;`

---

## 6. Checklist pro du Module 4

- J'utilise toujours des jointures explicites (`INNER JOIN` / `LEFT JOIN ... ON ...`) avec des alias de tables clairs.
- Je compare `COUNT(*)` et `SUM(quantite)` avant et après toute nouvelle jointure.
- Je ne filtre jamais une colonne de la table de droite dans `WHERE` après un `LEFT JOIN` (sauf pour une anti-jointure `IS NULL`).
- Je n'utilise jamais `DISTINCT` pour maquiller une duplication de jointure.$m4l1$,
        'Quel contrôle simple révèle immédiatement une perte ou une duplication de lignes après une jointure, et comment écrit-on une anti-jointure ?'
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

-- Exercice guidé enrichi du Module 4
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 4
)
UPDATE public.exercises e
SET
    brief_md = $ex4$Avant de livrer la table enrichie pour Power BI, réalise un **audit complet des jointures** sur `formation_sql` directement dans le **Laboratoire SQL interactif** ci-dessous :

1. **Enrichissement complet (4 tables)** : relie `ventes`, `produits`, `clients` et `regions` avec des alias clairs (`v`, `p`, `c`, `r`) et calcule `chiffre_affaires` et `marge` pour les 10 premières ventes.
2. **Contrôle de cardinalité (zéro perte, zéro doublon)** : compare `COUNT(*)` et `SUM(quantite)` de la table `ventes` seule avec ceux de ta jointure complète à 4 tables.
3. **Audit complet du catalogue (`LEFT JOIN`)** : affiche **les 6 produits** avec leur `nb_ventes` (`COUNT(v.id_vente)`) et leur `ca_total` (`COALESCE(SUM(...), 0)`).
4. **Anti-jointures qualité & métier** : isole les produits jamais vendus (`WHERE v.id_vente IS NULL`) et vérifie qu'il y a `0` vente orpheline (sans produit ou sans client).$ex4$,
    expected_result_md = $exp4$- **Mission 1** : détail enrichi propre avec `id_vente`, `date_vente`, `produit`, `client`, `region`, `chiffre_affaires`, `marge`.
- **Mission 2** : exactement **`120` lignes** et **`360` unités** avant **et** après les 3 jointures (intégrité à 100 %).
- **Mission 3** : les **6 produits** s'affichent (`P001` = `63 M`, `P003` = `25,2 M`, `P005` = `21 M`, et `P002`, `P004`, `P006` à `0` vente / `0` CA).
- **Mission 4** : l'anti-jointure produits isole exactement **3 produits dormants** (`Écran 27 pouces`, `Chaise Ergo`, `Casque USB`) et **0 clé orpheline** dans `ventes`.$exp4$,
    hints = '["Qualifie chaque colonne avec son alias (v., p., c., r.) pour garder la requête lisible.", "Avec LEFT JOIN produits p LEFT JOIN ventes v, utilise COUNT(v.id_vente) (jamais COUNT(*)) pour obtenir 0 sur les produits sans vente.", "Pour une anti-jointure : LEFT JOIN ... WHERE v.id_vente IS NULL.", "Pour comparer avant/après en une requête, utilise deux sous-requêtes scalaires SELECT (SELECT COUNT(*) FROM ventes) AS source, (SELECT COUNT(*) FROM ventes v INNER JOIN ...) AS enrichi."]'::jsonb,
    solution_md = $sol4$-- 1. Ventes enrichies (4 tables)
SELECT
    v.id_vente,
    v.date_vente,
    p.produit,
    c.client,
    c.segment,
    r.region,
    v.quantite,
    (v.quantite * p.prix_unitaire) AS chiffre_affaires,
    (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
INNER JOIN clients c  ON c.code_client  = v.code_client
INNER JOIN regions r  ON r.code_region  = c.code_region
ORDER BY v.date_vente, v.id_vente
LIMIT 10;

-- 2. Contrôle de cardinalité (volume & quantité)
SELECT
    (SELECT COUNT(*) FROM ventes) AS nb_ventes_source,
    (SELECT SUM(quantite) FROM ventes) AS qte_source,
    (SELECT COUNT(*)
     FROM ventes v
     INNER JOIN produits p ON p.code_produit = v.code_produit
     INNER JOIN clients c  ON c.code_client  = v.code_client
     INNER JOIN regions r  ON r.code_region  = c.code_region) AS nb_ventes_enrichies,
    (SELECT SUM(v.quantite)
     FROM ventes v
     INNER JOIN produits p ON p.code_produit = v.code_produit
     INNER JOIN clients c  ON c.code_client  = v.code_client
     INNER JOIN regions r  ON r.code_region  = c.code_region) AS qte_enrichie;

-- 3. Audit complet des 6 produits (LEFT JOIN)
SELECT
    p.code_produit,
    p.produit,
    p.categorie,
    COUNT(v.id_vente) AS nb_ventes,
    COALESCE(SUM(v.quantite * p.prix_unitaire), 0) AS ca_total
FROM produits p
LEFT JOIN ventes v ON v.code_produit = p.code_produit
GROUP BY p.code_produit, p.produit, p.categorie
ORDER BY ca_total DESC, p.code_produit;

-- 4. Anti-jointure : produits jamais vendus + contrôle orphelins
SELECT p.code_produit, p.produit, p.categorie, p.prix_unitaire
FROM produits p
LEFT JOIN ventes v ON v.code_produit = p.code_produit
WHERE v.id_vente IS NULL
ORDER BY p.code_produit;$sol4$,
    is_published = TRUE
FROM target_module tm
WHERE e.course_id = tm.course_id
  AND e.module_id = tm.module_id
  AND e.slug = 'controler-jointures';

-- Ressource théorique enrichie du Module 4
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 4
)
UPDATE public.theory_resources r
SET
    summary = 'Aide-mémoire complet INNER JOIN, LEFT JOIN, contrôle de cardinalité avant/après et anti-jointures.',
    content_md = $res4$### Aide-mémoire rapide du Module 4

- **`INNER JOIN`** : garde uniquement les correspondances des deux tables.
- **`LEFT JOIN`** : garde toutes les lignes de gauche ; utilise **`COUNT(cle_droite)`** (jamais `COUNT(*)`) pour compter les correspondances.
- **Piège `LEFT JOIN` + `WHERE`** : un filtre sur la table de droite doit aller dans **`ON`** (sinon il annule le `LEFT JOIN`).
- **Contrôle de cardinalité** : compare toujours `COUNT(*)` et `SUM(quantite)` avant/après jointure.
- **Anti-jointure** : `LEFT JOIN droite ON ... WHERE droite.cle IS NULL` détecte les orphelins et les absents.

### Documentation officielle PostgreSQL

- [Expressions de tables et jointures PostgreSQL](https://www.postgresql.org/docs/current/queries-table-expressions.html)
- [Tutoriel officiel sur les jointures](https://www.postgresql.org/docs/current/tutorial-join.html)$res4$,
    is_published = TRUE
FROM target_module tm
WHERE r.course_id = tm.course_id
  AND r.module_id = tm.module_id
  AND r.slug = 'postgresql-queries-table-expressions';

-- QCM enrichi du Module 4 (6 questions équilibrées A/B/C/D, is_active = TRUE)
WITH target_module AS (
    SELECT m.id
    FROM public.modules m
    JOIN public.courses c ON c.id = m.course_id
    WHERE c.slug = 'sql-data-analyst' AND m.order_index = 4
),
seed(order_index, question_type, question, options, answer, difficulty, skill, explanation) AS (
    VALUES
    (
        1, 'qcm',
        'Quelle jointure conserve TOUTES les lignes de la table de gauche, même sans correspondance à droite ?',
        jsonb_build_array('A) INNER JOIN', 'B) LEFT JOIN', 'C) CROSS JOIN', 'D) NATURAL JOIN'),
        'B', 'debutant', 'INNER vs LEFT JOIN',
        'LEFT JOIN conserve 100 % des lignes de la table de gauche et complète les colonnes de droite par NULL en absence de correspondance.'
    ),
    (
        2, 'comprehension',
        'Après un produits LEFT JOIN ventes, pourquoi faut-il utiliser COUNT(v.id_vente) plutôt que COUNT(*) pour compter les ventes de chaque produit ?',
        jsonb_build_array('A) COUNT(*) ne fonctionne pas avec GROUP BY', 'B) COUNT(v.id_vente) est toujours plus lent', 'C) COUNT(*) compterait 1 même pour un produit à 0 vente, alors que COUNT(v.id_vente) ignore NULL et renvoie 0', 'D) Il n''y a aucune différence'),
        'C', 'intermediaire', 'Agrégation après LEFT JOIN',
        'Un produit jamais vendu reste présent avec v.id_vente = NULL : COUNT(*) vaut 1 alors que COUNT(v.id_vente) renvoie exactement 0.'
    ),
    (
        3, 'comprehension',
        'Quel réflexe détecte immédiatement une perte ou une multiplication inattendue de lignes lors d''une jointure ?',
        jsonb_build_array('A) Comparer COUNT(*) et SUM(quantite) avant et après la jointure', 'B) Ajouter SELECT DISTINCT automatiquement', 'C) Ajouter LIMIT 10', 'D) Changer l''ordre dans ORDER BY'),
        'A', 'intermediaire', 'Contrôle de cardinalité',
        'Comparer COUNT(*) et une métrique additive (SUM) avant/après révèle aussitôt toute perte (clé orpheline) ou duplication (clé non unique).'
    ),
    (
        4, 'mini_challenge',
        'Comment écrire une anti-jointure pour trouver tous les produits qui n''ont aucune vente ?',
        jsonb_build_array('A) INNER JOIN ventes ON ... WHERE v.id_vente = 0', 'B) LEFT JOIN ventes ON ... ORDER BY v.id_vente', 'C) RIGHT JOIN ventes ON ... WHERE p.code_produit IS NOT NULL', 'D) LEFT JOIN ventes ON ... WHERE v.id_vente IS NULL'),
        'D', 'avance', 'Anti-jointure',
        'L''anti-jointure combine LEFT JOIN et WHERE cle_droite IS NULL pour isoler les éléments sans correspondance.'
    ),
    (
        5, 'true_false',
        'Ajouter WHERE v.canal = ''Boutique'' après un produits LEFT JOIN ventes v conserve quand même les produits sans aucune vente.',
        jsonb_build_array('A) Vrai', 'B) Faux : WHERE élimine les lignes où v.canal est NULL et transforme le LEFT JOIN en INNER JOIN', 'C) Vrai uniquement en PostgreSQL', 'D) Vrai si on ajoute COALESCE'),
        'B', 'intermediaire', 'Piège WHERE sur LEFT JOIN',
        'Pour garder les produits sans vente, le filtre sur la table de droite doit être placé dans la clause ON (... AND v.canal = ''Boutique'').'
    ),
    (
        6, 'qcm',
        'Que risque-t-il de se passer si l''on joint deux tables sur une clé non unique des deux côtés (relation N-N) ?',
        jsonb_build_array('A) PostgreSQL corrige automatiquement les doublons', 'B) La requête devient plus rapide', 'C) Les lignes sont multipliées et les sommes (SUM) deviennent artificiellement gonflées', 'D) Les valeurs NULL disparaissent'),
        'C', 'avance', 'Cardinalité N-N',
        'Une relation plusieurs-à-plusieurs duplique les lignes (fan-out) et fausse silencieusement tous les totaux SUM.'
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
-- PARTIE 3 — MODULE 5 : UTILISER LES SOUS-REQUÊTES (order_index = 5)
-- ============================================================================

WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 5
),
lesson_updates(slug, title, summary, order_index, estimated_minutes, objectives, content_md, validation_prompt) AS (
    VALUES
    (
        'sous-requetes-scalaires-in',
        'Utiliser les sous-requêtes scalaires et IN',
        'Comparer dynamiquement une valeur à une moyenne ou un seuil calculé grâce aux sous-requêtes scalaires, filtrer sur un sous-ensemble avec IN et agréger en deux étapes avec une table dérivée dans FROM.',
        0,
        50,
        '["Écrire une sous-requête scalaire (1 ligne × 1 colonne) pour comparer chaque vente ou client à une moyenne dynamique", "Utiliser IN (SELECT ...) pour filtrer selon un résultat intermédiaire dynamique", "Construire une table dérivée dans FROM (avec alias obligatoire) pour calculer la moyenne d''un total par client", "Éviter le piège du NOT IN lorsque la sous-requête peut contenir un NULL"]'::jsonb,
        $m5l0$# Utiliser les sous-requêtes scalaires et IN

## 1. Mise en situation : comparer chaque ligne à une référence calculée dynamiquement

Jusqu'ici, quand tu filtrais un montant (`WHERE ca > 910000`), tu écrivais le chiffre **en dur**. Mais le mois prochain, le panier moyen ne sera plus `910 000` : il aura peut-être monté à `1 050 000` !

En analyse professionnelle, on ne code **jamais** une moyenne en dur. On demande à SQL de **calculer d'abord la référence, puis de l'utiliser immédiatement dans la requête principale**. C'est exactement le rôle d'une **sous-requête** (une requête `SELECT` imbriquée entre parenthèses dans une autre requête).

---

## 2. La sous-requête scalaire : 1 seule ligne, 1 seule colonne

Une **sous-requête scalaire** renvoie **exactement une valeur unique** (par exemple le panier moyen global = `910 000`). Tu peux donc l'utiliser partout où SQL attend un nombre simple (`>`, `>=`, `=`, ou même dans le `SELECT`).

### Exemple réel : lister les ventes supérieures au panier moyen

```sql
SELECT
    v.id_vente,
    v.date_vente,
    p.produit,
    v.quantite,
    (v.quantite * p.prix_unitaire) AS ca_vente
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
WHERE (v.quantite * p.prix_unitaire) > (
    SELECT AVG(v2.quantite * p2.prix_unitaire)
    FROM ventes v2
    INNER JOIN produits p2 ON p2.code_produit = v2.code_produit
)
ORDER BY ca_vente DESC, v.id_vente
LIMIT 8;
```

Ce qui se passe en coulisses :
1. La sous-requête calcule d'abord la moyenne globale sur les 120 ventes : **`910 000 FCFA`**.
2. La requête principale filtre ensuite toutes les ventes dont le CA dépasse strictement `910 000 FCFA` → **40 ventes** sélectionnées sur 120 (avec un panier moyen de `1 680 000 FCFA` sur ce segment premium !).

> **Contrainte stricte** : si une sous-requête scalaire utilisée après `=` ou `>` renvoie **plus d'une ligne**, PostgreSQL renvoie immédiatement l'erreur `more than one row returned by a subquery used as an expression`.

---

## 3. Filtrer sur une liste dynamique avec `IN (SELECT ...)`

Quand la sous-requête renvoie **1 colonne et plusieurs lignes** (une liste d'identifiants), utilise **`IN`** :

```sql
-- Tous les clients situés dans les régions gérées par Awa Ndiaye ou Moussa Fall
SELECT
    code_client,
    client,
    segment,
    code_region
FROM clients
WHERE code_region IN (
    SELECT code_region
    FROM regions
    WHERE responsable IN ('Awa Ndiaye', 'Moussa Fall')
)
ORDER BY code_region, code_client
LIMIT 10;
```

C'est ultra-lisible et dynamique : si `Awa Ndiaye` récupère une 3e région demain, la requête se met à jour toute seule.

### Le piège mortel de `NOT IN (SELECT ...)` en présence de `NULL`

Retiens cet avertissement pour toute ta carrière SQL :

> **Si la sous-requête d'un `NOT IN` renvoie ne serait-ce qu'UN SEUL `NULL`, la requête principale renvoie ZERO LIGNE !**

Pourquoi ? Parce que `x NOT IN ('A', NULL)` équivaut à `x <> 'A' AND x <> NULL`, qui vaut toujours `UNKNOWN` !
- **Règle de sécurité** : si tu utilises `NOT IN`, ajoute toujours `WHERE col IS NOT NULL` dans la sous-requête — ou mieux encore, utilise **`NOT EXISTS`** (que tu vas maîtriser dans la Leçon 2) !

---

## 4. La table dérivée dans `FROM` : calculer une moyenne de totaux !

Voici une question métier ultra-classique en entretien technique :

*« Quels sont les clients dont le **chiffre d'affaires cumulé** dépasse le **CA moyen par client** ? »*

Tu ne peux pas écrire `AVG(SUM(ca))` directement dans un seul `SELECT` (SQL interdit d'imbriquer deux agrégats). Tu dois procéder en **2 étapes** grâce à une **sous-requête dans le `FROM`** (appelée **table dérivée**, qui exige **obligatoirement un alias**, ici `t`) :

```sql
SELECT
    t.code_client,
    c.client,
    c.segment,
    t.ca_client
FROM (
    -- Étape 1 : calculer le CA cumulé de chaque client (40 lignes)
    SELECT
        v.code_client,
        SUM(v.quantite * p.prix_unitaire) AS ca_client
    FROM ventes v
    INNER JOIN produits p ON p.code_produit = v.code_produit
    GROUP BY v.code_client
) AS t
INNER JOIN clients c ON c.code_client = t.code_client
WHERE t.ca_client > (
    -- Étape 2 : calculer la moyenne de ces 40 totaux clients (= 2 730 000 FCFA)
    SELECT AVG(s.ca_client)
    FROM (
        SELECT
            v2.code_client,
            SUM(v2.quantite * p2.prix_unitaire) AS ca_client
        FROM ventes v2
        INNER JOIN produits p2 ON p2.code_produit = v2.code_produit
        GROUP BY v2.code_client
    ) AS s
)
ORDER BY t.ca_client DESC, t.code_client;
```

Résultat exact sur notre base réelle :
- Le **CA moyen par client** est exactement **`2 730 000 FCFA`** (`109 200 000 / 40`).
- Exactement **16 clients** dépassent cette moyenne :
  - **8 clients VIP** à **`4 550 000 FCFA`** (`C003`, `C008`, `C013`, `C018`, `C023`, `C028`, `C033`, `C038`)
  - **8 clients solides** à **`3 640 000 FCFA`** (`C005`, `C010`, `C015`, `C020`, `C025`, `C030`, `C035`, `C040`)

*(Et tu remarques déjà que répéter deux fois la sous-requête de calcul `ca_client` rend la requête un peu longue : dans le Module 6, les **CTE `WITH`** résoudront ce point avec une élégance redoutable !)*

---

## 5. Mini auto-vérification (teste-toi avant la Leçon 2)

1. **Question** : Quelle est la condition obligatoire d'une sous-requête scalaire placée après `>` ou `=` ?
   - **Réponse** : Elle doit retourner **au maximum 1 ligne et 1 seule colonne** (une valeur unique).
2. **Question** : Que faut-il toujours mettre après la parenthèse fermante d'une sous-requête placée dans `FROM (...)` en PostgreSQL ?
   - **Réponse** : Un **alias de table** (ex. `) AS t`), sinon PostgreSQL renvoie une erreur de syntaxe (`subquery in FROM must have an alias`).
3. **Question** : Pourquoi `WHERE id NOT IN (SELECT id_ref FROM autre_table)` est-il dangereux ?
   - **Réponse** : Si `autre_table.id_ref` contient ne serait-ce qu'une seule valeur `NULL`, `NOT IN` renvoie **0 ligne**. Il faut filtrer `IS NOT NULL` ou préférer `NOT EXISTS`.$m5l0$,
        'Quelle contrainte stricte s''applique à une sous-requête scalaire, et pourquoi une table dérivée dans FROM permet-elle de calculer la moyenne des totaux par client ?'
    ),
    (
        'exists-sous-requetes-correlees',
        'Utiliser EXISTS et les sous-requêtes corrélées',
        'Maîtriser les sous-requêtes corrélées et les tests d''existence (EXISTS / NOT EXISTS) pour segmenter des comportements clients et détecter les absences de façon 100 % immunisée contre NULL.',
        1,
        55,
        '["Comprendre la différence entre une sous-requête indépendante et une sous-requête corrélée", "Écrire des tests EXISTS (au moins un événement) et NOT EXISTS (aucun événement) avec SELECT 1", "Expliquer pourquoi NOT EXISTS est supérieur à NOT IN face aux valeurs NULL", "Choisir proprement entre JOIN, IN et EXISTS selon l''objectif métier"]'::jsonb,
        $m5l1$# Utiliser EXISTS et les sous-requêtes corrélées

## 1. Sous-requête indépendante vs sous-requête corrélée

Dans la Leçon 1, nos sous-requêtes étaient **indépendantes** : tu pouvais les copier-coller et les exécuter toutes seules (elles ne faisaient référence à aucune table de la requête extérieure).

Une **sous-requête corrélée** est différente : **elle fait référence à la ligne courante de la requête principale** (par exemple `WHERE v.code_client = c.code_client`). Elle répond à une question du type :

- *« Pour **CE** client `c`, existe-t-il au moins une vente de 5 unités ? »*
- *« Pour **CE** produit `p`, n'existe-t-il **aucune** vente dans toute la table `ventes` ? »*

---

## 2. `EXISTS` : tester la présence d'au moins un événement (sans dupliquer les lignes !)

Suppose que l'équipe commerciale veuille envoyer une offre VIP à **tous les clients ayant passé au moins une grosse commande (`quantite = 5`)**.

Si tu faisais un `INNER JOIN` entre `clients` et `ventes`, un client qui a passé 3 grosses commandes apparaîtrait **3 fois** (obligeant à dédupliquer).

Avec **`EXISTS`**, tu gardes naturellement **1 seule ligne par client**, et PostgreSQL s'arrête dès qu'il trouve **la toute première vente correspondante** (effet *semi-jointure*, très rapide !) :

```sql
SELECT
    c.code_client,
    c.client,
    c.segment,
    c.code_region
FROM clients c
WHERE EXISTS (
    SELECT 1
    FROM ventes v
    WHERE v.code_client = c.code_client
      AND v.quantite = 5
)
ORDER BY c.code_client;
```

Résultat exact sur notre base réelle (**8 clients VIP** sur 40) :

| code_client | client | segment | code_region |
|---|---|---|---|
| C003 | Client 003 | PME | R04 |
| C008 | Client 008 | Particulier | R01 |
| C013 | Client 013 | Grand compte | R02 |
| C018 | Client 018 | PME | R03 |
| C023 | Client 023 | Particulier | R04 |

### Pourquoi écrit-on `SELECT 1` dans un `EXISTS` ?
`EXISTS` ne s'intéresse **pas** aux valeurs retournées par la sous-requête : il teste uniquement si elle renvoie **au moins une ligne** (`TRUE`) ou **zéro ligne** (`FALSE`). Écrire `SELECT 1` signale immédiatement à tout lecteur : *« je teste uniquement l'existence, pas le contenu des colonnes »*.

---

## 3. `NOT EXISTS` : l'arme absolue et immunisée contre `NULL` pour détecter les absences

C'est la meilleure façon en SQL professionnel de répondre à *« Qui n'a pas fait X ? »* ou *« Quels éléments n'ont aucune correspondance ? »*.

### Exemple 1 : Quels produits du catalogue n'ont JAMAIS été vendus ?

```sql
SELECT
    p.code_produit,
    p.produit,
    p.categorie,
    p.prix_unitaire
FROM produits p
WHERE NOT EXISTS (
    SELECT 1
    FROM ventes v
    WHERE v.code_produit = p.code_produit
)
ORDER BY p.code_produit;
```

Résultat exact : les **3 produits dormants** (`P002 Écran 27 pouces`, `P004 Chaise Ergo`, `P006 Casque USB`) — identique à l'anti-jointure du Module 4, avec une intention métier encore plus claire !

### Exemple 2 : Contrôle d'inactivité clients (clients sans aucune vente)

```sql
SELECT
    c.code_client,
    c.client,
    c.segment
FROM clients c
WHERE NOT EXISTS (
    SELECT 1
    FROM ventes v
    WHERE v.code_client = c.code_client
);
```

Sur `formation_sql`, cette requête renvoie **`0` ligne** : tous nos 40 clients ont acheté au moins une fois. Et si on cherche les clients qui n'ont **jamais** passé de commande importante (`quantite >= 4`), `NOT EXISTS (... AND v.quantite >= 4)` identifie précisément **24 clients** à cibler pour une campagne de montée en volume !

---

## 4. `NOT EXISTS` vs `NOT IN` vs `LEFT JOIN ... IS NULL` : lequel choisir ?

| Approche | Résiste aux `NULL` ? | Risque de doublons ? | Quand la privilégier |
|---|---|---|---|
| **`NOT EXISTS`** | **Oui (100 % sûr)** | **Non** | **Choix n°1 par défaut** pour tester une absence (clients inactifs, produits non vendus) |
| **`LEFT JOIN ... IS NULL`** | **Oui** | Faible (si clé filtrée) | Très bien quand tu as déjà besoin des jointures pour un audit schéma |
| **`NOT IN (SELECT ...)`** | **NON ! Piège fatal si `NULL`** | **Non** | Uniquement sur une liste courte écrite en dur (`NOT IN ('R01', 'R02')`), jamais sur une colonne potentiellement `NULL` |

### Quand choisir `EXISTS` vs `INNER JOIN` ?
- Tu veux **afficher des colonnes** de la 2e table (ex. `p.produit`, `v.date_vente`) → **`INNER JOIN`**.
- Tu veux uniquement **filtrer la 1re table** selon qu'un événement existe ou non dans la 2e table, **sans dupliquer les lignes** → **`EXISTS` / `NOT EXISTS`**.

---

## 5. Exemple avancé : sous-requête corrélée de comparaison par catégorie

Tu peux aussi comparer chaque produit à la moyenne **de sa propre catégorie** :

```sql
SELECT
    p.code_produit,
    p.produit,
    p.categorie,
    p.prix_unitaire
FROM produits p
WHERE p.prix_unitaire >= (
    SELECT AVG(p2.prix_unitaire)
    FROM produits p2
    WHERE p2.categorie = p.categorie
)
ORDER BY p.categorie, p.prix_unitaire DESC;
```

Pour chaque ligne `p`, PostgreSQL calcule le prix moyen **uniquement** des produits de la même catégorie (`p2.categorie = p.categorie`), puis garde ceux au-dessus ou égaux à la moyenne de leur catégorie (`Laptop Pro 14` en Informatique, `Bureau Compact` en Mobilier, etc.).

---

## 6. Mini auto-vérification (teste-toi avant la pratique)

1. **Question** : Pourquoi `NOT EXISTS` est-il presque toujours préféré à `NOT IN (SELECT ...)` en production ?
   - **Réponse** : Parce que `NOT EXISTS` ignore complètement le piège des valeurs `NULL` (alors qu'un seul `NULL` dans un `NOT IN` vide entièrement le résultat) et s'arrête dès la première correspondance trouvée.
2. **Question** : Pourquoi écrit-on `SELECT 1` à l'intérieur d'un `EXISTS (...)` ?
   - **Réponse** : Parce que `EXISTS` teste uniquement la présence d'au moins une ligne ; les valeurs retournées par le `SELECT` interne sont ignorées.
3. **Question** : Quelle est la différence d'usage entre `INNER JOIN` et `EXISTS` ?
   - **Réponse** : `INNER JOIN` sert à ramener des colonnes de l'autre table (et peut multiplier les lignes en 1-N) ; `EXISTS` sert uniquement à filtrer la table principale sans jamais dupliquer ses lignes.

---

## 7. Checklist pro du Module 5

- Mes sous-requêtes scalaires garantissent un résultat unique (`AVG`, `MAX`, `COUNT`, etc.).
- Mes tables dérivées dans `FROM (...)` ont toutes un alias clair.
- J'utilise `NOT EXISTS` (jamais `NOT IN` sur une colonne nullable) pour détecter les absences.
- J'utilise `EXISTS (SELECT 1 ...)` pour filtrer sur un comportement sans créer de doublons.$m5l1$,
        'Explique pourquoi NOT EXISTS est plus fiable que NOT IN en production, et dans quel cas EXISTS évite les doublons par rapport à un INNER JOIN.'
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

-- Exercice guidé enrichi du Module 5
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 5
)
UPDATE public.exercises e
SET
    brief_md = $ex5$La direction marketing souhaite identifier ses meilleurs acheteurs et les opportunités inexploitées grâce aux **sous-requêtes** directement dans le **Laboratoire SQL interactif** ci-dessous :

1. **Ventes au-dessus du panier moyen (sous-requête scalaire)** : extrais les ventes dont le CA (`quantite * prix_unitaire`) dépasse strictement la moyenne globale des 120 ventes (`910 000 FCFA`), triées par CA décroissant.
2. **Clients au-dessus du CA moyen par client (table dérivée)** : agrège le CA par `code_client` dans une sous-requête `FROM (...) AS t`, puis sélectionne uniquement les clients dont le `ca_client` dépasse la moyenne des 40 clients (`2 730 000 FCFA`).
3. **Clients VIP grosse quantité (`EXISTS`)** : liste les clients qui ont passé au moins une commande avec `quantite = 5`, sans aucun doublon.
4. **Détection des absences (`NOT EXISTS`)** : vérifie d'abord quels `clients` n'ont aucune vente, puis isole quels `produits` du catalogue n'ont **jamais** été vendus.$ex5$,
    expected_result_md = $exp5$- **Mission 1** : exactement **40 ventes** dépassent le panier moyen de `910 000 FCFA` (les plus grosses atteignent `2 625 000 FCFA`).
- **Mission 2** : exactement **16 clients** dépassent la moyenne de `2 730 000 FCFA` (`8` clients à `4 550 000` et `8` clients à `3 640 000`).
- **Mission 3** : exactement **8 clients** uniques (`C003`, `C008`, `C013`, `C018`, `C023`, `C028`, `C033`, `C038`).
- **Mission 4** : **`0` client** sans vente (portefeuille 100 % actif), et exactement **3 produits** jamais vendus (`P002`, `P004`, `P006`).$exp5$,
    hints = '["Pour la mission 1, la sous-requête scalaire calcule SELECT AVG(v2.quantite * p2.prix_unitaire) FROM ventes v2 INNER JOIN produits p2 ON p2.code_produit = v2.code_produit.", "Pour la mission 2, n''oublie pas l''alias obligatoire après la parenthèse fermante de la table dérivée : ) AS t.", "Pour la mission 3 : WHERE EXISTS (SELECT 1 FROM ventes v WHERE v.code_client = c.code_client AND v.quantite = 5).", "Pour la mission 4 : utilise WHERE NOT EXISTS (SELECT 1 FROM ventes v WHERE v.code_produit = p.code_produit)."]'::jsonb,
    solution_md = $sol5$-- 1. Ventes supérieures au panier moyen global (40 ventes)
SELECT
    v.id_vente,
    v.date_vente,
    p.produit,
    v.quantite,
    (v.quantite * p.prix_unitaire) AS ca_vente
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
WHERE (v.quantite * p.prix_unitaire) > (
    SELECT AVG(v2.quantite * p2.prix_unitaire)
    FROM ventes v2
    INNER JOIN produits p2 ON p2.code_produit = v2.code_produit
)
ORDER BY ca_vente DESC, v.id_vente;

-- 2. Clients au-dessus du CA moyen par client (16 clients)
SELECT
    t.code_client,
    c.client,
    c.segment,
    t.ca_client
FROM (
    SELECT v.code_client, SUM(v.quantite * p.prix_unitaire) AS ca_client
    FROM ventes v
    INNER JOIN produits p ON p.code_produit = v.code_produit
    GROUP BY v.code_client
) AS t
INNER JOIN clients c ON c.code_client = t.code_client
WHERE t.ca_client > (
    SELECT AVG(s.ca_client)
    FROM (
        SELECT v2.code_client, SUM(v2.quantite * p2.prix_unitaire) AS ca_client
        FROM ventes v2
        INNER JOIN produits p2 ON p2.code_produit = v2.code_produit
        GROUP BY v2.code_client
    ) AS s
)
ORDER BY t.ca_client DESC, t.code_client;

-- 3. Clients ayant au moins une commande de 5 unités (8 clients)
SELECT c.code_client, c.client, c.segment, c.code_region
FROM clients c
WHERE EXISTS (
    SELECT 1
    FROM ventes v
    WHERE v.code_client = c.code_client
      AND v.quantite = 5
)
ORDER BY c.code_client;

-- 4. Clients sans vente (0) et produits jamais vendus (3) avec NOT EXISTS
SELECT c.code_client, c.client FROM clients c
WHERE NOT EXISTS (SELECT 1 FROM ventes v WHERE v.code_client = c.code_client);

SELECT p.code_produit, p.produit, p.categorie, p.prix_unitaire
FROM produits p
WHERE NOT EXISTS (SELECT 1 FROM ventes v WHERE v.code_produit = p.code_produit)
ORDER BY p.code_produit;$sol5$,
    is_published = TRUE
FROM target_module tm
WHERE e.course_id = tm.course_id
  AND e.module_id = tm.module_id
  AND e.slug = 'clients-au-dessus-moyenne';

-- Ressource théorique enrichie du Module 5
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 5
)
UPDATE public.theory_resources r
SET
    summary = 'Aide-mémoire complet sur les sous-requêtes scalaires, tables dérivées dans FROM, IN, EXISTS et NOT EXISTS.',
    content_md = $res5$### Aide-mémoire rapide du Module 5

- **Sous-requête scalaire** : renvoie **1 ligne × 1 colonne** (`WHERE ca > (SELECT AVG(ca) ...)`).
- **Table dérivée** : `FROM (SELECT ... GROUP BY ...) AS t` — alias obligatoire en PostgreSQL.
- **`EXISTS (SELECT 1 ...)`** : teste la présence d'au moins une correspondance sans jamais dupliquer les lignes principales.
- **`NOT EXISTS`** : toujours préférable à `NOT IN (SELECT ...)` car 100 % immunisé contre les valeurs `NULL`.

### Documentation officielle PostgreSQL

- [Expressions de sous-requêtes (EXISTS, IN, ANY, ALL)](https://www.postgresql.org/docs/current/functions-subquery.html)
- [Sous-requêtes scalaires PostgreSQL](https://www.postgresql.org/docs/current/sql-expressions.html#SQL-SYNTAX-SCALAR-SUBQUERIES)$res5$,
    is_published = TRUE
FROM target_module tm
WHERE r.course_id = tm.course_id
  AND r.module_id = tm.module_id
  AND r.slug = 'postgresql-subqueries';

-- QCM enrichi du Module 5 (6 questions équilibrées A/B/C/D, is_active = TRUE)
WITH target_module AS (
    SELECT m.id
    FROM public.modules m
    JOIN public.courses c ON c.id = m.course_id
    WHERE c.slug = 'sql-data-analyst' AND m.order_index = 5
),
seed(order_index, question_type, question, options, answer, difficulty, skill, explanation) AS (
    VALUES
    (
        1, 'qcm',
        'Que doit retourner une sous-requête scalaire utilisée après un opérateur > ou = ?',
        jsonb_build_array('A) Plusieurs colonnes obligatoirement', 'B) Exactement une valeur unique (au plus 1 ligne et 1 colonne)', 'C) Au moins 10 lignes', 'D) Toujours une valeur booléenne'),
        'B', 'debutant', 'Sous-requêtes scalaires',
        'Une sous-requête scalaire doit retourner au maximum une ligne et une colonne, sinon PostgreSQL renvoie une erreur.'
    ),
    (
        2, 'comprehension',
        'Pourquoi préfère-t-on généralement NOT EXISTS à NOT IN (SELECT ...) en entreprise ?',
        jsonb_build_array('A) NOT IN est interdit sur PostgreSQL', 'B) NOT EXISTS trie automatiquement par ordre décroissant', 'C) NOT EXISTS gère proprement les valeurs NULL, alors qu''un seul NULL dans NOT IN vide tout le résultat', 'D) NOT EXISTS crée un index automatiquement'),
        'C', 'intermediaire', 'NOT EXISTS vs NOT IN',
        'En présence d''un seul NULL dans la sous-requête, NOT IN s''évalue à UNKNOWN et renvoie 0 ligne, contrairement à NOT EXISTS.'
    ),
    (
        3, 'true_false',
        'En PostgreSQL, une sous-requête placée dans la clause FROM (table dérivée) doit obligatoirement avoir un alias.',
        jsonb_build_array('A) Vrai (ex. FROM (SELECT ...) AS t)', 'B) Faux, l''alias est toujours facultatif', 'C) Vrai uniquement avec ORDER BY', 'D) Faux si on utilise GROUP BY'),
        'A', 'debutant', 'Tables dérivées',
        'PostgreSQL exige un alias sur toute sous-requête dans FROM afin de pouvoir référencer ses colonnes.'
    ),
    (
        4, 'comprehension',
        'Quel avantage clé offre WHERE EXISTS (SELECT 1 FROM ventes v WHERE v.code_client = c.code_client) par rapport à un INNER JOIN ?',
        jsonb_build_array('A) Il affiche automatiquement toutes les colonnes de ventes', 'B) Il remplace les valeurs NULL par 0', 'C) Il additionne les montants de ventes', 'D) Il filtre les clients ayant acheté sans jamais dupliquer les lignes clients'),
        'D', 'intermediaire', 'EXISTS vs JOIN',
        'EXISTS réalise une semi-jointure qui conserve 1 seule ligne par client même s''il a passé 10 commandes.'
    ),
    (
        5, 'qcm',
        'Qu''est-ce qui caractérise une sous-requête corrélée ?',
        jsonb_build_array('A) Elle référence une colonne de la requête principale extérieure', 'B) Elle utilise obligatoirement LIMIT 1', 'C) Elle ne peut jamais contenir de WHERE', 'D) Elle s''exécute uniquement sur des nombres entiers'),
        'A', 'intermediaire', 'Sous-requêtes corrélées',
        'Une sous-requête corrélée dépend de la ligne courante de la requête externe (ex. WHERE v.code_client = c.code_client).'
    ),
    (
        6, 'mini_challenge',
        'Comment calculer les clients dont le CA cumulé dépasse le CA moyen par client avec des sous-requêtes ?',
        jsonb_build_array('A) WHERE SUM(ca) > AVG(ca) directement sans sous-requête', 'B) Agréger le CA par client dans une table dérivée, puis comparer t.ca_client à la moyenne de cette table dérivée', 'C) Utiliser DELETE puis SELECT', 'D) Utiliser DISTINCT sur ventes'),
        'B', 'avance', 'Agrégation en deux étapes',
        'SQL interdit AVG(SUM(...)) au même niveau : on agrège d''abord par client dans une table dérivée, puis on compare chaque CA client à la moyenne.'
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
-- VÉRIFICATION FINALE DES MODULES 3, 4 ET 5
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
WHERE c.slug = 'sql-data-analyst' AND m.order_index IN (3, 4, 5)
ORDER BY m.order_index, l.order_index;
