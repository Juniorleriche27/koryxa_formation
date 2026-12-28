-- ============================================================================
-- KORYXA FORMATION — SQL DATA ANALYST (POSTGRESQL)
-- Enrichissement approfondi des MODULES 1 et 2 (qualité formateur senior)
--   • Module 1 (order_index = 1) : Sélectionner, filtrer et trier
--   • Module 2 (order_index = 2) : Calculer et transformer les valeurs
-- À exécuter dans le SQL Editor Supabase (idempotent, conserve is_published = TRUE)
-- ============================================================================

-- ============================================================================
-- PARTIE 1 — MODULE 1 : SÉLECTIONNER, FILTRER ET TRIER (order_index = 1)
-- ============================================================================

WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 1
),
lesson_updates(slug, title, summary, order_index, estimated_minutes, objectives, content_md, validation_prompt) AS (
    VALUES
    (
        'filtrer-avec-where',
        'Filtrer avec WHERE',
        'Maîtriser la clause WHERE comme un analyste pro : opérateurs de comparaison, priorité AND/OR avec parenthèses, listes IN, plages BETWEEN et recherches textuelles LIKE/ILIKE.',
        0,
        50,
        '["Comprendre l''ordre réel d''exécution d''une requête SQL (FROM → WHERE → SELECT → ORDER BY)", "Filtrer nombres, textes et dates avec les opérateurs =, <>, >, >=, <, <=", "Combiner AND, OR et NOT sans tomber dans le piège de la priorité des opérateurs", "Utiliser efficacement IN, NOT IN, BETWEEN, LIKE et ILIKE sur nos vraies tables formation_sql"]'::jsonb,
        $m1l0$# Filtrer avec WHERE

## 1. Mise en situation : passer de la table brute à la réponse métier

Dans le Module 0, tu as appris à explorer une table avec `SELECT ... FROM ... LIMIT 10;`. Mais en entreprise, aucun manager ne te demande jamais « affiche-moi toute la table `ventes` ». Les vraies questions sont toujours **ciblées** :

- *« Donne-moi uniquement les ventes de janvier 2026 où la quantité est supérieure ou égale à 4. »*
- *« Extrais tous nos clients PME et Grands comptes basés à Dakar (`R01`) ou Thiès (`R02`). »*
- *« Liste les produits dont le prix dépasse 180 000 FCFA hors catégorie Mobilier. »*

En SQL, c'est la clause **`WHERE`** qui joue le rôle du filtre de précision. Elle examine chaque ligne de la table une par une et ne garde que celles pour lesquelles ta condition est **VRAIE**.

---

## 2. Le secret à connaître tout de suite : l'ordre d'exécution de SQL

Tu écris ta requête dans cet ordre :
```sql
SELECT ...
FROM ...
WHERE ...
ORDER BY ...
LIMIT ...
```

Mais PostgreSQL **ne l'exécute pas dans cet ordre** ! Voici l'ordre réel dans lequel le moteur travaille :

| Étape | Clause exécutée | Ce que fait PostgreSQL concrètement |
|---|---|---|
| **1** | `FROM` | Il ouvre la table source (ex. `produits`). |
| **2** | `WHERE` | Il filtre les lignes **avant** de calculer le `SELECT`. |
| **3** | `SELECT` | Il calcule les colonnes demandées et crée les alias (`AS ...`). |
| **4** | `ORDER BY` | Il trie le résultat final (ici, les alias existent déjà). |
| **5** | `LIMIT` | Il ne conserve que les N premières lignes. |

### Conséquence pratique énorme (piège n°1 des débutants)

Si tu écris ceci, PostgreSQL te renvoie une erreur (`column "marge_unitaire" does not exist`) :

```sql
-- ERREUR : l'alias marge_unitaire n'existe pas encore au moment du WHERE !
SELECT
    produit,
    (prix_unitaire - cout_unitaire) AS marge_unitaire
FROM produits
WHERE marge_unitaire >= 60000;
```

**La bonne façon de faire** : répéter l'expression brute dans le `WHERE` (plus tard, dans le Module 6, tu verras aussi comment éviter cette répétition grâce aux CTE `WITH`) :

```sql
-- CORRECT :
SELECT
    produit,
    prix_unitaire,
    cout_unitaire,
    (prix_unitaire - cout_unitaire) AS marge_unitaire
FROM produits
WHERE (prix_unitaire - cout_unitaire) >= 60000;
```

Résultat exact sur notre table `produits` :

| produit | prix_unitaire | cout_unitaire | marge_unitaire |
|---|---:|---:|---:|
| Laptop Pro 14 | 525000 | 385000 | 140000 |

---

## 3. Les 6 opérateurs de comparaison fondamentaux

| Opérateur | Signification | Exemple concret sur `formation_sql` |
|---|---|---|
| `=` | Égal à | `WHERE segment = 'PME'` |
| `<>` ou `!=` | Différent de (`<>` est le standard SQL) | `WHERE categorie <> 'Accessoires'` |
| `>` | Strictement supérieur à | `WHERE prix_unitaire > 200000` |
| `>=` | Supérieur ou égal à | `WHERE quantite >= 4` |
| `<` | Strictement inférieur à | `WHERE cout_unitaire < 150000` |
| `<=` | Inférieur ou égal à | `WHERE date_vente <= '2026-01-31'` |

### Règle d'or sur les guillemets en SQL

- Les **textes** et les **dates** s'écrivent **toujours entre guillemets simples** : `'PME'`, `'En ligne'`, `'2026-01-15'`.
- Les **nombres** s'écrivent **sans guillemets** : `200000`, `4`.
- En PostgreSQL, la comparaison `=` sur du texte est **sensible à la casse** : `'pme'` ≠ `'PME'`, et `'Dakar'` ≠ `'dakar'`.

---

## 4. Combiner des conditions avec `AND`, `OR`, `NOT` (et le piège des parenthèses)

- **`AND`** : **toutes** les conditions doivent être vraies en même temps (filtre plus strict → moins de lignes).
- **`OR`** : **au moins une** des conditions doit être vraie (filtre plus large → plus de lignes).
- **`NOT`** : inverse la condition (ex. `WHERE NOT (canal = 'Boutique')`).

### Le piège mortel de la priorité `AND` avant `OR`

Tout comme la multiplication passe avant l'addition en mathématiques (`2 + 3 * 4 = 14`), en SQL **`AND` est toujours évalué avant `OR`**.

Regarde ce qui se passe si un analyste veut **« les clients PME ou Grands comptes qui habitent dans la région R01 (Dakar) »** et oublie les parenthèses :

```sql
-- PIÈGE : SQL lit ça comme : segment = 'PME' OU (segment = 'Grand compte' ET code_region = 'R01') !
-- Résultat FAUX : il te renvoie TOUS les PME de toutes les régions (R01, R02, R03, R04) !
SELECT code_client, client, segment, code_region
FROM clients
WHERE segment = 'PME'
   OR segment = 'Grand compte'
  AND code_region = 'R01';
```

**La version fiable avec parenthèses explicites** :

```sql
-- CORRECT : les parenthèses verrouillent la logique métier
SELECT code_client, client, segment, code_region
FROM clients
WHERE (segment = 'PME' OR segment = 'Grand compte')
  AND code_region = 'R01';
```

> **Réflexe de pro** : dès qu'une clause `WHERE` mélange `AND` et `OR`, ajoute **toujours** des parenthèses, même si tu penses connaître la priorité. Ton collègue qui relira la requête dans 6 mois te remerciera.

---

## 5. Les 3 opérateurs qui rendent tes requêtes propres et lisibles

### A. `IN` et `NOT IN` — Tester une liste de valeurs

Au lieu d'écrire `WHERE code_region = 'R01' OR code_region = 'R02'`, utilise `IN` :

```sql
SELECT
    code_client,
    client,
    segment,
    code_region
FROM clients
WHERE segment IN ('PME', 'Grand compte')
  AND code_region IN ('R01', 'R02');
```

Sur nos 40 clients, cette requête renvoie exactement **14 clients** (8 `Grand compte` et 6 `PME` répartis sur Dakar `R01` et Thiès `R02`). C'est court, lisible, et sans aucun risque d'erreur de parenthèses.

Tu peux aussi exclure une liste avec `NOT IN` :

```sql
SELECT code_produit, produit, categorie, prix_unitaire
FROM produits
WHERE categorie NOT IN ('Accessoires', 'Mobilier');
```

*(Attention : si une liste `NOT IN` contient un `NULL`, le résultat devient vide. Nous verrons pourquoi dans la Leçon 2 !)*

### B. `BETWEEN ... AND ...` — Filtrer un intervalle (bornes INCLUSES)

`BETWEEN a AND b` est strictement équivalent à `>= a AND <= b`. **Les deux bornes sont incluses.**

```sql
-- Toutes les ventes de janvier 2026 avec une quantité d'au moins 4 unités
SELECT
    id_vente,
    date_vente,
    code_produit,
    code_client,
    quantite,
    canal
FROM ventes
WHERE date_vente BETWEEN '2026-01-01' AND '2026-01-31'
  AND quantite >= 4
ORDER BY date_vente;
```

Extrait réel des résultats obtenus (12 ventes au total sur janvier 2026) :

| id_vente | date_vente | code_produit | code_client | quantite | canal |
|---|---|---|---|---:|---|
| V0003 | 2026-01-03 | P001 | C010 | 4 | Boutique |
| V0004 | 2026-01-04 | P003 | C013 | 5 | En ligne |
| V0008 | 2026-01-08 | P005 | C025 | 4 | Partenaire |
| V0009 | 2026-01-09 | P001 | C028 | 5 | Boutique |

> **Astuce pro pour les dates avec heure (`TIMESTAMP`)** : sur une colonne `date` pure comme `date_vente`, `BETWEEN '2026-01-01' AND '2026-01-31'` est parfait. En revanche, si en entreprise tu travailles sur un `TIMESTAMP` (date + heure `2026-01-31 14:35:00`), préfère toujours :
> `WHERE created_at >= '2026-01-01' AND created_at < '2026-02-01'` afin de ne jamais perdre les transactions du dernier jour après minuit !

### C. `LIKE` et `ILIKE` — Rechercher un motif dans du texte

Quand tu ne connais pas le texte exact mais seulement une partie (un préfixe, un mot-clé, un domaine d'email), utilise `LIKE` avec deux jokers :

- **`%`** : remplace **0, 1 ou plusieurs caractères** quelconques.
- **`_`** : remplace **exactement 1 caractère** quelconque.

Exemples concrets sur notre base :

```sql
-- 1. Produits dont le nom contient "Pro" ou commence par "Laptop"
SELECT code_produit, produit, prix_unitaire
FROM produits
WHERE produit LIKE 'Laptop%';

-- 2. Clients dont le libellé contient "01" (Client 001, Client 010 à Client 019 → 11 clients)
SELECT code_client, client, email
FROM clients
WHERE client LIKE '%01%';

-- 3. En PostgreSQL, ILIKE ignore les majuscules/minuscules :
SELECT code_produit, produit
FROM produits
WHERE produit ILIKE '%laser%';
```

| Motif | Ce qu'il capture | Exemple qui matche |
|---|---|---|
| `'Laptop%'` | Commence par `Laptop` | `'Laptop Pro 14'` |
| `'%Laser'` | Se termine par `Laser` | `'Imprimante Laser'` |
| `'%@example.com'` | Tous les emails du domaine `example.com` | `'client004@example.com'` |
| `'C0_4'` | `C0`, un caractère quelconque, puis `4` | `'C004'`, `'C014'`, `'C024'`, `'C034'` |

---

## 6. Les erreurs classiques à éviter

- **Oublier les parenthèses avec `AND` + `OR`** : c'est la cause n°1 de chiffres faux dans les extractions commerciales.
- **Utiliser un alias du `SELECT` dans le `WHERE`** : impossible car `WHERE` s'exécute avant `SELECT`.
- **Écrire `WHERE canal = En ligne` sans guillemets simples** : SQL croit que `En` est un nom de colonne et renvoie une erreur de syntaxe.
- **Confondre `LIKE` (sensible à la casse en PostgreSQL) et `ILIKE` (insensible à la casse)** : si un utilisateur cherche `'dakar'` alors que la base stocke `'Dakar'`, `LIKE '%dakar%'` renverra 0 ligne en PostgreSQL !

---

## 7. Mini auto-vérification (teste-toi avant la Leçon 2)

1. **Question** : Pourquoi `WHERE segment = 'PME' OR segment = 'Grand compte' AND code_region = 'R01'` renvoie-t-il trop de lignes ?
   - **Réponse** : Parce que `AND` est prioritaire sur `OR`. SQL filtre `(segment = 'Grand compte' AND code_region = 'R01')` puis ajoute **tous** les clients `PME` de toutes les régions. Il faut écrire `WHERE (segment = 'PME' OR segment = 'Grand compte') AND code_region = 'R01'`, ou mieux : `WHERE segment IN ('PME', 'Grand compte') AND code_region = 'R01'`.
2. **Question** : Avec `WHERE prix_unitaire BETWEEN 145000 AND 210000`, est-ce que le produit `Chaise Ergo` (145 000) et `Imprimante Laser` (210 000) sont inclus ?
   - **Réponse** : Oui ! `BETWEEN` inclut toujours ses deux bornes (`>= 145000 AND <= 210000`).
3. **Question** : Pourquoi ne peut-on pas filtrer directement sur un alias défini dans le `SELECT` à l'intérieur du `WHERE` ?
   - **Réponse** : Parce que le moteur SQL exécute `FROM` puis `WHERE` **avant** d'évaluer le `SELECT`. L'alias n'existe donc pas encore au moment du filtrage.$m1l0$,
        'Explique pourquoi mélanger AND et OR sans parenthèses peut fausser un rapport, et comment réécrire proprement ce filtre avec IN.'
    ),
    (
        'trier-dedoublonner-null',
        'Trier, dédupliquer et gérer NULL',
        'Ordonner proprement tes résultats avec ORDER BY, paginer avec LIMIT/OFFSET, dédupliquer intelligemment avec DISTINCT et maîtriser les pièges de la valeur NULL.',
        1,
        45,
        '["Trier sur une ou plusieurs colonnes en ordre croissant (ASC) et décroissant (DESC)", "Comprendre pourquoi l''alias fonctionne dans ORDER BY et paginer de façon déterministe", "Utiliser DISTINCT à bon escient sans masquer une erreur de jointure", "Tester proprement les valeurs absentes avec IS NULL, IS NOT NULL et NULLS LAST"]'::jsonb,
        $m1l1$# Trier, dédupliquer et gérer NULL

## 1. Pourquoi tu dois TOUJOURS imposer un `ORDER BY`

Une erreur très fréquente consiste à croire que PostgreSQL stocke les lignes dans un ordre figé. **C'est faux.** Sans clause `ORDER BY`, une base de données est libre de te renvoyer les lignes dans n'importe quel ordre (qui peut même changer après une mise à jour ou un `VACUUM`).

Si tu fais un Top 5 des produits ou une extraction client pour un directeur commercial, **le tri explicite avec `ORDER BY` est obligatoire**.

---

## 2. Maîtriser `ORDER BY` : simple, multi-colonnes et par alias

### A. `ASC` (croissant) vs `DESC` (décroissant)

- **`ASC`** (par défaut, même si tu ne l'écris pas) : de A à Z, du plus petit au plus grand, de la date la plus ancienne à la plus récente.
- **`DESC`** : de Z à A, du plus grand au plus petit, de la date la plus récente à la plus ancienne.

```sql
-- Classer notre catalogue du produit le plus cher au moins cher
SELECT
    code_produit,
    produit,
    categorie,
    prix_unitaire
FROM produits
ORDER BY prix_unitaire DESC;
```

Résultat exact sur notre base :

| code_produit | produit | categorie | prix_unitaire |
|---|---|---|---:|
| P001 | Laptop Pro 14 | Informatique | 525000 |
| P003 | Imprimante Laser | Bureautique | 210000 |
| P002 | Écran 27 pouces | Informatique | 185000 |
| P005 | Bureau Compact | Mobilier | 175000 |
| P004 | Chaise Ergo | Mobilier | 145000 |
| P006 | Casque USB | Accessoires | 35000 |

### B. Le tri multi-colonnes (départager les ex-aequo)

Tu peux combiner plusieurs colonnes séparées par des virgules. PostgreSQL trie d'abord sur la 1re colonne, puis départage les égalités grâce à la 2e, et ainsi de suite :

```sql
-- Trier les clients par segment (A→Z), puis par région (R01→R04), puis par nom
SELECT
    code_client,
    client,
    segment,
    code_region
FROM clients
WHERE segment IN ('PME', 'Grand compte')
  AND code_region IN ('R01', 'R02')
ORDER BY segment ASC, code_region ASC, client ASC;
```

Extrait réel des 6 premières lignes (sur 14) :

| code_client | client | segment | code_region |
|---|---|---|---|
| C004 | Client 004 | Grand compte | R01 |
| C016 | Client 016 | Grand compte | R01 |
| C028 | Client 028 | Grand compte | R01 |
| C040 | Client 040 | Grand compte | R01 |
| C001 | Client 001 | Grand compte | R02 |
| C013 | Client 013 | Grand compte | R02 |

> **Attention** : le mot-clé `DESC` ne s'applique qu'à **la colonne juste avant lui**. Dans `ORDER BY categorie ASC, prix_unitaire DESC`, les catégories sont triées de A à Z et, à l'intérieur de chaque catégorie, les produits sont triés du plus cher au moins cher.

### C. Trier par un alias calculé et paginer avec `LIMIT` / `OFFSET`

Contrairement au `WHERE`, **`ORDER BY` s'exécute APRÈS `SELECT`**. Tu peux donc trier directement sur un alias que tu viens de créer :

```sql
SELECT
    produit,
    prix_unitaire,
    cout_unitaire,
    (prix_unitaire - cout_unitaire) AS marge_unitaire
FROM produits
ORDER BY marge_unitaire DESC
LIMIT 3;
```

Et si tu veux afficher les résultats **page par page** (ex. clients 11 à 20), tu combines `ORDER BY`, `LIMIT` (combien de lignes) et `OFFSET` (combien de lignes ignorer) :

```sql
SELECT code_client, client, segment, code_region
FROM clients
ORDER BY code_client ASC
LIMIT 10 OFFSET 10;
```

---

## 3. Dédupliquer avec `DISTINCT` (et éviter le faux réflexe)

Parfois, tu veux connaître la **liste des valeurs uniques** présentes dans une colonne (par exemple : *« Quels sont tous les canaux de vente utilisés dans la table `ventes` ? »*).

```sql
SELECT DISTINCT canal
FROM ventes
ORDER BY canal;
```

Résultat (3 lignes au lieu de 120) :

| canal |
|---|
| Boutique |
| En ligne |
| Partenaire |

### Comment `DISTINCT` agit sur plusieurs colonnes

`DISTINCT` s'applique toujours à **la ligne entière retournée** (la combinaison de toutes les colonnes du `SELECT`), jamais à une seule colonne isolée :

```sql
-- Toutes les combinaisons uniques (segment, code_region) existantes
SELECT DISTINCT segment, code_region
FROM clients
ORDER BY segment, code_region;
```

### Le piège n°1 en entreprise : `DISTINCT` utilisé comme cache-misère

Retiens cette règle d'or que tout Lead Data te demandera :

> **Ne mets JAMAIS `SELECT DISTINCT` pour "corriger" une requête qui te renvoie mystérieusement des doublons après une jointure.**

Si tu avais 120 ventes et qu'après une jointure tu te retrouves avec 240 lignes, `DISTINCT` va masquer le symptôme visuellement mais tes sommes (`SUM`) resteront fausses ou ta logique restera cassée. On utilise `DISTINCT` **uniquement** quand l'intention métier est réellement d'extraire une liste de valeurs uniques (canaux, villes, catégories, clients actifs).

---

## 4. Comprendre `NULL` : la notion qui piège 80 % des débutants

En SQL, **`NULL` ne veut pas dire `0`**, et **`NULL` ne veut pas dire `''` (texte vide)**.

`NULL` signifie : **« valeur inconnue, absente ou non renseignée »**.

Imagine un dossier client où le commercial n'a pas saisi l'email :
- Est-ce que son email est égal à `'client001@example.com'` ? **On ne sait pas (`UNKNOWN`)**.
- Est-ce que son email est égal à `NULL` ? En SQL, comparer deux inconnus (`NULL = NULL`) ne renvoie **pas `TRUE`**, mais **`UNKNOWN`** !

### Conséquence directe dans `WHERE`

```sql
-- FAUX : renvoie TOUJOURS 0 ligne, même s'il y a 500 emails manquants !
SELECT code_client, client
FROM clients
WHERE email = NULL;

-- FAUX AUSSI : renvoie TOUJOURS 0 ligne !
SELECT code_client, client
FROM clients
WHERE email <> NULL;
```

### Les seuls opérateurs valides pour tester `NULL`

Tu dois **obligatoirement** utiliser `IS NULL` et `IS NOT NULL` :

```sql
-- 1. Contrôle qualité : détecter les clients sans email renseigné
SELECT code_client, client, email
FROM clients
WHERE email IS NULL;

-- 2. Lister uniquement les clients contactables par email
SELECT code_client, client, email
FROM clients
WHERE email IS NOT NULL
ORDER BY code_client
LIMIT 10;
```

*(Dans notre base propre `formation_sql`, `WHERE email IS NULL` renvoie `0` ligne — preuve que notre contrôle qualité passe ! En entreprise, cette requête est l'une des premières que tu lances sur chaque nouvelle table.)*

### Bonus PostgreSQL : maîtriser `NULL` dans les tris et les comparaisons

1. **Position des `NULL` dans `ORDER BY`** :
   En PostgreSQL, par défaut, `NULL` est considéré comme "plus grand que tout", donc en `ORDER BY ... DESC`, les `NULL` apparaissent **tout en haut** ! Pour les pousser proprement en bas de tableau, ajoute **`NULLS LAST`** :
   ```sql
   SELECT code_client, client, email
   FROM clients
   ORDER BY email DESC NULLS LAST;
   ```
2. **Le piège de `NOT IN` avec `NULL`** :
   Si tu écris `WHERE code_region NOT IN ('R01', NULL)`, SQL traduit ça par `code_region <> 'R01' AND code_region <> NULL` → `UNKNOWN` → **0 ligne retournée** ! Assure-toi toujours qu'il n'y a pas de `NULL` dans un `NOT IN` (ou utilise `IS NOT NULL`).

---

## 5. Mini auto-vérification (teste-toi avant la pratique)

1. **Question** : Pourquoi `WHERE email = NULL` ne trouve-t-il jamais les clients sans email ?
   - **Réponse** : Parce que `NULL` signifie « valeur inconnue ». Toute comparaison avec `=` ou `<>` face à `NULL` donne `UNKNOWN` (jamais `TRUE`). Il faut utiliser `WHERE email IS NULL`.
2. **Question** : Dans `SELECT DISTINCT segment, code_region FROM clients;`, sur quoi porte la déduplication ?
   - **Réponse** : Sur le **couple complet** `(segment, code_region)` — chaque combinaison unique n'apparaît qu'une seule fois.
3. **Question** : Comment afficher les 5 produits les plus rentables (`prix_unitaire - cout_unitaire`) du plus rentable au moins rentable ?
   - **Réponse** : `SELECT produit, (prix_unitaire - cout_unitaire) AS marge_unitaire FROM produits ORDER BY marge_unitaire DESC LIMIT 5;`

---

## 6. Checklist pro du Module 1

- J'ai entouré mes combinaisons `AND` / `OR` de parenthèses explicites (ou utilisé `IN`).
- J'ai vérifié la casse de mes filtres texte (`LIKE` vs `ILIKE`).
- J'ai imposé un `ORDER BY` déterministe avant tout `LIMIT` / `OFFSET`.
- J'ai utilisé `IS NULL` / `IS NOT NULL` pour mes contrôles qualité (jamais `= NULL`).$m1l1$,
        'Pourquoi WHERE email = NULL renvoie-t-il toujours 0 ligne, et pourquoi faut-il se méfier de DISTINCT pour masquer des doublons ?'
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

-- Exercice guidé enrichi du Module 1
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 1
)
UPDATE public.exercises e
SET
    brief_md = $ex1$La direction commerciale prépare une campagne ciblée. Réalise ces **4 extractions propres** directement dans le **Laboratoire SQL interactif** ci-dessous (ou dans ton pgAdmin local) :

1. **Ciblage clients B2B** : sélectionne `code_client`, `client`, `segment`, `code_region` pour les clients des segments `'PME'` ou `'Grand compte'` situés dans les régions `'R01'` (Dakar) ou `'R02'` (Thiès), triés par `segment` puis `client`.
2. **Grosses commandes de janvier 2026** : extrais `id_vente`, `date_vente`, `code_produit`, `quantite`, `canal` pour les ventes réalisées entre le `'2026-01-01'` et le `'2026-01-31'` avec une `quantite >= 4`, triées par `date_vente` croissante.
3. **Audit des canaux uniques** : liste les canaux distincts présents dans la table `ventes` par ordre alphabétique.
4. **Contrôle qualité des emails** : vérifie combien de clients ont un `email IS NULL`, puis recherche tous les clients dont le nom contient `'01'` avec `LIKE`.$ex1$,
    expected_result_md = $exp1$- **Extraction 1** : exactement **14 clients** (`8 Grand compte` suivis de `6 PME`, uniquement sur `R01` et `R02`), triés de façon stable.
- **Extraction 2** : exactement **12 ventes** de janvier 2026 (`V0003` jusqu'à `V0029`), toutes avec quantité 4 ou 5.
- **Extraction 3** : exactement **3 canaux** (`Boutique`, `En ligne`, `Partenaire`).
- **Extraction 4** : `0` email manquant (`IS NULL`), et **11 clients** contenant `'01'` (`Client 001` et `Client 010` à `Client 019`).$exp1$,
    hints = '["Pour la mission 1, utilise segment IN (''PME'', ''Grand compte'') AND code_region IN (''R01'', ''R02'').", "Pour la mission 2, combine date_vente BETWEEN ''2026-01-01'' AND ''2026-01-31'' avec AND quantite >= 4.", "Pour la mission 3 : SELECT DISTINCT canal FROM ventes ORDER BY canal;.", "Pour la mission 4 : utilise WHERE email IS NULL (jamais = NULL) et WHERE client LIKE ''%01%''."]'::jsonb,
    solution_md = $sol1$-- 1. Clients PME et Grands comptes de Dakar (R01) et Thiès (R02)
SELECT code_client, client, segment, code_region
FROM clients
WHERE segment IN ('PME', 'Grand compte')
  AND code_region IN ('R01', 'R02')
ORDER BY segment ASC, client ASC;

-- 2. Ventes de janvier 2026 avec quantité >= 4
SELECT id_vente, date_vente, code_produit, quantite, canal
FROM ventes
WHERE date_vente BETWEEN '2026-01-01' AND '2026-01-31'
  AND quantite >= 4
ORDER BY date_vente ASC;

-- 3. Canaux uniques triés
SELECT DISTINCT canal
FROM ventes
ORDER BY canal ASC;

-- 4. Contrôle qualité emails NULL + recherche motif
SELECT COUNT(*) AS clients_sans_email FROM clients WHERE email IS NULL;
SELECT code_client, client, email FROM clients WHERE client LIKE '%01%' ORDER BY code_client;$sol1$,
    is_published = TRUE
FROM target_module tm
WHERE e.course_id = tm.course_id
  AND e.module_id = tm.module_id
  AND e.slug = 'filtrer-trier-clients';

-- Ressource théorique enrichie du Module 1
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 1
)
UPDATE public.theory_resources r
SET
    summary = 'Aide-mémoire complet sur WHERE, IN, BETWEEN, LIKE/ILIKE, ORDER BY, DISTINCT et IS NULL, avec la documentation officielle PostgreSQL.',
    content_md = $res1$### Aide-mémoire rapide du Module 1

- **Ordre d'exécution SQL** : `FROM` → `WHERE` → `SELECT` → `ORDER BY` → `LIMIT`.
- **Parenthèses obligatoires** dès que tu mélanges `AND` et `OR` (`AND` est toujours prioritaire).
- **Liste & intervalle** : `IN ('A', 'B')` et `BETWEEN a AND b` (bornes incluses).
- **Texte** : `LIKE` (sensible à la casse) vs `ILIKE` (insensible à la casse en PostgreSQL) avec `%` et `_`.
- **NULL** : toujours `IS NULL` / `IS NOT NULL` (jamais `= NULL`) et `NULLS LAST` dans `ORDER BY`.

### Documentation officielle PostgreSQL

- [Clause SELECT, WHERE, ORDER BY et DISTINCT](https://www.postgresql.org/docs/current/sql-select.html)
- [Recherche de motifs LIKE et ILIKE](https://www.postgresql.org/docs/current/functions-matching.html)$res1$,
    is_published = TRUE
FROM target_module tm
WHERE r.course_id = tm.course_id
  AND r.module_id = tm.module_id
  AND r.slug = 'postgresql-select';

-- QCM enrichi du Module 1 (6 questions équilibrées A/B/C/D, is_active = TRUE)
WITH target_module AS (
    SELECT m.id
    FROM public.modules m
    JOIN public.courses c ON c.id = m.course_id
    WHERE c.slug = 'sql-data-analyst' AND m.order_index = 1
),
seed(order_index, question_type, question, options, answer, difficulty, skill, explanation) AS (
    VALUES
    (
        1, 'qcm',
        'Quel opérateur permet de tester proprement si une colonne appartient à une liste de valeurs ?',
        jsonb_build_array('A) LIKE', 'B) IN', 'C) BETWEEN', 'D) IS NULL'),
        'B', 'debutant', 'Filtres WHERE',
        'IN (ex. code_region IN (''R01'', ''R02'')) compare proprement une colonne à une liste de valeurs.'
    ),
    (
        2, 'comprehension',
        'Dans une clause WHERE combinant AND et OR sans parenthèses, quel opérateur est évalué en premier par SQL ?',
        jsonb_build_array('A) OR toujours en premier', 'B) De gauche à droite uniquement', 'C) AND est toujours prioritaire sur OR', 'D) PostgreSQL rejette la requête'),
        'C', 'intermediaire', 'Priorité logique',
        'AND a toujours priorité sur OR. Il faut donc entourer les groupes OR de parenthèses pour éviter des résultats faux.'
    ),
    (
        3, 'comprehension',
        'Comment détecter les clients dont l''adresse email est absente (NULL) en SQL ?',
        jsonb_build_array('A) WHERE email = NULL', 'B) WHERE email == ''''', 'C) WHERE email LIKE ''NULL''', 'D) WHERE email IS NULL'),
        'D', 'debutant', 'Gestion de NULL',
        'NULL représente une valeur inconnue : toute égalité (= NULL) renvoie UNKNOWN. Seul IS NULL fonctionne.'
    ),
    (
        4, 'true_false',
        'On peut utiliser un alias créé dans le SELECT directement dans la clause WHERE.',
        jsonb_build_array('A) Faux, car WHERE s''exécute avant SELECT', 'B) Vrai dans tous les cas', 'C) Vrai uniquement avec LIMIT', 'D) Vrai uniquement sur du texte'),
        'A', 'intermediaire', 'Ordre d''exécution SQL',
        'SQL exécute FROM puis WHERE avant SELECT. L''alias n''existe donc pas encore dans WHERE (mais il existe dans ORDER BY).'
    ),
    (
        5, 'qcm',
        'Quelle est la différence entre LIKE et ILIKE en PostgreSQL ?',
        jsonb_build_array('A) ILIKE ne fonctionne que sur les nombres', 'B) ILIKE effectue une recherche insensible aux majuscules/minuscules', 'C) LIKE supprime automatiquement les doublons', 'D) Aucune différence'),
        'B', 'intermediaire', 'Recherche textuelle',
        'En PostgreSQL, LIKE est sensible à la casse alors que ILIKE ignore la casse (''Dakar'' matche ''%dakar%'').'
    ),
    (
        6, 'mini_challenge',
        'Quelle clause trie les produits du plus cher au moins cher et affiche uniquement le Top 3 ?',
        jsonb_build_array('A) ORDER BY prix_unitaire ASC LIMIT 3', 'B) GROUP BY prix_unitaire LIMIT 3', 'C) ORDER BY prix_unitaire DESC LIMIT 3', 'D) DISTINCT prix_unitaire LIMIT 3'),
        'C', 'avance', 'Tri et pagination',
        'ORDER BY prix_unitaire DESC place les valeurs les plus élevées en premier, puis LIMIT 3 garde les 3 premiers.'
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
-- PARTIE 2 — MODULE 2 : CALCULER ET TRANSFORMER LES VALEURS (order_index = 2)
-- ============================================================================

WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 2
),
lesson_updates(slug, title, summary, order_index, estimated_minutes, objectives, content_md, validation_prompt) AS (
    VALUES
    (
        'expressions-case-coalesce',
        'Créer des expressions avec CASE et COALESCE',
        'Transformer des données brutes en indicateurs métier : calculs exacts sans division entière, protection NULLIF, segmentation métier avec CASE WHEN et valeurs par défaut maîtrisées avec COALESCE.',
        0,
        50,
        '["Écrire des expressions arithmétiques fiables et éviter les pièges de la division entière et de la division par zéro (NULLIF)", "Traduire une règle métier en catégories exploitables avec CASE WHEN ... THEN ... ELSE ... END", "Comprendre l''ordre d''évaluation des branches CASE pour éviter les bugs de seuils", "Remplacer proprement les valeurs absentes avec COALESCE sans fausser les moyennes métier"]'::jsonb,
        $m2l0$# Créer des expressions avec CASE et COALESCE

## 1. Mise en situation : la donnée brute ne suffit jamais au décideur

Dans notre table `ventes`, nous avons la `quantite`. Dans `produits`, nous avons `prix_unitaire` et `cout_unitaire`.

Mais quand le directeur financier ouvre son tableau de bord lundi matin, il ne veut pas faire des soustractions de tête. Il veut lire directement :
- le **chiffre d'affaires** (`quantite * prix_unitaire`),
- la **marge générée** (`quantite * (prix_unitaire - cout_unitaire)`),
- le **taux de marge en %**,
- et un **statut de rentabilité clair** : `'Fort'`, `'Moyen'` ou `'Faible'`.

C'est tout l'objectif de ce module : transformer des colonnes brutes en **colonnes métier prêtes pour la décision**, directement dans SQL.

---

## 2. Calculs numériques en SQL : les 2 pièges qui plantent les analyses

Les quatre opérations de base (`+`, `-`, `*`, `/`) fonctionnent comme en mathématiques, avec les parenthèses prioritaires. Mais en SQL (et particulièrement en PostgreSQL), **deux pièges classiques** peuvent ruiner un KPI :

### Piège n°1 : la division entière (`5 / 2 = 2`)

En PostgreSQL, si tu divises un **entier** par un **entier**, le moteur tronque brutalement les décimales :
- `3 / 4` renvoie **`0`** (et non `0.75` !).
- `140000 / 525000` (si ce sont des `integer`) renvoie **`0`** !

**La solution de pro** : force toujours au moins un terme en décimal (`100.0` ou `::numeric`) et arrondis proprement avec `ROUND(..., 1)` :

```sql
SELECT
    code_produit,
    produit,
    prix_unitaire,
    cout_unitaire,
    (prix_unitaire - cout_unitaire) AS marge_unitaire,
    ROUND(((prix_unitaire - cout_unitaire) * 100.0) / NULLIF(prix_unitaire, 0), 1) AS taux_marge_pct
FROM produits
ORDER BY taux_marge_pct DESC;
```

Résultat exact sur nos 6 produits :

| code_produit | produit | prix_unitaire | cout_unitaire | marge_unitaire | taux_marge_pct |
|---|---|---:|---:|---:|---:|
| P006 | Casque USB | 35000 | 21000 | 14000 | 40.0 |
| P004 | Chaise Ergo | 145000 | 92000 | 53000 | 36.6 |
| P005 | Bureau Compact | 175000 | 118000 | 57000 | 32.6 |
| P002 | Écran 27 pouces | 185000 | 132000 | 53000 | 28.6 |
| P001 | Laptop Pro 14 | 525000 | 385000 | 140000 | 26.7 |
| P003 | Imprimante Laser | 210000 | 158000 | 52000 | 24.8 |

Regarde l'insight métier qui saute immédiatement aux yeux : le `Laptop Pro 14` dégage la plus grosse marge en valeur (`140 000 FCFA`), mais c'est le `Casque USB` (`40,0 %`) et la `Chaise Ergo` (`36,6 %`) qui ont les meilleurs **taux de marge** !

### Piège n°2 : la division par zéro (`ERROR: division by zero`)

En entreprise, il suffit d'**une seule ligne** où `prix_unitaire = 0` (un échantillon offert, un produit en test) pour faire **planter toute ta requête** de 500 000 lignes.

**Le réflexe défensif obligatoire** : **`NULLIF(denominateur, 0)`**.
- Si `prix_unitaire` vaut `525000`, `NULLIF(525000, 0)` renvoie `525000`.
- Si `prix_unitaire` vaut `0`, `NULLIF(0, 0)` renvoie `NULL`, et en SQL `quelque_chose / NULL` renvoie **`NULL` sans jamais planter** !

---

## 3. Catégoriser et traduire les règles métier avec `CASE WHEN`

`CASE` est l'équivalent du `SI(...)` d'Excel ou du `if / elif / else` de Python, directement dans ton `SELECT` (ou même dans un `ORDER BY` / `GROUP BY`).

### Anatomie complète de `CASE`

```sql
CASE
    WHEN condition_1 THEN resultat_1
    WHEN condition_2 THEN resultat_2
    ELSE resultat_par_defaut
END AS nom_colonne
```

### Exemple concret sur nos 120 ventes réelles

La direction veut classer chaque transaction selon la marge générée :
- **`Fort`** si la marge est **≥ 300 000 FCFA**,
- **`Moyen`** si la marge est comprise entre **150 000 et 299 999 FCFA**,
- **`Faible`** si la marge est **< 150 000 FCFA**.

```sql
SELECT
    v.id_vente,
    v.date_vente,
    p.produit,
    v.quantite,
    (v.quantite * p.prix_unitaire) AS chiffre_affaires,
    (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge,
    CASE
        WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 300000 THEN 'Fort'
        WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 150000 THEN 'Moyen'
        ELSE 'Faible'
    END AS statut_marge
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
ORDER BY marge DESC, v.id_vente
LIMIT 8;
```

Sur l'ensemble de nos 120 ventes, cette règle produit une segmentation nette et exploitable :
- **`Fort`** : **24 ventes** (marges de `420 000` à `700 000` FCFA)
- **`Moyen`** : **56 ventes** (marges de `156 000` à `285 000` FCFA)
- **`Faible`** : **40 ventes** (marges de `52 000` à `140 000` FCFA)

### Les 3 règles d'or pour ne jamais casser un `CASE`

1. **L'ordre des `WHEN` est capital** : PostgreSQL s'arrête dès la **première** condition vraie !
   - Si tu écris `WHEN marge >= 150000 THEN 'Moyen'` **avant** `WHEN marge >= 300000 THEN 'Fort'`, une vente à `700 000` sera classée `'Moyen'` et la branche `'Fort'` ne sera **jamais** atteinte !
   - Règle simple : va toujours **du seuil le plus élevé au plus bas** (ou inversement de façon strictement ordonnée).
2. **Mets toujours un `ELSE`** : si tu oublies `ELSE`, toute ligne qui ne correspond à aucun `WHEN` reçoit `NULL` en silence.
3. **Un seul type de retour par `CASE`** : toutes les branches `THEN` / `ELSE` doivent renvoyer le même type (toutes du texte, ou toutes des nombres — jamais `'Fort'` dans un `THEN` et `0` dans le `ELSE`).

---

## 4. Gérer les valeurs absentes avec `COALESCE`

`COALESCE(val1, val2, val3, ...)` parcourt ses arguments de gauche à droite et renvoie **la première valeur qui n'est pas `NULL`**.

```sql
-- Si l'email est absent (NULL), afficher un libellé lisible pour le CRM
SELECT
    code_client,
    client,
    COALESCE(email, 'Email non renseigné') AS email_contact
FROM clients
ORDER BY code_client
LIMIT 10;
```

Tu peux même enchaîner plusieurs colonnes de secours :
```sql
-- Prendre le téléphone mobile, sinon le fixe, sinon 'Aucun numéro'
COALESCE(tel_mobile, tel_fixe, 'Aucun numéro') AS contact_prioritaire
```

### Quand choisir `COALESCE` plutôt que `CASE` ?

| Besoin | Outil recommandé | Exemple |
|---|---|---|
| Remplacer un `NULL` par une valeur de secours | **`COALESCE`** (plus court et plus clair) | `COALESCE(remise, 0)` |
| Créer des tranches, seuils ou règles conditionnelles complexes | **`CASE WHEN`** | `CASE WHEN marge >= 300000 THEN 'Fort' ... END` |
| Éviter une division par zéro | **`NULLIF`** | `marge / NULLIF(ca, 0)` |
| Combiner protection zéro + valeur par défaut | **`COALESCE` + `NULLIF`** | `COALESCE(ROUND((marge * 100.0) / NULLIF(ca, 0), 1), 0)` |

### Le piège métier à ne jamais commettre avec `COALESCE`

> **Ne remplace JAMAIS un `NULL` par `0` sans valider la règle métier !**

Imagine un sondage de satisfaction clients noté sur 5, où 50 clients n'ont pas répondu (`NULL`) et 50 clients ont mis `4/5`.
- `AVG(note)` ignore les `NULL` et calcule la vraie moyenne : **`4,0 / 5`**.
- `AVG(COALESCE(note, 0))` transforme les 50 non-réponses en `0/5` et détruit l'indicateur : **`2,0 / 5`** !

Remplacer `NULL` par `0` a du sens pour une **remise non accordée** ou des **ventes d'un produit qui n'a pas vendu ce mois-ci**, mais **jamais** pour une donnée inconnue comme un prix, un âge ou une note.

---

## 5. Mini auto-vérification (teste-toi avant la Leçon 2)

1. **Question** : Pourquoi écrire `marge / NULLIF(ca, 0)` plutôt que `marge / ca` ?
   - **Réponse** : Si `ca` vaut `0` sur une seule ligne, `marge / ca` fait planter toute la requête avec une erreur `division by zero`. Avec `NULLIF(ca, 0)`, le `0` devient `NULL` et la division renvoie proprement `NULL`.
2. **Question** : Que se passe-t-il si tu écris `CASE WHEN marge >= 150000 THEN 'Moyen' WHEN marge >= 300000 THEN 'Fort' ELSE 'Faible' END` ?
   - **Réponse** : Aucune vente ne sera jamais classée `'Fort'`, car SQL s'arrête à la première branche vraie (`700 000 >= 150 000` est déjà vrai, donc il renvoie `'Moyen'`). Il faut toujours tester le seuil `>= 300000` en premier.
3. **Question** : Quelle est la différence entre `COALESCE(email, 'Inconnu')` et `CASE WHEN email IS NULL THEN 'Inconnu' ELSE email END` ?
   - **Réponse** : Ils donnent exactement le même résultat, mais `COALESCE` est plus concis, standard et conçu précisément pour les valeurs de secours face à `NULL`.$m2l0$,
        'Explique pourquoi l''ordre des branches WHEN dans un CASE est critique et à quoi sert la combinaison NULLIF + COALESCE dans un calcul de ratio.'
    ),
    (
        'fonctions-textes-dates-types',
        'Transformer textes, dates et types',
        'Nettoyer et découper des textes (TRIM, LOWER, CONCAT, SPLIT_PART), manipuler les dates pour le reporting mensuel (DATE_TRUNC, EXTRACT) et convertir les types proprement avec CAST et ::.',
        1,
        55,
        '["Nettoyer et standardiser des colonnes texte avec TRIM, LOWER, UPPER, REPLACE et SPLIT_PART", "Comprendre la différence entre concaténation || et CONCAT face à NULL", "Découper et agréger des dates par mois ou année avec DATE_TRUNC et EXTRACT", "Convertir explicitement des types avec CAST(x AS type) et la notation PostgreSQL x::type"]'::jsonb,
        $m2l1$# Transformer textes, dates et types

## 1. Mise en situation : la vraie vie des données en entreprise

Sur le papier, les données sont toujours propres. Dans la vraie vie d'un Data Analyst, un export CRM ou ERP ressemble souvent à ceci :
- Des emails saisis en majuscules avec des espaces cachés : `'  Client004@Example.COM '`
- Des codes région incohérents : `'r01'`, `'R01 '`
- Des dates détaillées jour par jour (`2026-01-03`, `2026-01-18`, `2026-01-29`) alors que la table `objectifs` est au **grain mensuel** (`2026-01-01`, `2026-02-01`) !
- Des montants ou identifiants importés en texte qu'il faut convertir avant de faire un calcul.

PostgreSQL possède une boîte à outils ultra-puissante pour nettoyer et enrichir ces données directement dans tes requêtes.

---

## 2. Les fonctions texte essentielles du quotidien

| Fonction PostgreSQL | Rôle concret | Exemple | Résultat |
|---|---|---|---|
| `TRIM(texte)` | Supprime les espaces avant et après | `TRIM('  Dakar  ')` | `'Dakar'` |
| `LOWER(texte)` | Met tout en minuscules (emails !) | `LOWER('Client004@Example.COM')` | `'client004@example.com'` |
| `UPPER(texte)` | Met tout en MAJUSCULES (codes) | `UPPER('r01')` | `'R01'` |
| `LENGTH(texte)` | Nombre de caractères | `LENGTH('Dakar')` | `5` |
| `LEFT(texte, n)` / `RIGHT(texte, n)` | Extrait les `n` premiers ou derniers caractères | `LEFT('V0001', 1)` | `'V'` |
| `REPLACE(texte, a, b)` | Remplace une sous-chaîne par une autre | `REPLACE('Laptop Pro 14', 'Pro', 'Business')` | `'Laptop Business 14'` |
| `SPLIT_PART(texte, sep, pos)` | Découpe un texte selon un séparateur | `SPLIT_PART('client004@example.com', '@', 2)` | `'example.com'` |

### Exemple complet de nettoyage sur notre table `clients`

```sql
SELECT
    code_client,
    UPPER(TRIM(code_region)) AS code_region_propre,
    LOWER(TRIM(email)) AS email_normalise,
    SPLIT_PART(LOWER(TRIM(email)), '@', 2) AS domaine_email,
    CONCAT(client, ' (', segment, ')') AS libelle_complet
FROM clients
ORDER BY code_client
LIMIT 5;
```

Résultat exact obtenu :

| code_client | code_region_propre | email_normalise | domaine_email | libelle_complet |
|---|---|---|---|---|
| C001 | R02 | client001@example.com | example.com | Client 001 (Grand compte) |
| C002 | R03 | client002@example.com | example.com | Client 002 (Particulier) |
| C003 | R04 | client003@example.com | example.com | Client 003 (PME) |
| C004 | R01 | client004@example.com | example.com | Client 004 (Grand compte) |
| C005 | R02 | client005@example.com | example.com | Client 005 (Particulier) |

### Piège subtil : l'opérateur `||` vs la fonction `CONCAT(...)`

En PostgreSQL, il existe deux façons de coller des textes ensemble :
- **`'Client : ' || NULL`** renvoie **`NULL`** ! Un seul `NULL` contamine et efface toute la chaîne.
- **`CONCAT('Client : ', NULL)`** ignore proprement le `NULL` et renvoie **`'Client : '`**.

> **Réflexe pro** : utilise `CONCAT(...)` dès qu'une des colonnes peut contenir des valeurs `NULL` (ex. prénom + deuxième prénom + nom).

---

## 3. Maîtriser les dates en PostgreSQL : le nerf du reporting

En analyse commerciale, presque tous les graphiques sont temporels (ventes par mois, évolution par trimestre, comparaison à l'objectif mensuel).

### Règle fondamentale : garde toujours un vrai type `date`

Ne transforme jamais une date en texte `'Janvier 2026'` ou `'01/2026'` pour faire des tris ou des jointures ! Pourquoi ?
- En ordre alphabétique texte, `'Avril 2026'` passe **avant** `'Janvier 2026'` et `'Février 2026'` !
- Tu ne peux plus calculer l'écart en jours entre deux dates ni connecter une vraie table Calendrier dans Power BI.

### A. `DATE_TRUNC` — Ramener une date au début du mois, trimestre ou année

C'est la fonction de date la plus utilisée par les Data Analysts sur PostgreSQL :

```sql
SELECT
    id_vente,
    date_vente,
    DATE_TRUNC('month', date_vente) AS mois_vente,
    EXTRACT(YEAR FROM date_vente) AS annee,
    EXTRACT(MONTH FROM date_vente) AS numero_mois
FROM ventes
ORDER BY date_vente
LIMIT 6;
```

Résultat concret :

| id_vente | date_vente | mois_vente | annee | numero_mois |
|---|---|---|---:|---:|
| V0001 | 2026-01-01 | 2026-01-01 | 2026 | 1 |
| V0002 | 2026-01-02 | 2026-01-01 | 2026 | 1 |
| V0003 | 2026-01-03 | 2026-01-01 | 2026 | 1 |

Regarde pourquoi c'est génial : dans notre table `objectifs`, la colonne `mois` contient `'2026-01-01'`, `'2026-02-01'`, `'2026-03-01'`, `'2026-04-01'`. Grâce à `DATE_TRUNC('month', date_vente)`, chaque vente est alignée **exactement** sur la clé de la table `objectifs` !

### B. `EXTRACT` — Extraire une composante numérique précise

- `EXTRACT(YEAR FROM date_vente)` → `2026`
- `EXTRACT(MONTH FROM date_vente)` → `1` à `12`
- `EXTRACT(DAY FROM date_vente)` → `1` à `31`
- `EXTRACT(QUARTER FROM date_vente)` → `1` à `4` (trimestre)

### C. `TO_CHAR` et calculs de durées (`INTERVAL`)

- `TO_CHAR(date_vente, 'YYYY-MM')` formate une date en texte `'2026-01'` (utile uniquement pour l'affichage final).
- `date_vente + INTERVAL '30 days'` calcule une date d'échéance de facture à 30 jours.
- `CURRENT_DATE - date_vente` donne directement le nombre de jours écoulés depuis une vente en PostgreSQL.

---

## 4. Convertir les types explicitement avec `CAST` et `::`

SQL est strict sur les types : tu ne peux pas additionner un texte `'525000'` avec un nombre `10000`, ni appliquer `DATE_TRUNC` sur une chaîne mal typée sans conversion.

PostgreSQL propose deux syntaxes strictement équivalentes :

| Syntaxe SQL standard (portable partout) | Raccourci PostgreSQL (très utilisé) | Effet |
|---|---|---|
| `CAST(quantite AS numeric)` | `quantite::numeric` | Convertit un entier en décimal exact |
| `CAST('2026-01-15' AS date)` | `'2026-01-15'::date` | Convertit un texte ISO en vraie date |
| `CAST(prix_unitaire AS integer)` | `prix_unitaire::integer` | Convertit en nombre entier |
| `CAST(code_client AS text)` | `code_client::text` | Convertit en chaîne de caractères |

### Exemple pratique : calcul de pourcentage sans piège

```sql
SELECT
    v.id_vente,
    v.date_vente,
    v.quantite,
    CAST(v.quantite AS numeric) / 5.0 AS ratio_max_commande
FROM ventes v
LIMIT 5;
```

### Erreur classique à éviter lors d'un `CAST`

Si une colonne texte contient des valeurs parasites comme `''` (chaîne vide) ou `'N/A'`, écrire directement `col::numeric` fait **planter toute la requête**.
- Nettoie d'abord la valeur : `NULLIF(TRIM(col), '')::numeric` transforme les chaînes vides en `NULL` avant conversion.

---

## 5. Mini auto-vérification (teste-toi avant la pratique)

1. **Question** : Pourquoi préférer `DATE_TRUNC('month', date_vente)` à `TO_CHAR(date_vente, 'Month YYYY')` pour construire un graphique mensuel ?
   - **Réponse** : `DATE_TRUNC` conserve une vraie date chronologique (tri naturel de janvier à décembre et jointure directe avec `objectifs.mois`), alors que `TO_CHAR` crée un texte qui se trie alphabétiquement (`Avril` avant `Janvier`).
2. **Question** : Que renvoie `'Client ' || NULL` par rapport à `CONCAT('Client ', NULL)` en PostgreSQL ?
   - **Réponse** : `'Client ' || NULL` renvoie `NULL`, tandis que `CONCAT('Client ', NULL)` ignore le `NULL` et renvoie `'Client '`.
3. **Question** : Comment extraire uniquement le nom de domaine (`example.com`) de l'email `'Client004@Example.COM'` en minuscules ?
   - **Réponse** : `SPLIT_PART(LOWER(TRIM(email)), '@', 2)`.

---

## 6. Checklist pro du Module 2

- Mes divisions utilisent un nombre décimal (`100.0` ou `::numeric`) et `NULLIF(..., 0)`.
- Mes `CASE WHEN` sont ordonnés du seuil le plus strict au moins strict et ont toujours un `ELSE`.
- Mes textes de comparaison/jointure sont normalisés (`TRIM`, `LOWER` ou `UPPER`).
- Mes agrégations temporelles s'appuient sur `DATE_TRUNC` (vraie date) plutôt que sur du texte formaté.$m2l1$,
        'Pourquoi est-il fortement déconseillé de remplacer une vraie date par un texte formaté (ex. ''Janvier 2026'') pour trier ou joindre des données mensuelles ?'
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

-- Exercice guidé enrichi du Module 2
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 2
)
UPDATE public.exercises e
SET
    brief_md = $ex2$Tu prépares les indicateurs de rentabilité et le nettoyage CRM pour la direction. Réalise ces **4 transformations métier** directement dans le **Laboratoire SQL interactif** ci-dessous :

1. **Rentabilité & statut `CASE`** : joins `ventes` et `produits` sur `code_produit`, calcule `chiffre_affaires`, `marge`, `taux_marge_pct` (arrondi à 1 décimale avec `NULLIF`) et crée la colonne `statut_marge` : `'Fort'` (`>= 300000`), `'Moyen'` (`>= 150000`), sinon `'Faible'`. Affiche les 10 ventes les plus rentables.
2. **Contrôle de répartition** : compte combien de ventes tombent dans chaque `statut_marge` (`Fort`, `Moyen`, `Faible`).
3. **Nettoyage CRM (`TRIM`, `LOWER`, `COALESCE`, `SPLIT_PART`)** : affiche les 10 premiers clients avec leur `email` normalisé en minuscules (remplacé par `'Email non renseigné'` s'il est absent), le domaine extrait après `'@'`, et un libellé `CONCAT(client, ' - ', segment)`.
4. **Préparation temporelle (`DATE_TRUNC` & `EXTRACT`)** : affiche les 10 premières ventes avec `date_vente`, `DATE_TRUNC('month', date_vente) AS mois_vente`, l'année et le numéro de mois.$ex2$,
    expected_result_md = $exp2$- **Mission 1** : les top ventes affichent `Laptop Pro 14` (`quantite = 5`), `chiffre_affaires = 2 625 000`, `marge = 700 000`, `taux_marge_pct = 26.7`, `statut_marge = 'Fort'`.
- **Mission 2** : répartition exacte sur les 120 ventes → **24 `Fort`**, **56 `Moyen`**, **40 `Faible`**.
- **Mission 3** : emails normalisés en minuscules, domaine `'example.com'` extrait proprement, et libellés `Client 001 - Grand compte`.
- **Mission 4** : toutes les ventes de janvier ramenées à `'2026-01-01'`, année `2026`, mois `1`.$exp2$,
    hints = '["Place toujours WHEN marge >= 300000 avant WHEN marge >= 150000 dans ton CASE.", "Protège le calcul de taux de marge avec NULLIF(v.quantite * p.prix_unitaire, 0).", "Pour extraire le domaine d''un email : SPLIT_PART(LOWER(TRIM(email)), ''@'', 2).", "Utilise DATE_TRUNC(''month'', date_vente) pour ramener chaque date au 1er du mois."]'::jsonb,
    solution_md = $sol2$-- 1. Ventes enrichies avec CA, marge, taux de marge et statut CASE
SELECT
    v.id_vente,
    v.date_vente,
    p.produit,
    v.quantite,
    (v.quantite * p.prix_unitaire) AS chiffre_affaires,
    (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge,
    ROUND(((v.quantite * (p.prix_unitaire - p.cout_unitaire)) * 100.0) / NULLIF(v.quantite * p.prix_unitaire, 0), 1) AS taux_marge_pct,
    CASE
        WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 300000 THEN 'Fort'
        WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 150000 THEN 'Moyen'
        ELSE 'Faible'
    END AS statut_marge
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
ORDER BY marge DESC, v.id_vente
LIMIT 10;

-- 2. Répartition Fort / Moyen / Faible
SELECT
    CASE
        WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 300000 THEN 'Fort'
        WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 150000 THEN 'Moyen'
        ELSE 'Faible'
    END AS statut_marge,
    COUNT(*) AS nb_ventes
FROM ventes v
INNER JOIN produits p ON p.code_produit = v.code_produit
GROUP BY statut_marge
ORDER BY nb_ventes DESC;

-- 3. Nettoyage CRM clients
SELECT
    code_client,
    CONCAT(client, ' - ', segment) AS libelle_client,
    COALESCE(LOWER(TRIM(email)), 'Email non renseigné') AS email_propre,
    SPLIT_PART(LOWER(TRIM(email)), '@', 2) AS domaine_email
FROM clients
ORDER BY code_client
LIMIT 10;

-- 4. Granularité mensuelle
SELECT
    id_vente,
    date_vente,
    DATE_TRUNC('month', date_vente) AS mois_vente,
    EXTRACT(YEAR FROM date_vente) AS annee,
    EXTRACT(MONTH FROM date_vente) AS mois_num
FROM ventes
ORDER BY date_vente
LIMIT 10;$sol2$,
    is_published = TRUE
FROM target_module tm
WHERE e.course_id = tm.course_id
  AND e.module_id = tm.module_id
  AND e.slug = 'calculer-statut-marge';

-- Ressource théorique enrichie du Module 2
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 2
)
UPDATE public.theory_resources r
SET
    summary = 'Aide-mémoire complet CASE, COALESCE, NULLIF, fonctions texte, DATE_TRUNC, EXTRACT et CAST, avec les références officielles PostgreSQL.',
    content_md = $res2$### Aide-mémoire rapide du Module 2

- **Ratio sécurisé** : `ROUND((marge * 100.0) / NULLIF(ca, 0), 1)` (décimal + protection zéro).
- **Segmentation métier** : `CASE WHEN ... THEN ... ELSE ... END` (toujours ordonner les seuils du plus strict au moins strict).
- **Valeurs manquantes** : `COALESCE(col, 'Défaut')` — ne jamais remplacer `NULL` par `0` avant une moyenne `AVG` sans règle métier.
- **Texte** : `TRIM`, `LOWER`, `UPPER`, `CONCAT`, `REPLACE`, `SPLIT_PART(email, '@', 2)`.
- **Dates & types** : `DATE_TRUNC('month', date_vente)`, `EXTRACT(YEAR FROM date_vente)`, `CAST(x AS numeric)` ou `x::numeric`.

### Documentation officielle PostgreSQL

- [Expressions conditionnelles (CASE, COALESCE, NULLIF)](https://www.postgresql.org/docs/current/functions-conditional.html)
- [Fonctions texte et dates PostgreSQL](https://www.postgresql.org/docs/current/functions.html)$res2$,
    is_published = TRUE
FROM target_module tm
WHERE r.course_id = tm.course_id
  AND r.module_id = tm.module_id
  AND r.slug = 'postgresql-functions';

-- QCM enrichi du Module 2 (6 questions équilibrées A/B/C/D, is_active = TRUE)
WITH target_module AS (
    SELECT m.id
    FROM public.modules m
    JOIN public.courses c ON c.id = m.course_id
    WHERE c.slug = 'sql-data-analyst' AND m.order_index = 2
),
seed(order_index, question_type, question, options, answer, difficulty, skill, explanation) AS (
    VALUES
    (
        1, 'qcm',
        'Quelle fonction renvoie la première valeur non nulle parmi ses arguments ?',
        jsonb_build_array('A) NULLIF', 'B) COALESCE', 'C) CAST', 'D) EXTRACT'),
        'B', 'debutant', 'Valeurs absentes',
        'COALESCE(a, b, ''défaut'') parcourt les valeurs de gauche à droite et retourne la première non nulle.'
    ),
    (
        2, 'comprehension',
        'Pourquoi utilise-t-on NULLIF(ca, 0) au dénominateur d''un calcul de taux de marge ?',
        jsonb_build_array('A) Pour trier le résultat par ordre décroissant', 'B) Pour arrondir à 2 décimales', 'C) Pour éviter une erreur division by zero lorsque ca vaut 0', 'D) Pour convertir un texte en date'),
        'C', 'intermediaire', 'Calculs fiables',
        'NULLIF(ca, 0) transforme 0 en NULL, ce qui évite que la division par zéro ne fasse planter la requête.'
    ),
    (
        3, 'comprehension',
        'Dans un CASE WHEN avec plusieurs seuils (ex. >= 300000 et >= 150000), que fait SQL ?',
        jsonb_build_array('A) Il s''arrête à la première branche WHEN vraie', 'B) Il exécute toutes les branches et les additionne', 'C) Il choisit toujours la branche avec le plus grand nombre', 'D) L''ordre des WHEN n''a aucune importance'),
        'A', 'intermediaire', 'Logique CASE',
        'SQL évalue les WHEN dans l''ordre et s''arrête dès la première condition vraie : il faut donc tester >= 300000 avant >= 150000.'
    ),
    (
        4, 'qcm',
        'Quelle fonction PostgreSQL ramène chaque date de vente au 1er jour de son mois tout en gardant un vrai type date ?',
        jsonb_build_array('A) TRIM(''month'', date_vente)', 'B) SPLIT_PART(date_vente, ''-'', 1)', 'C) CAST(date_vente AS text)', 'D) DATE_TRUNC(''month'', date_vente)'),
        'D', 'debutant', 'Manipulation de dates',
        'DATE_TRUNC(''month'', date_vente) ramène une date au début du mois tout en préservant le tri chronologique et les jointures.'
    ),
    (
        5, 'true_false',
        'Remplacer systématiquement tous les NULL par 0 avec COALESCE(note, 0) avant un AVG(note) ne change pas la moyenne.',
        jsonb_build_array('A) Vrai, 0 est ignoré par AVG', 'B) Faux, les 0 entrent dans la moyenne et la font chuter artificiellement', 'C) Vrai uniquement sur PostgreSQL', 'D) Faux uniquement si la table a plus de 100 lignes'),
        'B', 'intermediaire', 'Pièges métier NULL',
        'AVG ignore NULL mais compte les 0 : remplacer des valeurs inconnues par 0 fausse donc fortement la moyenne.'
    ),
    (
        6, 'mini_challenge',
        'Que renvoie l''expression ''Client : '' || NULL en PostgreSQL par rapport à CONCAT(''Client : '', NULL) ?',
        jsonb_build_array('A) Les deux renvoient ''Client : ''', 'B) || renvoie une erreur de syntaxe', 'C) || renvoie NULL, tandis que CONCAT ignore NULL et renvoie ''Client : ''', 'D) Les deux renvoient NULL'),
        'C', 'avance', 'Fonctions texte',
        'L''opérateur || propage NULL (tout devient NULL), alors que CONCAT ignore les valeurs NULL.'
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
-- VÉRIFICATION FINALE DES MODULES 1 ET 2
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
WHERE c.slug = 'sql-data-analyst' AND m.order_index IN (1, 2)
ORDER BY m.order_index, l.order_index;
