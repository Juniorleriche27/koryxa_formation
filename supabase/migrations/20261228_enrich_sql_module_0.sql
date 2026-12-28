-- KORYXA FORMATION — SQL DATA ANALYST (POSTGRESQL)
-- Enrichissement complet et pédagogique du MODULE 0 : Découvrir SQL et PostgreSQL
-- À exécuter dans le SQL Editor Supabase (idempotent, conserve is_published = TRUE)

WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 0
),
lesson_updates(slug, title, summary, order_index, estimated_minutes, objectives, content_md, validation_prompt) AS (
    VALUES
    (
        'sql-postgresql-fondamentaux',
        'Comprendre SQL et PostgreSQL',
        'Comprendre le rôle concret de SQL et PostgreSQL en entreprise, lire un schéma relationnel réel (5 tables, clés primaires et étrangères) et installer son environnement de travail.',
        0,
        45,
        '["Expliquer concrètement la différence entre SQL, PostgreSQL et un tableur comme Excel", "Lire un schéma relationnel d''entreprise avec ses 5 tables (regions, produits, clients, ventes, objectifs)", "Distinguer une clé primaire (PRIMARY KEY) d''une clé étrangère (REFERENCES) et comprendre les contraintes de qualité", "Installer PostgreSQL + pgAdmin (ou démarrer immédiatement dans le Laboratoire SQL intégré)"]'::jsonb,
        $lesson0$# Comprendre SQL et PostgreSQL

## 1. Mise en situation : pourquoi les entreprises recrutent des analystes SQL

Imagine que tu arrives lundi matin comme Data Analyst dans une entreprise commerciale qui vend du matériel informatique et du mobilier de bureau (`Laptop Pro 14`, `Écran 27 pouces`, `Imprimante Laser`, `Chaise Ergo`, `Bureau Compact`) dans plusieurs régions (`Dakar`, `Thiès`, `Saint-Louis`, `Kaolack`).

Au début, quand l'entreprise fait 50 ventes par mois, un simple fichier Excel suffit. Mais très vite, la réalité rattrape tout le monde :

- Les ventes dépassent **100 000 lignes** et Excel met 2 minutes à s'ouvrir ou plante.
- Trois personnes modifient le fichier en même temps : personne ne sait plus quelle version est la bonne (`ventes_v2_final_VRAIFINAL.xlsx`).
- Un commercial saisit un prix négatif ou un code client qui n'existe pas, et le chiffre d'affaires du mois devient faux sans que personne ne le remarque.
- La direction veut croiser les ventes avec le catalogue produits, les régions, les responsables commerciaux et les objectifs mensuels.

C'est exactement pour résoudre ces problèmes que **toutes les entreprises sérieuses stockent leurs données dans une base de données relationnelle**, et qu'elles utilisent **SQL** pour les interroger.

---

## 2. SQL vs PostgreSQL : ne plus jamais confondre les deux

Beaucoup de débutants mélangent les deux termes. Voici la manière la plus simple de retenir la différence :

- **SQL (Structured Query Language)** est **la langue** que tu parles pour poser des questions aux données (*« Donne-moi les 10 plus gros clients de Dakar ce mois-ci »*). C'est un standard international utilisé presque partout (PostgreSQL, MySQL, SQL Server, Oracle, BigQuery, Snowflake).
- **PostgreSQL** est **le moteur de base de données** (le logiciel installé sur un serveur ou sur ton ordinateur) qui stocke les tables de manière sécurisée, comprend ton SQL et te renvoie les réponses en quelques millisecondes.

> **Analogie simple** : SQL, c'est comme le français que tu parles pour passer commande. PostgreSQL, c'est le logiciel robuste qui range, protège et prépare tes données en coulisses. Une fois que tu maîtrises SQL sur PostgreSQL, tu sais travailler sur 95 % des bases de données du marché.

---

## 3. Anatomie d'une base relationnelle (avec nos 5 vraies tables)

Une base PostgreSQL est organisée comme une armoire de classement très rigoureuse, du plus large au plus précis :

| Niveau | Rôle concret | Exemple dans notre formation |
|---|---|---|
| **Base de données** | Le grand conteneur d'un projet ou d'une entreprise | `koryxa_entreprise` |
| **Schéma** | Un dossier logique à l'intérieur de la base pour ranger les tables par domaine | `formation_sql` |
| **Table** | Une fiche dédiée à **un seul type d'objet** (comme un onglet Excel propre) | `clients`, `produits`, `ventes` |
| **Colonne (champ)** | Une caractéristique précise, avec un **type imposé** | `prix_unitaire` (nombre décimal), `date_vente` (date) |
| **Ligne (enregistrement)** | Un élément réel concret dans la table | La vente `V0001` du `2026-01-01` |

### Découvre le schéma de notre entreprise pédagogique (`formation_sql`)

Tout au long de cette formation, tu vas travailler sur une vraie mini-base commerciale composée de **5 tables complémentaires** :

1. **`regions`** — Les zones géographiques et leurs responsables (`code_region`, `region`, `responsable`).
   - Exemple : `R01` → `Dakar` → `Awa Ndiaye`.
2. **`produits`** — Le catalogue vendu avec prix de vente et coût d'achat (`code_produit`, `produit`, `categorie`, `prix_unitaire`, `cout_unitaire`).
   - Exemple : `P001` → `Laptop Pro 14` (`Informatique`) vendu `525 000`, coût `385 000`.
3. **`clients`** — Le portefeuille clients (`code_client`, `client`, `segment`, `code_region`, `email`).
   - Exemple : `C001` → `Client 001`, segment `Grand compte`, rattaché à la région `R02` (`Thiès`).
4. **`ventes`** — Chaque transaction réalisée (`id_vente`, `date_vente`, `code_produit`, `code_client`, `quantite`, `canal`).
   - Exemple : `V0001`, le `2026-01-01`, produit `P003`, client `C004`, quantité `2`, canal `En ligne`.
5. **`objectifs`** — Les objectifs mensuels de chiffre d'affaires fixés par la direction (`mois`, `objectif_ca`).
   - Exemple : `2026-01-01` → `9 250 000`.

### Pourquoi séparer en 5 tables au lieu de tout mettre dans un seul grand tableau ?

Regarde la table `ventes` : on n'y réécrit **ni** le nom complet du produit, **ni** son prix, **ni** le nom du responsable régional. On y stocke uniquement `code_produit` (`P003`) et `code_client` (`C004`).

Pourquoi ? Imagine que le responsable de la région `Dakar` change, ou qu'un produit change de libellé.
- Dans un gros fichier Excel unique, tu devrais corriger **10 000 lignes** (avec le risque d'en oublier 300).
- En SQL relationnel, tu modifies **1 seule ligne** dans `regions` ou `produits`, et toute la base reste cohérente immédiatement.

---

## 4. Clé primaire, clé étrangère et types de données

Pour que les 5 tables puissent communiquer sans erreur, SQL utilise deux notions fondamentales que l'on te posera à coup sûr en entretien technique :

### La clé primaire (`PRIMARY KEY`)
C'est **la carte d'identité unique** de chaque ligne d'une table. Elle obéit à deux règles strictes :
- **Jamais vide (`NOT NULL`)** : chaque ligne doit avoir son identifiant.
- **Jamais en double (`UNIQUE`)** : deux produits ne peuvent pas avoir tous les deux le code `P001`.

Dans notre base : `code_region` est la clé primaire de `regions`, `code_produit` celle de `produits`, `code_client` celle de `clients`, `id_vente` celle de `ventes`.

### La clé étrangère (`REFERENCES`)
C'est **le pont** qui relie une table à la clé primaire d'une autre table.
- Dans `clients`, la colonne `code_region` pointe vers `regions(code_region)`.
- Dans `ventes`, `code_produit` pointe vers `produits(code_produit)` et `code_client` pointe vers `clients(code_client)`.

**Conséquence pratique énorme** : si quelqu'un essaie d'enregistrer une vente pour un produit `P999` qui n'existe pas dans `produits`, PostgreSQL **refuse immédiatement l'insertion**. La base se protège toute seule contre les données incohérentes.

### Les 4 types de données les plus courants en PostgreSQL

| Type PostgreSQL | À quoi il sert | Exemple dans notre base |
|---|---|---|
| `text` | Chaîne de caractères (noms, codes, emails, canaux) | `'Laptop Pro 14'`, `'En ligne'` |
| `integer` | Nombre entier sans virgule | `quantite` (`2`, `3`, `4`) |
| `numeric(12,2)` | Nombre décimal **exact** (obligatoire pour l'argent et les prix) | `prix_unitaire` (`525000.00`) |
| `date` | Date calendrier au format international `AAAA-MM-JJ` | `date_vente` (`2026-01-01`) |

---

## 5. Lire le vrai script `01_schema_postgresql.sql` ligne par ligne

Avant de lancer un script en entreprise, un bon analyste sait le lire. Voici un extrait exact du fichier `01_schema_postgresql.sql` fourni dans ce module :

```sql
-- 1. Crée le dossier logique "formation_sql" s'il n'existe pas encore
CREATE SCHEMA IF NOT EXISTS formation_sql;

-- 2. Indique à PostgreSQL de travailler par défaut dans ce schéma
SET search_path TO formation_sql, public;

-- 3. Crée la table produits avec ses règles de sécurité intégrées
CREATE TABLE IF NOT EXISTS produits (
  code_produit  text PRIMARY KEY,
  produit       text NOT NULL,
  categorie     text NOT NULL,
  prix_unitaire numeric(12,2) NOT NULL CHECK (prix_unitaire >= 0),
  cout_unitaire numeric(12,2) NOT NULL CHECK (cout_unitaire >= 0)
);

-- 4. Crée la table ventes reliée aux tables produits et clients
CREATE TABLE IF NOT EXISTS ventes (
  id_vente     text PRIMARY KEY,
  date_vente   date NOT NULL,
  code_produit text NOT NULL REFERENCES produits(code_produit),
  code_client  text NOT NULL REFERENCES clients(code_client),
  quantite     integer NOT NULL CHECK (quantite > 0),
  canal        text NOT NULL
);
```

Remarque la puissance des mots-clés `NOT NULL` et `CHECK (quantite > 0)` :
- Impossible d'enregistrer un produit sans nom (`NOT NULL`).
- Impossible de saisir une vente avec une quantité de `0` ou `-5` (`CHECK (quantite > 0)`).
- Impossible d'avoir un prix négatif (`CHECK (prix_unitaire >= 0)`).

---

## 6. Comment pratiquer dès maintenant (2 options)

### Option A — Pratiquer immédiatement dans le navigateur (0 installation)
Juste en dessous des leçons sur cette page, tu disposes d'un **Laboratoire SQL interactif KORYXA** déjà pré-chargé avec les **5 vraies tables** (`regions`, `produits`, `clients`, `ventes`, `objectifs`). Tu peux écrire et exécuter tes requêtes dès aujourd'hui en 1 clic.

### Option B — Installer PostgreSQL sur ton ordinateur (Windows ou Mac)
Pour ton environnement professionnel local, installe PostgreSQL (gratuit) :
1. Télécharge l'installeur officiel sur [postgresql.org/download](https://www.postgresql.org/download/) (version 16 ou 17).
2. Pendant l'installation, laisse **pgAdmin 4** coché et note bien le mot de passe que tu choisis pour l'utilisateur `postgres`.
3. Ouvre **pgAdmin 4**, fais clic droit sur **Databases → Create → Database…** et nomme-la `koryxa_sql`.
4. Ouvre l'outil **Query Tool**, colle le contenu du fichier `01_schema_postgresql.sql` (téléchargeable sur cette page) et clique sur **Execute (F5)**.
5. Tes 5 tables apparaissent dans `Schemas → formation_sql → Tables`.

---

## 7. Les 4 erreurs classiques de débutant à éviter dès le jour 1

- **Confondre une table SQL avec un onglet Excel libre** : en SQL, on ne met pas de cellules fusionnées, pas de sous-totaux au milieu des lignes et pas de texte dans une colonne de nombres. Chaque ligne représente **une seule entité claire** (c'est ce qu'on appelle le **grain** de la table).
- **Oublier le point-virgule `;`** à la fin d'une requête : si tu écris deux requêtes à la suite sans `;`, PostgreSQL ne sait pas où s'arrête la première.
- **Écrire des requêtes sans regarder d'abord les tables** : un pro inspecte toujours les noms de colonnes, le nombre de lignes et 5 exemples de données avant d'analyser.
- **Modifier ou supprimer des données en production** : en tant que Data Analyst, 95 % de ton travail consiste à **lire** les données (`SELECT`), pas à modifier les tables sources.

---

## 8. Mini auto-vérification (teste-toi avant la Leçon 1)

1. **Question** : Si un collègue te dit *« J'utilise PostgreSQL, donc je n'ai pas besoin d'apprendre SQL »*, que lui réponds-tu ?
   - **Réponse** : C'est l'inverse : PostgreSQL est le moteur qui stocke les données, et **SQL** est le langage indispensable pour lui parler et extraire des réponses.
2. **Question** : Dans notre base `formation_sql`, pourquoi la table `ventes` contient-elle `code_client` (`C004`) au lieu du nom et de l'email du client ?
   - **Réponse** : Pour éviter les doublons et garantir la fiabilité : les informations du client vivent à un seul endroit (`clients`), et `code_client` sert de **clé étrangère** pour faire le lien proprement.
3. **Question** : Que se passe-t-il si on tente d'insérer une vente avec `quantite = -2` dans notre table `ventes` ?
   - **Réponse** : PostgreSQL bloque l'insertion grâce à la contrainte `CHECK (quantite > 0)`.$lesson0$,
        'Explique avec tes propres mots la différence entre SQL et PostgreSQL, puis le rôle d''une clé primaire et d''une clé étrangère dans notre table ventes.'
    ),
    (
        'premiere-requete-select',
        'Écrire une première requête SELECT',
        'Maîtriser la structure d''une requête SELECT professionnelle : choisir ses colonnes, limiter les lignes, créer des alias propres et calculer des indicateurs métier (marge et taux de marge).',
        1,
        45,
        '["Écrire une requête SELECT / FROM / LIMIT propre et lisible", "Comprendre pourquoi éviter SELECT * en production et choisir des colonnes explicites", "Renommer des colonnes proprement avec AS (alias en snake_case)", "Calculer de nouveaux indicateurs métier directement dans SQL (marge unitaire et taux de marge en %)"]'::jsonb,
        $lesson1$# Écrire une première requête SELECT

## 1. Anatomie de la commande la plus utilisée de ta carrière

La commande `SELECT` est l'outil que tu vas utiliser **tous les jours** en tant que Data Analyst. Elle sert à **lire** des données sans jamais modifier ni casser la table d'origine. Tu peux tester autant de `SELECT` que tu veux : il n'y a aucun risque de détruire la base.

Sa structure de base tient en 3 clauses simples :

```sql
SELECT colonne_1, colonne_2
FROM nom_de_la_table
LIMIT 5;
```

Voici comment lire cette requête en français courant :
- **`SELECT`** : *« Quelles colonnes veux-tu afficher dans ton résultat ? »*
- **`FROM`** : *« Dans quelle table dois-je aller chercher ces données ? »*
- **`LIMIT`** : *« Combien de lignes maximum dois-je te montrer ? »*
- **`;`** : *« Ma question s'arrête ici. »*

> **Convention de lisibilité professionnelle** : même si PostgreSQL accepte les mots-clés en minuscules (`select`), les Data Analysts écrivent toujours les mots-clés SQL en **MAJUSCULES** (`SELECT`, `FROM`, `LIMIT`, `AS`) et les noms de tables/colonnes en **minuscules** (`produits`, `prix_unitaire`). Tes requêtes sont 10 fois plus faciles à relire par ton équipe.

---

## 2. Requête n°1 : inspecter une petite table de référence (`regions`)

Quand tu découvres une nouvelle base en entreprise, commence toujours par observer les petites tables de référence (`regions`, `produits`).

```sql
SELECT code_region, region, responsable
FROM regions;
```

**Résultat exact renvoyé par PostgreSQL :**

| code_region | region | responsable |
|---|---|---|
| R01 | Dakar | Awa Ndiaye |
| R02 | Thiès | Moussa Fall |
| R03 | Saint-Louis | Fatou Diop |
| R04 | Kaolack | Idrissa Ba |

En 2 lignes de SQL, tu sais déjà que l'entreprise couvre **4 régions** et tu connais le nom de chaque responsable régional.

---

## 3. Pourquoi un pro évite `SELECT *` (et quand l'utiliser)

Tu verras souvent des tutoriels écrire :

```sql
SELECT *
FROM clients
LIMIT 5;
```

L'étoile `*` signifie *« donne-moi absolument toutes les colonnes de la table »*.

- **Quand c'est utile** : uniquement pendant les 30 premières secondes d'exploration, **toujours accompagné de `LIMIT 5` ou `LIMIT 10`**, pour découvrir à quoi ressemblent les colonnes.
- **Pourquoi l'éviter dans un vrai rapport ou tableau de bord** :
  1. Si la table `ventes` a 80 colonnes et 5 millions de lignes, `SELECT *` sans `LIMIT` surcharge inutilement le réseau et ralentit tout le serveur.
  2. Si un ingénieur ajoute ou déplace une colonne dans la table demain, ton export ou ton Power BI risque de casser.

**Le bon réflexe pro** : liste explicitement les colonnes dont tu as besoin :

```sql
SELECT code_client, client, segment, code_region
FROM clients
LIMIT 5;
```

**Résultat exact :**

| code_client | client | segment | code_region |
|---|---|---|---|
| C001 | Client 001 | Grand compte | R02 |
| C002 | Client 002 | Particulier | R03 |
| C003 | Client 003 | PME | R04 |
| C004 | Client 004 | Grand compte | R01 |
| C005 | Client 005 | Particulier | R02 |

---

## 4. Renommer des colonnes proprement avec `AS` (les alias)

Les noms techniques dans les bases de données ne sont pas toujours très parlants pour un directeur commercial. Le mot-clé **`AS`** te permet de donner un nom propre à une colonne dans le résultat (sans modifier le nom réel dans la table).

```sql
SELECT
  code_produit AS reference,
  produit AS nom_produit,
  categorie,
  prix_unitaire AS prix_vente_fcfa
FROM produits;
```

**Résultat exact :**

| reference | nom_produit | categorie | prix_vente_fcfa |
|---|---|---|---|
| P001 | Laptop Pro 14 | Informatique | 525000 |
| P002 | Écran 27 pouces | Informatique | 185000 |
| P003 | Imprimante Laser | Bureautique | 210000 |
| P004 | Chaise Ergo | Mobilier | 145000 |
| P005 | Bureau Compact | Mobilier | 175000 |

> **Bonne pratique d'alias** : utilise le format `snake_case` (minuscules + tiret bas, sans accents ni espaces, comme `prix_vente_fcfa` ou `marge_unitaire`). Si tu as absolument besoin d'espaces dans un export final, entoure l'alias de **guillemets doubles** (`AS "Prix de vente"`), jamais de guillemets simples (`'...'` est réservé au texte !).

---

## 5. Calculer des indicateurs métier directement dans `SELECT`

SQL n'est pas qu'un outil pour « afficher » des colonnes existantes : tu peux calculer de nouveaux indicateurs à la volée avec `+`, `-`, `*`, `/`.

Regarde la table `produits` : nous avons `prix_unitaire` et `cout_unitaire`, mais pas encore la **marge unitaire** ni le **taux de marge en %**. Calculons-les directement en SQL :

```sql
SELECT
  code_produit,
  produit,
  prix_unitaire,
  cout_unitaire,
  (prix_unitaire - cout_unitaire) AS marge_unitaire,
  ROUND(((prix_unitaire - cout_unitaire) * 100.0) / prix_unitaire, 1) AS taux_marge_pct
FROM produits;
```

**Résultat exact :**

| code_produit | produit | prix_unitaire | cout_unitaire | marge_unitaire | taux_marge_pct |
|---|---|---|---|---|---|
| P001 | Laptop Pro 14 | 525000 | 385000 | 140000 | 26.7 |
| P002 | Écran 27 pouces | 185000 | 132000 | 53000 | 28.6 |
| P003 | Imprimante Laser | 210000 | 158000 | 52000 | 24.8 |
| P004 | Chaise Ergo | 145000 | 92000 | 53000 | 36.6 |
| P005 | Bureau Compact | 175000 | 118000 | 57000 | 32.6 |

**Regarde l'insight métier que ta requête vient de révéler en 10 secondes** :
- Le `Laptop Pro 14` rapporte la plus grosse marge en valeur (`140 000 FCFA` par unité),
- Mais c'est la `Chaise Ergo` qui a le meilleur **taux de marge** (`36,6 %`) !

**Détail technique très important (`100.0` vs `100`)** :
En SQL, si tu divises deux entiers (`53000 / 145000`), certains moteurs font une division entière qui renvoie `0` ! Multiplier par `100.0` (avec un point décimal) force le calcul décimal précis, et `ROUND(..., 1)` arrondit proprement à 1 chiffre après la virgule.

---

## 6. Inspecter les ventes et vérifier le volume (`LIMIT` + `COUNT(*)`)

Avant de présenter n'importe quelle analyse, un Data Analyst vérifie toujours **deux choses** :
1. À quoi ressemblent les premières lignes (`LIMIT 5`) ;
2. Combien de lignes contient la table au total (`COUNT(*)`).

```sql
-- Voir les 5 premières ventes
SELECT id_vente, date_vente, code_produit, code_client, quantite, canal
FROM ventes
LIMIT 5;
```

```sql
-- Compter le nombre total de ventes enregistrées
SELECT COUNT(*) AS nb_total_ventes
FROM ventes;
```

Tu peux aussi utiliser `OFFSET` avec `LIMIT` pour parcourir par pages (par exemple afficher les 5 ventes suivantes après les 5 premières : `LIMIT 5 OFFSET 5`).

---

## 7. À toi de jouer : 3 mini-exercices guidés (teste-les dans le Labo SQL juste dessous !)

### Mini-exercice 1 — Annuaire des responsables régionaux
Écris une requête qui affiche le nom de chaque région sous l'alias `nom_region` et son responsable sous l'alias `chef_region`.

**Solution commentée :**
```sql
SELECT
  region AS nom_region,
  responsable AS chef_region
FROM regions;
```

### Mini-exercice 2 — Les 10 premiers clients et leur contact
Affiche uniquement `code_client`, `client`, `segment` et `email` pour les **10 premiers clients** de la table `clients`.

**Solution commentée :**
```sql
SELECT code_client, client, segment, email
FROM clients
LIMIT 10;
```

### Mini-exercice 3 — Produits avec leur marge unitaire
Affiche `produit`, `categorie`, `prix_unitaire` et la colonne calculée `marge_unitaire` (`prix_unitaire - cout_unitaire`) pour tous les produits.

**Solution commentée :**
```sql
SELECT
  produit,
  categorie,
  prix_unitaire,
  (prix_unitaire - cout_unitaire) AS marge_unitaire
FROM produits;
```

---

## 8. La checklist pro avant d'envoyer une requête à un manager

1. **Colonnes explicites** : pas de `SELECT *` dans une requête finale.
2. **Alias clairs** : chaque colonne calculée a un nom `AS ...` compréhensible sans explication.
3. **Échantillon contrôlé** : j'ai regardé au moins 5 à 10 lignes pour vérifier que les unités, les dates et les arrondis sont cohérents.
4. **Volume connu** : je sais combien de lignes contient ma table source (`COUNT(*)`).$lesson1$,
        'Pourquoi un Data Analyst évite-t-il SELECT * en production, et à quoi sert le mot-clé AS dans une requête SELECT ?'
    )
)
INSERT INTO public.lessons (
    module_id, slug, title, summary, order_index, lesson_type,
    estimated_minutes, objectives, content_md, source_refs, validation_prompt, is_published
)
SELECT
    tm.module_id,
    lu.slug,
    lu.title,
    lu.summary,
    lu.order_index,
    'lesson',
    lu.estimated_minutes,
    lu.objectives,
    lu.content_md,
    '["KORYXA SQL Data Analyst", "PostgreSQL 16+"]'::jsonb,
    lu.validation_prompt,
    TRUE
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

-- Enrichir également l'exercice guidé et la ressource théorique du Module 0
WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 0
)
UPDATE public.exercises e
SET
    brief_md = $ex0$Tu viens de prendre ton poste de Data Analyst. Avant toute analyse avancée, réalise le **diagnostic initial** de la base commerciale `formation_sql` (directement dans le **Laboratoire SQL interactif** ci-dessous ou dans ton pgAdmin local) :

1. **Identifier les régions** : affiche toutes les lignes de la table `regions` avec leurs responsables.
2. **Auditer le catalogue produits** : sélectionne `code_produit`, `produit`, `categorie`, `prix_unitaire` et calcule la `marge_unitaire` (`prix_unitaire - cout_unitaire`) de chaque produit.
3. **Inspecter le portefeuille clients** : affiche les **10 premiers clients** (`code_client`, `client`, `segment`, `code_region`) sans utiliser `SELECT *`.
4. **Contrôler les volumes** : compte le nombre total de lignes dans `clients` et dans `ventes` grâce à `COUNT(*)`.$ex0$,
    expected_result_md = $exp0$- Les **4 régions** (`Dakar`, `Thiès`, `Saint-Louis`, `Kaolack`) s'affichent avec leur responsable.
- Les **5 produits** s'affichent avec une marge unitaire comprise entre `52 000` (`Imprimante Laser`) et `140 000` (`Laptop Pro 14`).
- Une extraction propre de **10 clients** avec 4 colonnes explicites.
- Le volume exact vérifié pour `clients` et `ventes`.$exp0$,
    hints = '["Utilise le Laboratoire SQL interactif juste au-dessus pour tester chaque requête immédiatement sans rien installer.", "Pour calculer la marge : (prix_unitaire - cout_unitaire) AS marge_unitaire.", "Pour limiter à 10 clients, ajoute LIMIT 10 à la fin de ta requête SELECT.", "Pour compter les lignes d''une table : SELECT COUNT(*) AS total FROM ventes;"]'::jsonb,
    is_published = TRUE
FROM target_module tm
WHERE e.course_id = tm.course_id
  AND e.module_id = tm.module_id
  AND e.slug = 'explorer-base-postgresql';

WITH target_course AS (
    SELECT id FROM public.courses WHERE slug = 'sql-data-analyst'
),
target_module AS (
    SELECT m.id AS module_id, c.id AS course_id
    FROM public.modules m
    JOIN target_course c ON c.id = m.course_id
    WHERE m.order_index = 0
)
UPDATE public.theory_resources r
SET
    summary = 'Documentation officielle PostgreSQL (installation, premier schéma, commandes SELECT) et aide-mémoire rapide du Module 0.',
    content_md = $res0$### Aide-mémoire rapide du Module 0

- **SQL** = le langage pour interroger les données. **PostgreSQL** = le moteur qui les stocke et les sécurise.
- **Clé primaire (`PRIMARY KEY`)** = identifiant unique et jamais vide d'une ligne (`code_client`, `code_produit`).
- **Clé étrangère (`REFERENCES`)** = lien fiable vers la clé primaire d'une autre table.
- **Syntaxe de base** : `SELECT col1, col2 AS alias FROM table LIMIT 10;`

### Documentation officielle de référence

- [Tutoriel officiel PostgreSQL — Démarrer pas à pas](https://www.postgresql.org/docs/current/tutorial-start.html)
- [Télécharger PostgreSQL (Windows / Mac / Linux)](https://www.postgresql.org/download/)$res0$,
    is_published = TRUE
FROM target_module tm
WHERE r.course_id = tm.course_id
  AND r.module_id = tm.module_id
  AND r.slug = 'postgresql-tutorial-start';

-- Vérification finale du Module 0
SELECT l.order_index, l.slug, l.title, LENGTH(l.content_md) AS chars_count, l.is_published
FROM public.lessons l
JOIN public.modules m ON m.id = l.module_id
JOIN public.courses c ON c.id = m.course_id
WHERE c.slug = 'sql-data-analyst' AND m.order_index = 0
ORDER BY l.order_index;
