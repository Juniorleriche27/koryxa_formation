-- ============================================================================
-- KORYXA FORMATION — SQL DATA ANALYST (POSTGRESQL)
-- Enrichissement approfondi des MODULES 9, 10 et 11 (qualité formateur senior)
--   • Module 9  (order_index = 9)  : Modifier les données & Transactions (INSERT, UPDATE, DELETE, RETURNING, BEGIN/COMMIT/ROLLBACK, contraintes)
--   • Module 10 (order_index = 10) : Optimiser et sécuriser (EXPLAIN ANALYZE, index B-Tree, rôles & moindre privilège GRANT/REVOKE)
--   • Module 11 (order_index = 11) : PostgreSQL vers Power BI & Projet final (vue BI, Import vs DirectQuery, réconciliation & 3 recommandations)
-- À exécuter dans le SQL Editor Supabase (idempotent, conserve is_published = TRUE)
-- ============================================================================

-- ============================================================================
-- PARTIE 1 — MODULE 9 : MODIFIER LES DONNÉES & TRANSACTIONS (order_index = 9)
-- ============================================================================

WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 9
),
lesson_updates(slug, title, summary, order_index, estimated_minutes, objectives, content_md, validation_prompt) AS (
    VALUES
    (
        'insert-update-delete',
        'Modifier les données avec INSERT, UPDATE et DELETE',
        'Écrire des opérations d''écriture (DML) propres, ciblées et vérifiables grâce au protocole SELECT préalable et à la clause PostgreSQL RETURNING.',
        0,
        55,
        '["Insérer proprement une ou plusieurs lignes avec INSERT INTO ... VALUES ... RETURNING *", "Mettre à jour des lignes ciblées avec UPDATE ... SET ... WHERE ... sans jamais écraser toute la table", "Supprimer uniquement le périmètre voulu avec DELETE FROM ... WHERE ... RETURNING", "Appliquer systématiquement le réflexe de sécurité : tester le WHERE dans un SELECT avant tout UPDATE ou DELETE"]'::jsonb,
        $m9l0$# Modifier les données avec INSERT, UPDATE et DELETE

## 1. Mise en situation : passer de la lecture à l'écriture en toute sécurité

En tant que Data Analyst, **95 % de ton temps consiste à lire les données (`SELECT`)**. Mais tôt ou tard, tu seras amené à :
- charger un nouveau produit ou un nouvel objectif mensuel (`INSERT`),
- corriger un prix erroné ou une coquille dans un email client (`UPDATE`),
- nettoyer des lignes de test ou des doublons d'import (`DELETE`).

En SQL, l'écriture est **irréversible hors transaction**. La différence entre un débutant qui fait une boulette en production et un professionnel serein tient en **deux réflexes simples** : le **`SELECT` préalable** et la clause **`RETURNING`**.

---

## 2. Ajouter des lignes avec `INSERT INTO`

Liste **toujours** explicitement les colonnes dans `INSERT INTO` (jamais d'insertion « à l'aveugle » qui casse dès qu'une colonne est ajoutée à la table) :

```sql
INSERT INTO produits (code_produit, produit, categorie, prix_unitaire, cout_unitaire)
VALUES ('P999', 'Webcam HD Test', 'Accessoires', 45000, 28000)
RETURNING code_produit, produit, prix_unitaire, cout_unitaire;
```

### L'arme secrète PostgreSQL : `RETURNING`
En ajoutant **`RETURNING *`** (ou les colonnes clés) à la fin d'un `INSERT`, `UPDATE` ou `DELETE`, PostgreSQL te renvoie **immédiatement les lignes exactes qui viennent d'être créées, modifiées ou supprimées** — sans avoir besoin de relancer un second `SELECT` !

### Bonus PostgreSQL : `ON CONFLICT DO UPDATE` (l'UPSERT)
Quand tu importes régulièrement un fichier d'objectifs mensuels qui contient à la fois de nouveaux mois et des mises à jour :

```sql
INSERT INTO objectifs (mois, objectif_ca)
VALUES ('2026-12-01', 12500000)
ON CONFLICT (mois) DO UPDATE
SET objectif_ca = EXCLUDED.objectif_ca
RETURNING mois, objectif_ca;
```
S'il n'existe pas encore, le mois est créé ; s'il existe déjà, son objectif est mis à jour proprement sans erreur de doublon !

---

## 3. Modifier avec `UPDATE` : le protocole anti-catastrophe

Imagine que tu doives corriger le prix du produit de test `'P999'` de `45 000` à `49 000` FCFA.

### Étape 1 (OBLIGATOIRE) : vérifier le périmètre avec un `SELECT`
```sql
SELECT code_produit, produit, prix_unitaire
FROM produits
WHERE code_produit = 'P999';
```
Tu vois exactement **1 ligne** (`P999 · Webcam HD Test · 45000`). Maintenant tu sais que ton `WHERE` est chirurgical !

### Étape 2 : exécuter l'`UPDATE` avec exactement le même `WHERE` + `RETURNING`
```sql
UPDATE produits
SET prix_unitaire = 49000
WHERE code_produit = 'P999'
RETURNING code_produit, produit, prix_unitaire, cout_unitaire;
```

> **Le cauchemar n°1 en base de données** : écrire `UPDATE produits SET prix_unitaire = 49000;` **en oubliant le `WHERE`** ! Sans `WHERE`, PostgreSQL modifie **TOUS les produits de la table** (`Laptop Pro 14` passe de 525 000 à 49 000 FCFA en 1 milliseconde !).

---

## 4. Supprimer avec `DELETE` (et la différence avec `TRUNCATE`)

Même discipline absolue : **`SELECT` d'abord**, puis **`DELETE` avec le même `WHERE` + `RETURNING`** :

```sql
DELETE FROM produits
WHERE code_produit = 'P999'
RETURNING code_produit, produit;
```

| Commande | Ce qu'elle fait | Filtre `WHERE` ? | Sécurité |
|---|---|---|---|
| `DELETE FROM table WHERE ...` | Supprime uniquement les lignes ciblées, ligne par ligne | **Oui (indispensable !)** | Annulable dans une transaction (`ROLLBACK`) |
| `TRUNCATE TABLE table` | Vide **instantanément 100 %** de la table | **Non** | Dangereux : réservé aux tables techniques temporaires / staging |
| `DROP TABLE table` | Détruit les données **ET la structure** de la table | **Non** | Extrêmement destructif |

---

## 5. Mini auto-vérification (teste-toi avant la Leçon 2)

1. **Question** : Quel réflexe dois-tu appliquer systématiquement avant d'exécuter un `UPDATE` ou un `DELETE` ?
   - **Réponse** : Exécuter d'abord un `SELECT` avec **exactement la même clause `WHERE`** pour vérifier le nombre exact et l'identité des lignes qui seront touchées.
2. **Question** : À quoi sert la clause `RETURNING` à la fin d'un `INSERT`, `UPDATE` ou `DELETE` ?
   - **Réponse** : Elle affiche immédiatement les lignes qui viennent d'être insérées, modifiées ou supprimées pour contrôle visuel instantané.
3. **Question** : Que se passe-t-il si tu exécutes `DELETE FROM clients;` sans clause `WHERE` ?
   - **Réponse** : SQL tente de supprimer **toutes les lignes** de la table `clients` (bloqué ici uniquement si des clés étrangères de `ventes` y font référence).$m9l0$,
        'Quel contrôle indispensable doit précéder tout UPDATE ou DELETE en entreprise, et quel rôle joue la clause RETURNING ?'
    ),
    (
        'transactions-contraintes',
        'Sécuriser avec transactions et contraintes',
        'Protéger l''intégrité de la base pendant les modifications grâce aux transactions atomiques (BEGIN, COMMIT, ROLLBACK, SAVEPOINT) et aux garde-fous structurels (PK, FK, UNIQUE, NOT NULL, CHECK).',
        1,
        55,
        '["Comprendre les propriétés ACID et l''atomicité (tout ou rien) d''une transaction SQL", "Encadrer chaque séquence de test ou de correction par BEGIN ... contrôles ... COMMIT ou ROLLBACK", "Comprendre comment les 5 contraintes PostgreSQL (PRIMARY KEY, FOREIGN KEY, NOT NULL, UNIQUE, CHECK) bloquent les données sales", "Réaliser une simulation complète INSERT → UPDATE → DELETE → ROLLBACK sans laisser aucune trace"]'::jsonb,
        $m9l1$# Sécuriser avec transactions et contraintes

## 1. Qu'est-ce qu'une transaction ? La règle du « Tout ou Rien »

Imagine un virement bancaire de `100 000 FCFA` du compte A vers le compte B :
1. `UPDATE comptes SET solde = solde - 100000 WHERE id = 'A';`
2. `UPDATE comptes SET solde = solde + 100000 WHERE id = 'B';`

Que se passe-t-il si le serveur tombe en panne **entre l'étape 1 et l'étape 2** ? L'argent a disparu du compte A sans jamais arriver sur le compte B !

Une **transaction SQL** regroupe plusieurs opérations en **une seule unité indivisible** (*atomicité*) :
- Soit **toutes** les opérations réussissent et sont validées ensemble (**`COMMIT`**).
- Soit la moindre erreur (ou un contrôle insatisfaisant) survient et **toutes** les opérations sont annulées d'un bloc (**`ROLLBACK`**), ramenant la base dans son état exact d'origine !

---

## 2. Le workflow pro d'écriture sécurisée : `BEGIN` → Vérifier → `COMMIT` ou `ROLLBACK`

Voici une séquence complète de test sur notre table `produits` : on insère un produit de test `'P999'`, on modifie son prix, on vérifie le résultat, puis on annule proprement avec `ROLLBACK` :

```sql
BEGIN;

-- 1. Insérer un produit de test
INSERT INTO produits (code_produit, produit, categorie, prix_unitaire, cout_unitaire)
VALUES ('P999', 'Webcam HD Test', 'Accessoires', 45000, 28000)
RETURNING *;

-- 2. Corriger son prix et contrôler immédiatement
UPDATE produits
SET prix_unitaire = 49000
WHERE code_produit = 'P999'
RETURNING *;

-- 3. Contrôle global avant décision
SELECT COUNT(*) AS nb_produits_pendant_test FROM produits;  -- affiche 7

-- 4. Annuler proprement : la base revient intacte à 6 produits !
ROLLBACK;

-- Vérification après ROLLBACK :
SELECT COUNT(*) AS nb_produits_apres_rollback FROM produits;  -- revient à 6 !
```

### Les 4 garanties ACID à connaître pour les entretiens
- **A — Atomicité** : tout réussit ou tout est annulé (`COMMIT` / `ROLLBACK`).
- **C — Cohérence** : la base respecte toutes ses contraintes avant et après la transaction.
- **I — Isolation** : tant que tu n'as pas fait `COMMIT`, les autres utilisateurs ne voient pas tes modifications intermédiaires en cours de test.
- **D — Durabilité** : une fois `COMMIT` confirmé, les données sont écrites durablement sur disque même en cas de coupure de courant.

---

## 3. Les 5 contraintes qui protègent la base à ta place

Souviens-toi de notre script `01_schema_postgresql.sql` du Module 0 : nous avions posé des **contraintes** directement dans la définition des tables. Voici ce que PostgreSQL bloque automatiquement pour toi :

| Contrainte | Rôle concret | Exemple qui sera REFUSÉ par PostgreSQL |
|---|---|---|
| `PRIMARY KEY` | Identifiant unique et non nul | Insérer un 2e produit avec `code_produit = 'P001'` |
| `FOREIGN KEY` (`REFERENCES`) | Garantit que la référence existe | Insérer une vente avec `code_produit = 'P999'` inexistant |
| `NOT NULL` | Interdit les champs obligatoires vides | Insérer un client avec `client = NULL` |
| `UNIQUE` | Interdit les doublons sur une colonne métier | Deux comptes clients avec le même `email` (si `UNIQUE` posé) |
| `CHECK (...)` | Impose une règle métier | Insérer une vente avec `quantite = -2` ou `prix_unitaire = -100` |

### Exemple de test réel d'une contrainte `CHECK`

```sql
-- PostgreSQL bloque immédiatement cette insertion grâce à CHECK (prix_unitaire >= 0) !
INSERT INTO produits (code_produit, produit, categorie, prix_unitaire, cout_unitaire)
VALUES ('P998', 'Produit Invalide', 'Test', -5000, 1000);
-- ERREUR : new row for relation "produits" violates check constraint "produits_prix_unitaire_check"
```

> **Erreur à ne jamais commettre** : ne désactive **jamais** les contraintes ou clés étrangères pour « faire passer un import plus vite ». Si une contrainte bloque ton import, c'est qu'elle vient de te sauver d'injecter des données corrompues dans tes futurs tableaux de bord !

---

## 4. Mini auto-vérification (teste-toi avant la pratique)

1. **Question** : Que se passe-t-il si tu fais `BEGIN; UPDATE ...;`, que tu t'aperçois que tu as modifié 40 lignes au lieu de 1, et que tu n'as pas encore fait `COMMIT;` ?
   - **Réponse** : Tu exécutes immédiatement **`ROLLBACK;`** : les 40 lignes reviennent instantanément à leur état exact avant le `BEGIN`.
2. **Question** : Pourquoi une contrainte `CHECK (quantite > 0)` dans PostgreSQL est-elle plus sûre qu'une simple vérification dans Excel ?
   - **Réponse** : Parce qu'elle s'applique à **tous** les utilisateurs, scripts, API et imports sans exception : aucune vente négative ou nulle ne peut entrer dans la base.
3. **Question** : Pendant que ta transaction `BEGIN ... UPDATE ...` est ouverte mais non validée (`COMMIT`), un collègue voit-il tes changements ?
   - **Réponse** : Non, grâce à la propriété d'**Isolation** (ACID) : tes modifications restent invisibles aux autres sessions jusqu'au `COMMIT`.

---

## 5. Checklist pro du Module 9

- Je teste toujours mon `WHERE` dans un `SELECT` avant `UPDATE` ou `DELETE`.
- J'encadre toute correction sensible par `BEGIN; ... RETURNING ...; COMMIT;` (ou `ROLLBACK;` si doute).
- Je respecte toujours les contraintes `PK`, `FK`, `NOT NULL` et `CHECK` de la base.$m9l1$,
        'Que garantit l''atomicité d''une transaction (BEGIN / COMMIT / ROLLBACK), et pourquoi les contraintes CHECK et FOREIGN KEY sont-elles indispensables ?'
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

-- Exercice guidé enrichi du Module 9
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 9
)
UPDATE public.exercises e
SET
    brief_md = $ex9$Entraîne-toi au **protocole d'écriture 100 % sécurisé** directement dans le **Laboratoire SQL interactif** ci-dessous (sans jamais abîmer les données de `formation_sql`) :

1. **Séquence transactionnelle complète avec `ROLLBACK`** : dans un même bloc `BEGIN; ... ROLLBACK;`, insère le produit de test `'P999'` (`'Webcam HD Test'`, `'Accessoires'`, prix `45000`, coût `28000`), modifie son prix à `49000` avec `UPDATE ... RETURNING *`, puis exécute `ROLLBACK;` et vérifie que la table `produits` est revenue à exactement **6 produits**.
2. **Test de `DELETE ... RETURNING`** : dans une transaction `BEGIN ... ROLLBACK`, insère `'P999'`, puis supprime-le avec `DELETE FROM produits WHERE code_produit = 'P999' RETURNING *;` et annule la transaction.
3. **Déclencher une contrainte `CHECK`** : tente d'insérer un produit avec un `prix_unitaire = -5000` et observe le blocage immédiat par la base.
4. **Déclencher une contrainte `FOREIGN KEY`** : tente d'insérer une vente avec un `code_produit = 'P999'` qui n'existe pas dans `produits` et observe la protection d'intégrité référentielle.$ex9$,
    expected_result_md = $exp9$- **Mission 1** : l'`UPDATE ... RETURNING *` affiche `'P999'` avec `prix_unitaire = 49000`, et après `ROLLBACK`, `SELECT COUNT(*) FROM produits;` renvoie bien **`6`** (zéro impact persistant !).
- **Mission 2** : `DELETE ... RETURNING *` confirme la ligne supprimée avant le `ROLLBACK`.
- **Mission 3** : erreur `CHECK constraint failed` confirmant qu'aucun prix négatif ne peut entrer dans la base.
- **Mission 4** : erreur `FOREIGN KEY constraint failed` confirmant qu'aucune vente orpheline ne peut être créée.$exp9$,
    hints = '["Encadre tout ton script de test entre BEGIN; au début et ROLLBACK; à la fin.", "Ajoute RETURNING * après INSERT, UPDATE et DELETE pour visualiser immédiatement la ligne affectée.", "Après un ROLLBACK, exécute SELECT COUNT(*) FROM produits; pour confirmer que le catalogue a toujours exactement 6 produits.", "Les erreurs CHECK et FOREIGN KEY dans les missions 3 et 4 sont voulues : elles prouvent que tes garde-fous fonctionnent !"]'::jsonb,
    solution_md = $sol9$-- 1. Transaction complète INSERT + UPDATE + RETURNING + ROLLBACK
BEGIN;
INSERT INTO produits (code_produit, produit, categorie, prix_unitaire, cout_unitaire)
VALUES ('P999', 'Webcam HD Test', 'Accessoires', 45000, 28000);
UPDATE produits
SET prix_unitaire = 49000
WHERE code_produit = 'P999'
RETURNING code_produit, produit, prix_unitaire, cout_unitaire;
ROLLBACK;

-- Contrôle après ROLLBACK : toujours exactement 6 produits !
SELECT COUNT(*) AS nb_produits_final FROM produits;

-- 2. Test DELETE RETURNING dans une transaction annulée
BEGIN;
INSERT INTO produits (code_produit, produit, categorie, prix_unitaire, cout_unitaire)
VALUES ('P999', 'Webcam HD Test', 'Accessoires', 45000, 28000);
DELETE FROM produits
WHERE code_produit = 'P999'
RETURNING code_produit, produit;
ROLLBACK;

-- 3. Test contrainte CHECK (doit être refusé !)
INSERT INTO produits (code_produit, produit, categorie, prix_unitaire, cout_unitaire)
VALUES ('P998', 'Produit Négatif', 'Test', -5000, 1000);

-- 4. Test contrainte FOREIGN KEY (doit être refusé !)
INSERT INTO ventes (id_vente, date_vente, code_produit, code_client, quantite, canal)
VALUES ('V9999', '2026-05-01', 'P999', 'C001', 1, 'En ligne');$sol9$,
    is_published = TRUE
FROM target_module tm
WHERE e.course_id = tm.course_id
  AND e.module_id = tm.module_id
  AND e.slug = 'transaction-import-correction';

-- Ressource théorique enrichie du Module 9
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 9
)
UPDATE public.theory_resources r
SET
    summary = 'Aide-mémoire complet INSERT, UPDATE, DELETE, RETURNING, transactions ACID (BEGIN/COMMIT/ROLLBACK) et contraintes.',
    content_md = $res9$### Aide-mémoire rapide du Module 9

- **Règle d'or écriture** : toujours un **`SELECT`** avec le même `WHERE` **avant** un `UPDATE` ou `DELETE`.
- **`RETURNING *`** : montre immédiatement les lignes insérées, modifiées ou supprimées.
- **Transaction atomique** : `BEGIN; ... vérifications ... COMMIT;` (ou `ROLLBACK;` pour tout annuler proprement).
- **Contraintes** : `PRIMARY KEY`, `FOREIGN KEY`, `NOT NULL`, `UNIQUE`, `CHECK` protègent la qualité des données à la source.

### Documentation officielle PostgreSQL

- [Tutoriel officiel sur les transactions (BEGIN, COMMIT, ROLLBACK)](https://www.postgresql.org/docs/current/tutorial-transactions.html)
- [Modifier les données (INSERT, UPDATE, DELETE, RETURNING)](https://www.postgresql.org/docs/current/dml.html)$res9$,
    is_published = TRUE
FROM target_module tm
WHERE r.course_id = tm.course_id
  AND r.module_id = tm.module_id
  AND r.slug = 'postgresql-transactions';

-- QCM enrichi du Module 9 (6 questions équilibrées A/B/C/D, is_active = TRUE)
WITH target_module AS (
    SELECT m.id
    FROM public.modules m
    JOIN public.courses c ON c.id = m.course_id
    WHERE c.slug = 'sql-data-analyst' AND m.order_index = 9
),
seed(order_index, question_type, question, options, answer, difficulty, skill, explanation) AS (
    VALUES
    (
        1, 'qcm',
        'Quelle commande annule toutes les modifications effectuées depuis BEGIN dans une transaction en cours ?',
        jsonb_build_array('A) COMMIT', 'B) GRANT', 'C) ROLLBACK', 'D) EXPLAIN'),
        'C', 'debutant', 'Transactions',
        'ROLLBACK annule l''ensemble des opérations en attente dans la transaction et restaure l''état initial.'
    ),
    (
        2, 'true_false',
        'Avant d''exécuter un UPDATE ou un DELETE sensible, il est recommandé de lancer un SELECT avec exactement la même clause WHERE.',
        jsonb_build_array('A) Vrai : cela vérifie exactement quelles lignes seront touchées', 'B) Faux, c''est inutile', 'C) Vrai uniquement pour INSERT', 'D) Faux si on utilise ORDER BY'),
        'A', 'debutant', 'Sécurité DML',
        'Le SELECT préalable garantit que le filtre WHERE cible le bon nombre de lignes avant toute modification.'
    ),
    (
        3, 'qcm',
        'À quoi sert la clause RETURNING à la fin d''un INSERT, UPDATE ou DELETE en PostgreSQL ?',
        jsonb_build_array('A) À annuler la requête automatiquement', 'B) À afficher immédiatement les lignes qui viennent d''être créées, modifiées ou supprimées', 'C) À trier la table source', 'D) À créer une sauvegarde CSV'),
        'B', 'intermediaire', 'Clause RETURNING',
        'RETURNING expose directement les lignes impactées sans avoir à ré-interroger la table.'
    ),
    (
        4, 'comprehension',
        'Que garantit l''atomicité (le A de ACID) d''une transaction SQL ?',
        jsonb_build_array('A) La requête utilise forcément un index', 'B) Les valeurs NULL sont converties en 0', 'C) Les colonnes sont triées alphabétiquement', 'D) Tout ou rien : soit toutes les opérations réussissent ensemble, soit aucune n''est appliquée'),
        'D', 'intermediaire', 'Propriétés ACID',
        'L''atomicité rend la transaction indivisible : aucun état intermédiaire partiel ne peut être enregistré.'
    ),
    (
        5, 'comprehension',
        'Quelle contrainte empêche d''insérer une vente avec quantite = -3 dans la table ventes ?',
        jsonb_build_array('A) CHECK (quantite > 0)', 'B) ORDER BY quantite', 'C) COALESCE(quantite, 0)', 'D) DISTINCT quantite'),
        'A', 'debutant', 'Contraintes d''intégrité',
        'CHECK impose une règle métier vérifiée automatiquement à chaque INSERT ou UPDATE.'
    ),
    (
        6, 'mini_challenge',
        'Que se passe-t-il si tu exécutes UPDATE produits SET prix_unitaire = 50000; sans clause WHERE (hors transaction) ?',
        jsonb_build_array('A) PostgreSQL refuse toujours la requête', 'B) Seul le premier produit est modifié', 'C) Tous les produits de la table passent à 50 000 FCFA', 'D) Seuls les produits dont le prix est NULL sont modifiés'),
        'C', 'avance', 'Piège UPDATE sans WHERE',
        'Sans WHERE, UPDATE modifie 100 % des lignes de la table — d''où l''importance du SELECT préalable et de BEGIN.'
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
-- PARTIE 2 — MODULE 10 : OPTIMISER ET SÉCURISER (order_index = 10)
-- ============================================================================

WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 10
),
lesson_updates(slug, title, summary, order_index, estimated_minutes, objectives, content_md, validation_prompt) AS (
    VALUES
    (
        'explain-index',
        'Lire EXPLAIN et utiliser les index',
        'Diagnostiquer pourquoi une requête est lente avec EXPLAIN / EXPLAIN ANALYZE, comprendre Seq Scan vs Index Scan et créer des index B-Tree ciblés sans dégrader les écritures.',
        0,
        65,
        '["Distinguer EXPLAIN (plan estimé sans exécution) et EXPLAIN ANALYZE (exécution réelle + temps mesurés)", "Reconnaître dans un plan la différence entre Seq Scan (lecture complète) et Index Scan (accès direct)", "Créer un index B-Tree pertinent (simple ou composite) sur les colonnes réellement filtrées ou jointes", "Comprendre les 3 pièges classiques qui empêchent PostgreSQL d''utiliser un index"]'::jsonb,
        $m10l0$# Lire EXPLAIN et utiliser les index

## 1. Mise en situation : pourquoi une requête met-elle 20 secondes au lieu de 5 millisecondes ?

Quand ta table `ventes` a 120 lignes, toutes les requêtes semblent instantanées. Mais quand elle atteint **15 millions de lignes**, lire toute la table de haut en bas à chaque filtre devient insupportable.

Pour savoir exactement ce que fait PostgreSQL sous le capot, les pros ne devinent **jamais** : ils demandent le **plan d'exécution** avec **`EXPLAIN`**.

---

## 2. `EXPLAIN` vs `EXPLAIN ANALYZE`

- **`EXPLAIN SELECT ...`** : affiche la stratégie **estimée** par l'optimiseur (coût théorique) **sans exécuter** la requête.
- **`EXPLAIN ANALYZE SELECT ...`** : **exécute réellement** la requête et affiche les **temps exacts en millisecondes** et le vrai nombre de lignes lues à chaque étape !

> **Attention** : comme `EXPLAIN ANALYZE` exécute vraiment la requête, si tu analyses un `UPDATE` ou un `DELETE`, entoure-le **toujours** de `BEGIN; EXPLAIN ANALYZE DELETE ...; ROLLBACK;` !

---

## 3. Comprendre un index en 30 secondes (l'analogie du livre)

Imagine un livre de **800 pages** sans sommaire ni index à la fin. Si je te demande toutes les pages qui parlent de `'C010'`, tu es obligé de lire les **800 pages** de la première à la dernière : en SQL, c'est un **`Seq Scan`** (*Sequential Scan* = lecture complète de toute la table).

Maintenant, ajoute un **index alphabétique** à la fin du livre : tu trouves `'C010'` en 2 secondes et tu vas directement aux 3 bonnes pages : en SQL, c'est un **`Index Scan`** (accès direct par arbre **B-Tree**).

### Exemple concret avant / après index sur `ventes`

```sql
-- 1. AVANT index : plan d'exécution sur une recherche par client et date
EXPLAIN
SELECT id_vente, date_vente, code_produit, quantite
FROM ventes
WHERE code_client = 'C010'
  AND date_vente >= '2026-02-01';
-- Plan observé : SCAN ventes (lit toute la table)

-- 2. Créer un index composite adapté au filtre (égalité d'abord, plage ensuite !)
CREATE INDEX IF NOT EXISTS idx_ventes_client_date
    ON ventes (code_client, date_vente);

-- 3. APRÈS index : relancer EXPLAIN
EXPLAIN
SELECT id_vente, date_vente, code_produit, quantite
FROM ventes
WHERE code_client = 'C010'
  AND date_vente >= '2026-02-01';
-- Plan observé : SEARCH ventes USING INDEX idx_ventes_client_date (accès direct ciblé !)
```

---

## 4. Les 4 règles d'or des index en PostgreSQL

1. **Ne crée JAMAIS un index sur toutes les colonnes** :
   - Chaque index occupe de l'espace disque et **ralentit les écritures** (`INSERT`, `UPDATE`, `DELETE`), car PostgreSQL doit mettre à jour l'arbre B-Tree à chaque modification !
   - Indexe uniquement les colonnes souvent utilisées dans **`WHERE`**, **`JOIN ON`** (les clés étrangères ne sont **pas** indexées automatiquement en PostgreSQL !) et **`ORDER BY`**.
2. **L'ordre des colonnes dans un index composite compte énormément** :
   - Mets d'abord la colonne filtrée par **égalité (`=`)** (ex. `code_client`), puis la colonne filtrée par **plage (`>=`, `BETWEEN`)** (ex. `date_vente`).
   - Un index sur `(code_client, date_vente)` accélère un filtre sur `code_client` seul **ou** sur `(code_client, date_vente)`, mais **pas** un filtre sur `date_vente` seule !
3. **Ne casse pas ton index en appliquant une fonction sur la colonne filtrée** :
   - ❌ `WHERE EXTRACT(YEAR FROM date_vente) = 2026` → empêche d'utiliser l'index sur `date_vente` !
   - ✅ `WHERE date_vente >= '2026-01-01' AND date_vente < '2027-01-01'` → **utilise l'index à pleine vitesse** !
4. **Ne t'étonne pas si PostgreSQL choisit `Seq Scan` sur une petite table** :
   - Sur 120 lignes (quelques kilo-octets), lire toute la table d'un coup est plus rapide que parcourir un index ! Sur 1 million de lignes, l'index divise le temps par 100.

---

## 5. Mini auto-vérification (teste-toi avant la Leçon 2)

1. **Question** : Pourquoi ne faut-il pas indexer aveuglément les 15 colonnes d'une table `ventes` ?
   - **Réponse** : Parce que chaque index consomme du stockage et ralentit tous les `INSERT`, `UPDATE` et `DELETE` qui doivent maintenir chaque index à jour.
2. **Question** : Entre `WHERE EXTRACT(YEAR FROM date_vente) = 2026` et `WHERE date_vente >= '2026-01-01' AND date_vente < '2027-01-01'`, laquelle permet à PostgreSQL d'utiliser un index B-Tree sur `date_vente` ?
   - **Réponse** : La seconde (plage directe sur la colonne sans fonction appliquée autour).
3. **Question** : Quelle est la différence entre `EXPLAIN` et `EXPLAIN ANALYZE` ?
   - **Réponse** : `EXPLAIN` affiche seulement le plan estimé sans exécuter la requête ; `EXPLAIN ANALYZE` exécute réellement la requête et mesure les temps et volumes réels.$m10l0$,
        'Pourquoi un index peut-il ralentir les écritures, et pourquoi préférer date_vente >= ''2026-01-01'' à EXTRACT(YEAR FROM date_vente) = 2026 ?'
    ),
    (
        'roles-permissions',
        'Gérer rôles et permissions',
        'Sécuriser une base PostgreSQL en production selon le principe du moindre privilège : créer un rôle de reporting lecture seule, limiter son accès aux vues analytiques avec GRANT et retirer tout droit inutile avec REVOKE.',
        1,
        50,
        '["Expliquer et appliquer le principe du moindre privilège en entreprise", "Créer un rôle applicatif ou BI dédié (ex. lecture_reporting) au lieu de partager un compte admin", "Accorder précisément USAGE sur le schéma et SELECT uniquement sur les vues analytiques", "Auditer et révoquer les droits excessifs avec REVOKE"]'::jsonb,
        $m10l1$# Gérer rôles et permissions

## 1. Mise en situation : ne JAMAIS connecter Power BI avec le compte `postgres` (admin) !

C'est l'erreur de sécurité la plus fréquente chez les juniors : quand vient le moment de brancher Power BI ou un outil de reporting sur PostgreSQL, ils mettent l'identifiant **administrateur (`postgres`)** dans le connecteur !

Conséquence désastreuse :
- Si quelqu'un récupère le fichier ou écrit une mauvaise requête, ce compte peut lire les emails/mots de passe, modifier les prix, ou même faire un **`DROP TABLE ventes;`** !
- Impossible de savoir qui a fait quoi si toute l'équipe partage le même super-compte.

La règle professionnelle universelle s'appelle le **principe du moindre privilège** : **chaque rôle (humain ou outil) ne reçoit QUE le strict minimum de droits nécessaires à sa mission, rien de plus.**

---

## 2. Architecture de rôles propre en PostgreSQL

| Rôle PostgreSQL | Mission | Droits accordés |
|---|---|---|
| `admin_dba` | Administration, schéma, sauvegardes | Tous droits (`DDL`, `DML`, gestion des rôles) |
| `etl_pipeline` | Chargement automatisé (Python / dbt / Airflow) | `SELECT`, `INSERT`, `UPDATE`, `REFRESH` sur le schéma analytique |
| **`lecture_reporting`** | **Connexion Power BI / Tableau / Analystes lecture** | **`USAGE` sur le schéma + `SELECT` uniquement sur les vues analytiques** (aucun accès écriture, aucun accès direct aux tables brutes contenant `email`) |

---

## 3. Script PostgreSQL complet pour sécuriser `formation_sql`

Voici exactement le script professionnel à exécuter dans PostgreSQL (pgAdmin / `psql`) pour créer un rôle BI étanche :

```sql
-- 1. Créer un rôle dédié au reporting avec mot de passe fort
CREATE ROLE lecture_reporting LOGIN PASSWORD 'MotDePasseFort_A_Changer_2026!';

-- 2. Retirer les droits implicites du schéma public si nécessaire
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

-- 3. Autoriser le rôle à "entrer" dans le schéma formation_sql (sans pouvoir y créer de tables)
GRANT USAGE ON SCHEMA formation_sql TO lecture_reporting;

-- 4. Accorder UNIQUEMENT la lecture (SELECT) sur les vues analytiques officielles
GRANT SELECT ON formation_sql.v_ventes_enrichies TO lecture_reporting;
GRANT SELECT ON formation_sql.mv_synthese_mensuelle_region TO lecture_reporting;

-- 5. S'assurer explicitement qu'il n'a AUCUN droit d'écriture ni d'accès direct aux tables brutes
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA formation_sql FROM lecture_reporting;
```

### Ce que peut faire `lecture_reporting` (et ce que PostgreSQL bloque !)
- ✅ `SELECT * FROM formation_sql.v_ventes_enrichies LIMIT 10;` → **AUTORISÉ** (sans jamais voir `clients.email` !).
- ✅ `SELECT * FROM formation_sql.mv_synthese_mensuelle_region;` → **AUTORISÉ**.
- ❌ `SELECT email FROM formation_sql.clients;` → **REFUSÉ (`permission denied for table clients`)**.
- ❌ `DELETE FROM formation_sql.ventes;` → **REFUSÉ (`permission denied`)**.

---

## 4. Comment auditer les privilèges existants en PostgreSQL

Un bon analyste vérifie toujours que ses droits sont bien appliqués avant de livrer :

```sql
-- Lister les privilèges d'un rôle sur les tables et vues du schéma formation_sql
SELECT grantee, table_schema, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE grantee = 'lecture_reporting'
ORDER BY table_name, privilege_type;
```

Tu dois voir **uniquement** `SELECT` sur tes deux vues (`v_ventes_enrichies`, `mv_synthese_mensuelle_region`), et **aucun** `INSERT`, `UPDATE`, `DELETE` ou `TRUNCATE`.

---

## 5. Mini auto-vérification (teste-toi avant la pratique)

1. **Question** : Pourquoi faut-il exécuter `GRANT USAGE ON SCHEMA formation_sql TO lecture_reporting;` en plus de `GRANT SELECT ON formation_sql.v_ventes_enrichies` ?
   - **Réponse** : Sans le droit `USAGE` sur le schéma, le rôle ne peut même pas "ouvrir le dossier" `formation_sql` pour accéder aux vues qui s'y trouvent.
2. **Question** : Quel est le seul droit SQL dont Power BI a besoin sur une vue analytique ?
   - **Réponse** : Uniquement **`SELECT`** (lecture seule).
3. **Question** : Pourquoi ne faut-il jamais partager un compte administrateur unique entre plusieurs analystes et outils BI ?
   - **Réponse** : Par sécurité (risque de suppression ou modification accidentelle, fuite de données personnelles) et par traçabilité (impossible d'auditer ou révoquer un accès individuel sans tout couper).

---

## 6. Checklist pro du Module 10

- J'ai mesuré mes requêtes clés avec `EXPLAIN` / `EXPLAIN ANALYZE` avant et après indexation.
- Mes index ciblent uniquement les filtres et jointures réels (pas de sur-indexation).
- Mon rôle BI (`lecture_reporting`) dispose uniquement de `USAGE` sur le schéma et `SELECT` sur les vues (moindre privilège vérifié).$m10l1$,
        'Que signifie le principe du moindre privilège en PostgreSQL, et quels sont les deux droits exacts à accorder à un rôle de reporting Power BI ?'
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

-- Exercice guidé enrichi du Module 10
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 10
)
UPDATE public.exercises e
SET
    brief_md = $ex10$Optimise les performances et prépare la sécurité de ta base `formation_sql` directement dans le **Laboratoire SQL interactif** ci-dessous (et exécute le script de rôles dans ton pgAdmin local) :

1. **Plan d'exécution AVANT index (`EXPLAIN`)** : inspecte le plan de la requête qui filtre `ventes` par `code_client = 'C010'` et `date_vente >= '2026-02-01'`. Observe le `SCAN ventes`.
2. **Créer l'index composite + comparer APRÈS (`EXPLAIN`)** : crée l'index `idx_ventes_client_date` sur `ventes (code_client, date_vente)`, puis relance `EXPLAIN` sur la même requête et vérifie le passage en **`SEARCH ventes USING INDEX idx_ventes_client_date`**.
3. **Comparer un filtre qui utilise l'index vs un filtre qui le casse** : teste `EXPLAIN` sur `WHERE date_vente >= '2026-01-01' AND date_vente < '2026-02-01'` (avec index sur `date_vente`) contre `WHERE EXTRACT(MONTH FROM date_vente) = 1`.
4. **Script de sécurité moindre privilège (PostgreSQL)** : rédige le script `CREATE ROLE lecture_reporting`, `GRANT USAGE`, `GRANT SELECT` sur tes vues uniquement, et `REVOKE` sur les droits d'écriture.$ex10$,
    expected_result_md = $exp10$- **Mission 1** : le plan affiche un scan complet (`SCAN ventes`) avant création d'index.
- **Mission 2** : après `CREATE INDEX idx_ventes_client_date ON ventes (code_client, date_vente);`, le plan passe immédiatement en **`SEARCH ventes USING INDEX idx_ventes_client_date`** !
- **Mission 3** : démonstration claire qu'une fonction appliquée sur `date_vente` (`EXTRACT(...)`) force un `SCAN` complet alors qu'une plage `>= ... AND < ...` exploite l'index.
- **Mission 4** : un rôle `lecture_reporting` qui ne dispose que de `USAGE` + `SELECT` sur les vues (zéro droit `INSERT/UPDATE/DELETE`, zéro accès à `clients.email`).$exp10$,
    hints = '["Dans le Labo SQL, EXPLAIN et EXPLAIN ANALYZE affichent directement le plan d''exécution (SCAN vs SEARCH USING INDEX).", "Place d''abord la colonne testée par égalité (code_client) puis la colonne de plage (date_vente) dans ton index composite.", "Crée un index dédié sur ventes(date_vente) si tu veux tester le plan de la mission 3.", "Pour PostgreSQL (pgAdmin), n''oublie pas GRANT USAGE ON SCHEMA formation_sql avant GRANT SELECT ON la vue."]'::jsonb,
    solution_md = $sol10$-- 1. Plan AVANT index
EXPLAIN
SELECT id_vente, date_vente, code_produit, quantite
FROM ventes
WHERE code_client = 'C010'
  AND date_vente >= '2026-02-01';

-- 2. Création de l'index composite + Plan APRÈS index
CREATE INDEX IF NOT EXISTS idx_ventes_client_date
    ON ventes (code_client, date_vente);

EXPLAIN
SELECT id_vente, date_vente, code_produit, quantite
FROM ventes
WHERE code_client = 'C010'
  AND date_vente >= '2026-02-01';

-- 3. Comparatif plage indexée vs fonction qui casse l'index
CREATE INDEX IF NOT EXISTS idx_ventes_date ON ventes (date_vente);

EXPLAIN
SELECT id_vente, date_vente, quantite
FROM ventes
WHERE date_vente >= '2026-01-01' AND date_vente < '2026-02-01';

-- 4. Script rôles & moindre privilège (à exécuter dans PostgreSQL / pgAdmin)
-- CREATE ROLE lecture_reporting LOGIN PASSWORD 'MotDePasseFort_A_Changer_2026!';
-- GRANT USAGE ON SCHEMA formation_sql TO lecture_reporting;
-- GRANT SELECT ON formation_sql.v_ventes_enrichies TO lecture_reporting;
-- GRANT SELECT ON formation_sql.mv_synthese_mensuelle_region TO lecture_reporting;
-- REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA formation_sql FROM lecture_reporting;$sol10$,
    is_published = TRUE
FROM target_module tm
WHERE e.course_id = tm.course_id
  AND e.module_id = tm.module_id
  AND e.slug = 'explain-index-role';

-- Ressource théorique enrichie du Module 10
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 10
)
UPDATE public.theory_resources r
SET
    summary = 'Aide-mémoire complet EXPLAIN ANALYZE, index B-Tree composites, rôles PostgreSQL et moindre privilège (GRANT/REVOKE).',
    content_md = $res10$### Aide-mémoire rapide du Module 10

- **`EXPLAIN`** : plan estimé ; **`EXPLAIN ANALYZE`** : exécution réelle + temps mesurés.
- **Index composite** : colonne d'égalité (`=`) d'abord, colonne de plage (`>=`, `BETWEEN`) ensuite.
- **Préserver l'index** : préférer `date_vente >= '2026-01-01' AND date_vente < '2027-01-01'` à `EXTRACT(YEAR FROM date_vente) = 2026`.
- **Moindre privilège BI** : `GRANT USAGE ON SCHEMA ...` + `GRANT SELECT ON vue ...` (aucun droit d'écriture, aucun compte admin partagé).

### Documentation officielle PostgreSQL

- [Utiliser EXPLAIN et analyser les plans](https://www.postgresql.org/docs/current/using-explain.html)
- [Privilèges, rôles, GRANT et REVOKE](https://www.postgresql.org/docs/current/ddl-priv.html)$res10$,
    is_published = TRUE
FROM target_module tm
WHERE r.course_id = tm.course_id
  AND r.module_id = tm.module_id
  AND r.slug = 'postgresql-explain';

-- QCM enrichi du Module 10 (6 questions équilibrées A/B/C/D, is_active = TRUE)
WITH target_module AS (
    SELECT m.id
    FROM public.modules m
    JOIN public.courses c ON c.id = m.course_id
    WHERE c.slug = 'sql-data-analyst' AND m.order_index = 10
),
seed(order_index, question_type, question, options, answer, difficulty, skill, explanation) AS (
    VALUES
    (
        1, 'qcm',
        'Quelle commande exécute réellement la requête et mesure les temps exacts de chaque étape du plan ?',
        jsonb_build_array('A) VACUUM FULL', 'B) EXPLAIN ANALYZE', 'C) GRANT SELECT', 'D) COPY'),
        'B', 'debutant', 'Plans d''exécution',
        'EXPLAIN ANALYZE exécute la requête et affiche les durées et nombres de lignes réels.'
    ),
    (
        2, 'true_false',
        'Créer un index sur chaque colonne d''une table améliore toujours toutes les performances sans aucun inconvénient.',
        jsonb_build_array('A) Vrai', 'B) Faux : chaque index consomme du disque et ralentit les écritures (INSERT, UPDATE, DELETE)', 'C) Vrai uniquement sur les vues', 'D) Vrai uniquement sur les colonnes texte'),
        'B', 'debutant', 'Coût des index',
        'Les index accélèrent les lectures ciblées mais doivent être mis à jour à chaque écriture.'
    ),
    (
        3, 'comprehension',
        'Laquelle de ces deux conditions permet à PostgreSQL d''exploiter pleinement un index B-Tree sur date_vente ?',
        jsonb_build_array('A) WHERE EXTRACT(YEAR FROM date_vente) = 2026', 'B) WHERE TO_CHAR(date_vente, ''YYYY'') = ''2026''', 'C) WHERE date_vente >= ''2026-01-01'' AND date_vente < ''2027-01-01''', 'D) WHERE CAST(date_vente AS text) LIKE ''2026%'''),
        'C', 'avance', 'Index & filtres de date',
        'Appliquer une fonction autour de la colonne empêche l''usage d''un index B-Tree standard ; une plage directe l''exploite.'
    ),
    (
        4, 'comprehension',
        'Que signifie le principe du moindre privilège lors de la configuration d''un compte BI ?',
        jsonb_build_array('A) Accorder uniquement les droits strictement nécessaires (ex. SELECT sur les vues analytiques)', 'B) Partager le compte super-administrateur postgres avec toute l''équipe', 'C) Donner tous les droits puis demander de faire attention', 'D) Supprimer les mots de passe pour simplifier la connexion'),
        'A', 'debutant', 'Sécurité SQL',
        'Le moindre privilège réduit drastiquement le risque d''erreur humaine ou de fuite de données.'
    ),
    (
        5, 'qcm',
        'En plus de GRANT SELECT sur une vue du schéma formation_sql, quel droit est nécessaire pour que le rôle puisse accéder à ce schéma ?',
        jsonb_build_array('A) GRANT DROP ON SCHEMA', 'B) GRANT TRUNCATE ON SCHEMA', 'C) GRANT CREATE ON SCHEMA', 'D) GRANT USAGE ON SCHEMA formation_sql'),
        'D', 'intermediaire', 'Privilèges de schéma',
        'GRANT USAGE ON SCHEMA autorise le rôle à consulter les objets sur lesquels il a un droit SELECT, sans lui permettre d''en créer.'
    ),
    (
        6, 'mini_challenge',
        'Dans un index composite pour filtrer WHERE code_client = ''C010'' AND date_vente >= ''2026-02-01'', quel ordre de colonnes est optimal ?',
        jsonb_build_array('A) (date_vente, quantite)', 'B) (code_client, date_vente) : égalité d''abord, plage ensuite', 'C) (canal, email, quantite)', 'D) L''ordre n''a jamais d''importance'),
        'B', 'avance', 'Index composites',
        'Dans un index B-Tree composite, placer la colonne d''égalité avant la colonne de plage réduit au maximum la zone scannée.'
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
-- PARTIE 3 — MODULE 11 : POSTGRESQL VERS POWER BI & PROJET FINAL (order_index = 11)
-- ============================================================================

WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 11
),
lesson_updates(slug, title, summary, order_index, estimated_minutes, objectives, content_md, validation_prompt) AS (
    VALUES
    (
        'preparer-postgresql-power-bi',
        'Préparer PostgreSQL pour Power BI',
        'Concevoir une couche de vues analytiques dédiées à Power BI (v_ventes_power_bi), structurer le modèle en étoile proprement, maîtriser les types et protéger les données sensibles.',
        0,
        60,
        '["Concevoir une vue BI stable (v_ventes_power_bi) avec colonnes métier, types explicites et zéro donnée personnelle inutile", "Comprendre la différence entre table large dénormalisée et schéma en étoile (Faits + Dimensions) dans Power BI", "Vérifier le grain, l''absence de doublons et les totaux SQL de référence avant toute connexion BI", "Appliquer le Query Folding (déléguer le travail lourd à PostgreSQL plutôt qu''à Power Query)"]'::jsonb,
        $m11l0$# Préparer PostgreSQL pour Power BI

## 1. Mise en situation : la règle d'or d'une chaîne Data professionnelle

Tu as désormais maîtrisé toute la chaîne SQL : filtrage, transformations `CASE`/`DATE_TRUNC`, agrégations, jointures contrôlées, CTE, fonctions de fenêtre, vues, transactions, index et sécurité.

La dernière étape en entreprise consiste à **connecter PostgreSQL à Power BI** pour livrer un tableau de bord fiable à la direction.

Retiens cette règle d'architecture que suivent toutes les équipes BI matures :

> **Ne connecte JAMAIS Power BI directement aux tables brutes de production. Connecte-le TOUJOURS à des vues analytiques dédiées via un rôle en lecture seule (`lecture_reporting`).**

Pourquoi ?
1. **Stabilité** : si une table source évolue, tu ajustes la vue côté SQL sans casser aucun visuel Power BI.
2. **Performance (*Query Folding*)** : PostgreSQL fait les jointures, nettoyages et calculs lourds côté serveur avant d'envoyer des données propres à Power BI.
3. **Sécurité & RGPD** : les emails, téléphones ou champs internes restent invisibles côté BI.

---

## 2. Construire la vue finale `v_ventes_power_bi`

Voici la vue prête pour Power BI qui combine propreté des noms, types explicites, segmentation rentabilité et granularité mensuelle prête pour les visuels temporels :

```sql
CREATE OR REPLACE VIEW v_ventes_power_bi AS
SELECT
    v.id_vente,
    v.date_vente,
    DATE_TRUNC('month', v.date_vente) AS mois_vente,
    EXTRACT(YEAR FROM v.date_vente) AS annee,
    EXTRACT(MONTH FROM v.date_vente) AS mois_num,
    v.canal,
    v.quantite,
    p.code_produit,
    p.produit,
    p.categorie,
    p.prix_unitaire,
    p.cout_unitaire,
    (v.quantite * p.prix_unitaire) AS chiffre_affaires,
    (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge,
    CASE
        WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 300000 THEN 'Fort'
        WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 150000 THEN 'Moyen'
        ELSE 'Faible'
    END AS statut_marge,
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

### Vue unique large vs Schéma en étoile dans Power BI ?
- Pour un **premier rapport rapide** (quelques milliers de lignes), exposer `v_ventes_power_bi` + `v_objectifs_power_bi` (2 vues propres reliées sur `mois`) est simple et immédiat.
- Pour un **modèle d'entreprise évolutif** (plusieurs millions de lignes, plusieurs tables de faits comme `ventes` + `objectifs` + `budgets`), expose un **modèle en étoile** : 1 vue de faits (`v_faits_ventes`, `v_faits_objectifs`) + tes vues dimensions (`v_dim_produits`, `v_dim_clients`, `v_dim_regions`) + une vraie **table Calendrier** dans Power BI !

---

## 3. Le contrôle de réconciliation obligatoire AVANT d'ouvrir Power BI

Avant même d'ouvrir Power BI Desktop, exécute cette requête de **référence officielle** et note ses 5 chiffres exacts — tu devras retrouver **au franc près** exactement les mêmes chiffres dans tes cartes KPI Power BI :

```sql
SELECT
    COUNT(*) AS nb_ventes_ref,
    COUNT(DISTINCT code_client) AS clients_actifs_ref,
    SUM(quantite) AS qte_totale_ref,
    SUM(chiffre_affaires) AS ca_total_ref,
    SUM(marge) AS marge_totale_ref,
    ROUND((SUM(marge) * 100.0) / NULLIF(SUM(chiffre_affaires), 0), 1) AS taux_marge_pct_ref
FROM v_ventes_power_bi;
```

**Tableau de réconciliation officiel `formation_sql`** :

| Indicateur de contrôle | Valeur SQL officielle (à retrouver à l'identique dans Power BI) |
|---|---:|
| Nombre de ventes | **`120`** |
| Clients actifs uniques | **`40`** |
| Quantité totale vendue | **`360`** |
| Chiffre d'affaires total | **`109 200 000 FCFA`** |
| Marge totale | **`29 880 000 FCFA`** |
| Taux de marge global pondéré | **`27,4 %`** |

---

## 4. Mini auto-vérification (teste-toi avant la Leçon 2)

1. **Question** : Pourquoi exposer `v_ventes_power_bi` à Power BI plutôt que de connecter Power BI directement aux 5 tables brutes avec le compte admin ?
   - **Réponse** : Pour figer un contrat de données stable, déléguer les jointures et calculs à PostgreSQL, masquer les données personnelles (`email`) et limiter les droits à `SELECT` seul.
2. **Question** : Pourquoi calcule-t-on le taux de marge en DAX (`DIVIDE(SUM(marge), SUM(ca))`) plutôt qu'en faisant la moyenne d'une colonne `taux_marge_ligne` pré-calculée en SQL ?
   - **Réponse** : Exactement comme en SQL (Module 3) : un pourcentage ne se somme pas et ne se moyenne pas ! Il faut exposer `chiffre_affaires` et `marge` (additifs) en SQL, puis calculer le ratio des sommes dynamiquement dans Power BI.
3. **Question** : Que faire si Power BI affiche `108 900 000` alors que SQL affiche `109 200 000` ?
   - **Réponse** : Ne jamais publier ! Vérifier immédiatement les filtres cachés, les types décimaux/entiers, les doublons ou un rafraîchissement incomplet jusqu'à obtenir une réconciliation à 100 %.$m11l0$,
        'Pourquoi faut-il exposer des mesures additives (chiffre_affaires et marge) dans la vue BI plutôt que de faire la moyenne d''un taux de marge ligne dans Power BI ?'
    ),
    (
        'connecter-actualiser-documenter',
        'Connecter, actualiser et remettre l’analyse',
        'Finaliser la mise en production : connecter Power BI à PostgreSQL, arbitrer entre Import et DirectQuery, configurer l''actualisation planifiée et présenter 3 recommandations métier chiffrées.',
        1,
        65,
        '["Configurer proprement la connexion PostgreSQL dans Power BI Desktop avec le rôle lecture_reporting", "Choisir consciemment entre le mode Import (recommandé par défaut) et le mode DirectQuery", "Réconcilier les totaux SQL et Power BI puis documenter la fréquence d''actualisation", "Transformer nos analyses SQL réelles en 3 recommandations métier chiffrées prêtes pour le comité de direction"]'::jsonb,
        $m11l1$# Connecter, actualiser et remettre l'analyse

## 1. Connecter Power BI Desktop à PostgreSQL en 4 étapes

1. Dans **Power BI Desktop** → **Obtenir les données** → **Base de données PostgreSQL**.
2. Renseigne **Serveur** (`localhost:5432` ou l'adresse du serveur d'entreprise) et **Base de données** (`koryxa_entreprise`).
3. Choisis l'authentification **Base de données** avec le rôle dédié **`lecture_reporting`** (jamais `postgres` !).
4. Dans le Navigateur, sélectionne uniquement tes vues analytiques (`v_ventes_power_bi`, `mv_synthese_mensuelle_region`, `objectifs`), contrôle les types de colonnes (`date_vente` = Date, `chiffre_affaires` = Nombre décimal), puis charge !

---

## 2. Arbitrer entre **Import** et **DirectQuery**

| Critère | Mode **Import** *(Recommandé dans 90 % des cas)* | Mode **DirectQuery** |
|---|---|---|
| **Fonctionnement** | Copie et compresse les données dans le moteur VertiPaq de Power BI | Envoie une requête SQL à PostgreSQL à **chaque clic/filtre** dans le rapport |
| **Vitesse des visuels** | **Instantanée** (quelques millisecondes) | Dépend directement de PostgreSQL et de tes index |
| **Fonctions DAX / Power Query** | 100 % disponibles | Certaines fonctions limitées |
| **Fraîcheur** | Selon le planning d'actualisation (ex. 8×/jour ou chaque matin) | **Temps réel** |
| **Quand le choisir ?** | Reporting direction, ventes, finance, volumes jusqu'à plusieurs dizaines de millions de lignes | Supervision opérationnelle temps réel ou volumes gigantesques (> centaines de millions) |

---

## 3. L'étape que les juniors oublient… et qui fait recruter les seniors : les 3 recommandations métier chiffrées !

Un Data Analyst ne s'arrête **jamais** à « voici le tableau de bord ». Il termine toujours sa remise par **3 recommandations concrètes, chiffrées et actionnables** tirées directement de ses requêtes SQL.

Voici les **3 constats réels et recommandations** que nos analyses des Modules 0 à 11 révèlent sur `formation_sql` :

### Recommandation 1 — Réactiver les 3 produits dormants à forte marge
- **Constat SQL (Modules 2 & 4)** : 3 produits sur 6 du catalogue (`Casque USB`, `Chaise Ergo`, `Écran 27 pouces`) affichent **`0` vente** sur les 4 premiers mois, alors même que `Casque USB` (`40,0 %`) et `Chaise Ergo` (`36,6 %`) dégagent **les meilleurs taux de marge du catalogue** (contre `26,7 %` pour `Laptop Pro 14`).
- **Action recommandée** : Lancer des packs croisés (*Laptop Pro 14 + Casque USB / Écran 27 pouces* et *Bureau Compact + Chaise Ergo*) afin de doper la marge nette sans augmenter le coût d'acquisition client.

### Recommandation 2 — Rééquilibrer la dépendance au canal Boutique (`57,7 %` du CA)
- **Constat SQL (Module 3)** : Le canal **Boutique** génère **`63 000 000 FCFA`** (`57,7 %` du CA total, porté par les Laptops), loin devant **En ligne** (`25 200 000 FCFA` · `23,1 %`) et **Partenaire** (`21 000 000 FCFA` · `19,2 %`), et cette concentration est identique dans les 4 régions.
- **Action recommandée** : Ouvrir le catalogue `Informatique` (`Laptop Pro 14`, `Écran 27 pouces`) à la vente **En ligne** et **Partenaire** avec livraison régionale pour réduire le risque mono-canal.

### Recommandation 3 — Fidéliser les 16 clients au-dessus de la moyenne et stimuler les petits paniers
- **Constat SQL (Modules 5 & 7)** : Sur 40 clients actifs (CA moyen = `2 730 000 FCFA`), **16 clients** dépassent la moyenne, dont **8 comptes VIP** à **`4 550 000 FCFA`** (ayant tous passé au moins une commande de 5 unités). À l'inverse, **24 clients** n'ont jamais commandé 4 unités ou plus.
- **Action recommandée** : Mettre en place un suivi dédié pour les 8 comptes VIP et proposer une remise par volume dès 4 unités aux 24 autres clients pour augmenter le panier moyen (`910 000 FCFA`).

---

## 4. Checklist finale de remise du Projet Certifiant

Avant de soumettre ton projet final pour validation et certification officielle KORYXA, vérifie chaque point :
1. **Schéma & données** : les 5 tables sont créées avec `PK`, `FK`, `CHECK`, et les 120 ventes / 40 clients / 6 produits / 4 régions / 12 objectifs sont chargés sans erreur.
2. **Contrôles qualité** : zéro clé orpheline, zéro duplication de jointure, 120 ventes conservées dans `v_ventes_power_bi`.
3. **Analytique avancée** : requêtes propres utilisant `GROUP BY`/`HAVING`, `LEFT JOIN`, CTE (`WITH`) et fonctions de fenêtre (`DENSE_RANK`, `SUM OVER`, `LAG`).
4. **Performance & sécurité** : plans `EXPLAIN` avant/après index + rôle `lecture_reporting` limité à `SELECT` sur les vues.
5. **Restitution & réconciliation** : totaux SQL = totaux Power BI (`109 200 000 FCFA`, `29 880 000 FCFA`, `120` ventes, `40` clients), stratégie d'actualisation documentée et **3 recommandations chiffrées**.

Félicitations pour avoir parcouru l'ensemble des 12 modules **SQL Data Analyst avec PostgreSQL** ! Passe le dernier QCM et soumets ton projet final pour décrocher ton certificat officiel KORYXA.$m11l1$,
        'Quels sont les 3 contrôles indispensables avant de publier un rapport Power BI connecté à PostgreSQL, et quand choisir Import plutôt que DirectQuery ?'
    )
)
INSERT INTO public.lessons (
    module_id, slug, title, summary, order_index, lesson_type,
    estimated_minutes, objectives, content_md, source_refs, validation_prompt, is_published
)
SELECT
    tm.module_id, lu.slug, lu.title, lu.summary, lu.order_index, 'lesson',
    lu.estimated_minutes, lu.objectives, lu.content_md,
    '["KORYXA SQL Data Analyst", "PostgreSQL 16+", "Power BI"]'::jsonb,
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

-- Exercice guidé enrichi du Module 11
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 11
)
UPDATE public.exercises e
SET
    brief_md = $ex11$Finalise la **chaîne complète PostgreSQL → Power BI** directement dans le **Laboratoire SQL interactif** ci-dessous pour préparer ta remise certifiante :

1. **Créer la vue officielle `v_ventes_power_bi`** : expose les dimensions temporelles (`date_vente`, `mois_vente`, `annee`, `mois_num`), produit, client, région et les mesures additives (`quantite`, `chiffre_affaires`, `marge`) + `statut_marge` (`CASE`), sans exposer `email`.
2. **Exécuter la requête de réconciliation officielle** : calcule depuis `v_ventes_power_bi` les 6 chiffres témoins (`nb_ventes`, `clients_actifs`, `qte_totale`, `ca_total`, `marge_totale`, `taux_marge_pct`) à comparer à l'identique dans Power BI.
3. **Produire le tableau de bord Synthèse Direction (Canal × Part %)** : calcule le CA, la marge et la part de CA (%) de chaque canal (`Boutique`, `En ligne`, `Partenaire`) grâce à une fonction de fenêtre `SUM(...) OVER ()`.
4. **Rédiger ton dossier de remise** : rassemble tes scripts SQL, le mode de connexion choisi (`Import`), la fréquence d'actualisation et tes **3 recommandations métier chiffrées**.$ex11$,
    expected_result_md = $exp11$- **Mission 1** : vue `v_ventes_power_bi` créée proprement (zéro `email`, zéro `SELECT *`).
- **Mission 2** : chiffres de réconciliation exacts → **`120`** ventes, **`40`** clients actifs, **`360`** unités, **`109 200 000`** CA, **`29 880 000`** marge, **`27.4 %`** taux de marge.
- **Mission 3** : répartition canal exacte → `Boutique` **`57.7 %`** (`63 M`), `En ligne` **`23.1 %`** (`25,2 M`), `Partenaire` **`19.2 %`** (`21 M`).
- **Mission 4** : livrable complet prêt à être soumis dans le jalon final.$exp11$,
    hints = '["Expose toujours chiffre_affaires et marge (mesures additives) dans v_ventes_power_bi afin que Power BI puisse recalculer le taux de marge à n''importe quel niveau de filtre.", "Pour la part % par canal : ROUND((SUM(chiffre_affaires) * 100.0) / SUM(SUM(chiffre_affaires)) OVER (), 1) ou via une CTE.", "Vérifie que COUNT(*) de v_ventes_power_bi égale exactement 120 et SUM(chiffre_affaires) égale 109200000.", "Documente systématiquement tes 3 recommandations en citant les chiffres exacts issus de tes requêtes."]'::jsonb,
    solution_md = $sol11$-- 1. Vue officielle Power BI (sans email)
CREATE OR REPLACE VIEW v_ventes_power_bi AS
SELECT
    v.id_vente,
    v.date_vente,
    DATE_TRUNC('month', v.date_vente) AS mois_vente,
    EXTRACT(YEAR FROM v.date_vente) AS annee,
    EXTRACT(MONTH FROM v.date_vente) AS mois_num,
    v.canal,
    v.quantite,
    p.code_produit,
    p.produit,
    p.categorie,
    p.prix_unitaire,
    p.cout_unitaire,
    (v.quantite * p.prix_unitaire) AS chiffre_affaires,
    (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge,
    CASE
        WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 300000 THEN 'Fort'
        WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 150000 THEN 'Moyen'
        ELSE 'Faible'
    END AS statut_marge,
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

-- 2. Réconciliation officielle SQL <-> Power BI
SELECT
    COUNT(*) AS nb_ventes_ref,
    COUNT(DISTINCT code_client) AS clients_actifs_ref,
    SUM(quantite) AS qte_totale_ref,
    SUM(chiffre_affaires) AS ca_total_ref,
    SUM(marge) AS marge_totale_ref,
    ROUND((SUM(marge) * 100.0) / NULLIF(SUM(chiffre_affaires), 0), 1) AS taux_marge_pct_ref
FROM v_ventes_power_bi;

-- 3. Synthèse Direction : CA, marge et part % par canal
WITH par_canal AS (
    SELECT
        canal,
        COUNT(*) AS nb_ventes,
        SUM(chiffre_affaires) AS ca_canal,
        SUM(marge) AS marge_canal
    FROM v_ventes_power_bi
    GROUP BY canal
)
SELECT
    canal,
    nb_ventes,
    ca_canal,
    marge_canal,
    ROUND((ca_canal * 100.0) / NULLIF(SUM(ca_canal) OVER (), 0), 1) AS part_ca_pct
FROM par_canal
ORDER BY ca_canal DESC;$sol11$,
    is_published = TRUE
FROM target_module tm
WHERE e.course_id = tm.course_id
  AND e.module_id = tm.module_id
  AND e.slug = 'postgresql-vers-power-bi';

-- Ressource théorique enrichie du Module 11
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 11
)
UPDATE public.theory_resources r
SET
    summary = 'Checklist finale PostgreSQL → Power BI : vue BI, rôle lecture seule, Import vs DirectQuery, réconciliation et remise.',
    content_md = $res11$### Aide-mémoire final du Module 11

- **Contrat BI** : connecter Power BI à `v_ventes_power_bi` avec le rôle `lecture_reporting` (`SELECT` uniquement, zéro donnée personnelle inutile).
- **Mode de stockage** : **Import** par défaut (rapide, DAX complet) ; **DirectQuery** uniquement si temps réel strict ou volumes massifs.
- **Réconciliation obligatoire** : `120` ventes, `40` clients, `360` unités, `109 200 000 FCFA` CA, `29 880 000 FCFA` marge, `27,4 %` taux de marge.
- **Restitution pro** : toujours accompagner le dashboard de **3 recommandations métier chiffrées**.

### Documentation officielle

- [Connecteur PostgreSQL officiel pour Power BI](https://learn.microsoft.com/fr-fr/power-query/connectors/postgresql)
- [Privilèges et sécurité PostgreSQL](https://www.postgresql.org/docs/current/ddl-priv.html)$res11$,
    is_published = TRUE
FROM target_module tm
WHERE r.course_id = tm.course_id
  AND r.module_id = tm.module_id
  AND r.slug = 'postgresql-privileges';

-- QCM enrichi du Module 11 (6 questions équilibrées A/B/C/D, is_final_test = FALSE, is_active = TRUE)
WITH target_module AS (
    SELECT m.id
    FROM public.modules m
    JOIN public.courses c ON c.id = m.course_id
    WHERE c.slug = 'sql-data-analyst' AND m.order_index = 11
),
seed(order_index, question_type, question, options, answer, difficulty, skill, explanation) AS (
    VALUES
    (
        1, 'qcm',
        'Quel objet PostgreSQL est recommandé pour exposer une couche stable et sécurisée à Power BI ?',
        jsonb_build_array('A) Une table temporaire locale', 'B) Une vue analytique (ou vue matérialisée) dédiée', 'C) Le compte super-administrateur', 'D) Un fichier texte brut'),
        'B', 'debutant', 'Couche BI',
        'Une vue analytique sert de contrat de données stable, masque les champs sensibles et simplifie la maintenance.'
    ),
    (
        2, 'true_false',
        'Avant de publier un rapport Power BI, il est obligatoire de comparer les totaux SQL et Power BI (CA, marge, nombre de ventes).',
        jsonb_build_array('A) Vrai : la réconciliation garantit l''absence de perte, doublon ou erreur de filtre', 'B) Faux, Power BI ne fait jamais d''erreur de type', 'C) Vrai uniquement en mode DirectQuery', 'D) Faux si on utilise une vue'),
        'A', 'debutant', 'Réconciliation',
        'Comparer les totaux SQL de référence aux cartes KPI Power BI valide l''intégrité de bout en bout.'
    ),
    (
        3, 'comprehension',
        'Quelle différence principale distingue le mode Import du mode DirectQuery dans Power BI ?',
        jsonb_build_array('A) Import interdit les mesures DAX', 'B) DirectQuery copie les données en local sur le PC', 'C) Import charge et compresse les données dans Power BI (ultra-rapide), tandis que DirectQuery interroge PostgreSQL à chaque interaction', 'D) Il n''y a aucune différence'),
        'C', 'intermediaire', 'Import vs DirectQuery',
        'Import offre les meilleures performances et tout DAX ; DirectQuery privilégie le temps réel mais sollicite PostgreSQL à chaque clic.'
    ),
    (
        4, 'comprehension',
        'Pourquoi expose-t-on chiffre_affaires et marge (mesures additives) dans la vue BI plutôt que de moyenner une colonne taux_marge_pct dans Power BI ?',
        jsonb_build_array('A) Power BI ne sait pas afficher des pourcentages', 'B) PostgreSQL interdit les pourcentages dans les vues', 'C) Un taux global correct doit être recalculé dynamiquement par SUM(marge) / SUM(ca) selon les filtres actifs', 'D) Les colonnes décimales sont plus lentes que le texte'),
        'C', 'intermediaire', 'Mesures additives BI',
        'La moyenne de pourcentages est biaisée ; exposer CA et marge permet au modèle BI de recalculer le vrai ratio pondéré sur tout filtre.'
    ),
    (
        5, 'qcm',
        'Avec quel type de compte PostgreSQL doit-on configurer la connexion Power BI en production ?',
        jsonb_build_array('A) Le compte administrateur postgres', 'B) Un compte personnel partagé', 'C) Un rôle avec droits DROP et DELETE', 'D) Un rôle dédié lecture seule (ex. lecture_reporting) limité aux vues BI'),
        'D', 'debutant', 'Sécurité Power BI',
        'Le rôle dédié lecture seule applique le principe du moindre privilège et empêche toute altération de la base.'
    ),
    (
        6, 'mini_challenge',
        'Que doit obligatoirement contenir le dossier final remis avec le rapport Power BI ?',
        jsonb_build_array('A) Uniquement des captures d''écran sans chiffres', 'B) Sources, vues, droits, stratégie d''actualisation, réconciliation des totaux et 3 recommandations métier chiffrées', 'C) Seulement la palette de couleurs du thème', 'D) Uniquement le fichier CSV brut'),
        'B', 'avance', 'Livrable professionnel',
        'Une remise professionnelle documente la chaîne technique, prouve la réconciliation et traduit les chiffres en décisions métier.'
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
-- VÉRIFICATION FINALE DES MODULES 9, 10 ET 11 (+ BILAN COMPLET DES 12 MODULES)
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
WHERE c.slug = 'sql-data-analyst'
ORDER BY m.order_index, l.order_index;
