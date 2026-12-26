export interface MementoItem {
  id: string;
  name: string;
  summary: string;
  example: string;
}

export interface MementoSection {
  id: string;
  name: string;
  tagline: string;
  badgeCode: string;
  recommendedLink?: { label: string; href: string };
  items: MementoItem[];
}

type CompactRow = [string, string, string];

function buildItems(prefix: string, rows: CompactRow[]): MementoItem[] {
  return rows.map(([name, summary, example], idx) => ({
    id: `${prefix}-${String(idx + 1).padStart(2, "0")}`,
    name,
    summary,
    example,
  }));
}

export const DATA_ANALYST_SECTIONS: MementoSection[] = [
  {
    id: "excel",
    name: "Excel",
    tagline: "Formules modernes, tableaux croisés et nettoyage rapide",
    badgeCode: "Microsoft Excel / Sheets",
    recommendedLink: { label: "Formation Excel Data Analyst", href: "/excel-data-analyst" },
    items: buildItems("da-excel", [
      ["XLOOKUP / RECHERCHEX", "Recherche une valeur dans un tableau sans limite de sens (remplace RECHERCHEV).", "=RECHERCHEX(A2; Clients!A:A; Clients!C:C; \"Inconnu\")"],
      ["INDEX + MATCH", "Combine INDEX et EQUIV pour des recherches flexibles sur lignes et colonnes.", "=INDEX(C2:C100; EQUIV(E2; A2:A100; 0))"],
      ["SUMIFS & COUNTIFS", "Additionne ou compte des lignes selon plusieurs critères simultanés.", "=SOMME.SI.ENS(CA; Ville; \"Lomé\"; Statut; \"Payé\")"],
      ["IF, IFS & IFERROR", "Applique des règles métier et masque proprement les erreurs de calcul.", "=SIERREUR(CA / Commandes; 0)"],
      ["FILTER", "Extrait dynamiquement toutes les lignes qui répondent à une condition.", "=FILTRE(A2:D100; (C2:C100=\"Lomé\")*(D2:D100>50000))"],
      ["SORT & UNIQUE", "Trie une plage ou extrait la liste sans doublons automatiquement.", "=TRIER(UNIQUE(B2:B500))"],
      ["Fonctions Texte", "Nettoie les chaînes (espaces, majuscules, extraction de codes).", "=SUPPRESPACE(NOMPROPRE(A2))"],
      ["Fonctions Date & Heure", "Calcule des durées, mois, trimestres et délais de livraison.", "=FIN.MOIS(A2; 0)  |  =DATEDIF(Date1; Date2; \"D\")"],
      ["Tableaux Croisés Dynamiques", "Synthétise des milliers de lignes en quelques clics sans formule.", "Insertion -> Tableau croisé dynamique (Lignes: Ville, Valeurs: Somme CA)"],
      ["Mise en forme conditionnelle", "Met en couleur les alertes, retards et meilleurs résultats.", "Barres de données, nuances de couleurs, règles > objectif"],
      ["Rapports Interactifs", "Ajoute des segments (Slicers) pour filtrer tout un tableau de bord.", "Analyse TCD -> Insérer un segment (Mois, Agence, Produit)"],
      ["Power Query", "Automatise l'import et le nettoyage de fichiers CSV/Excel chaque mois.", "Données -> Obtenir des données -> Combiner et transformer"],
    ]),
  },
  {
    id: "sql",
    name: "SQL",
    tagline: "Interroger, croiser et analyser des bases de données d'entreprise",
    badgeCode: "PostgreSQL / SQL",
    recommendedLink: { label: "Formation SQL Data Analyst", href: "/sql-data-analyst" },
    items: buildItems("da-sql", [
      ["SELECT & DISTINCT", "Sélectionne des colonnes et élimine les valeurs en double.", "SELECT DISTINCT ville FROM clients;"],
      ["WHERE & ORDER BY", "Filtre les lignes utiles et trie les résultats.", "SELECT * FROM ventes WHERE montant > 25000 ORDER BY date_vente DESC;"],
      ["Fonctions d'agrégation", "Calcule sommes, moyennes, minimums, maximums et effectifs.", "SELECT COUNT(*), SUM(montant), AVG(montant) FROM ventes;"],
      ["GROUP BY & HAVING", "Regroupe par catégorie puis filtre sur le résultat agrégé.", "SELECT ville, SUM(ca) FROM ventes GROUP BY ville HAVING SUM(ca) > 500000;"],
      ["INNER & LEFT JOIN", "Relie deux tables (ex. ventes + clients) sur une clé commune.", "SELECT v.id, c.nom FROM ventes v LEFT JOIN clients c ON v.client_id = c.id;"],
      ["Self Joins", "Joint une table à elle-même (ex. hiérarchie manager / employé).", "SELECT e.nom, m.nom AS manager FROM employes e LEFT JOIN employes m ON e.manager_id = m.id;"],
      ["UNION & UNION ALL", "Empile les résultats de deux requêtes compatibles.", "SELECT * FROM ventes_2025 UNION ALL SELECT * FROM ventes_2026;"],
      ["CASE WHEN", "Crée des segments ou catégories conditionnelles directement en SQL.", "CASE WHEN ca >= 100000 THEN 'VIP' ELSE 'Standard' END AS segment"],
      ["Sous-requêtes & CTE", "Décompose une analyse complexe en étapes lisibles avec WITH.", "WITH top_villes AS (SELECT ville, SUM(ca) ca FROM ventes GROUP BY ville) SELECT * FROM top_villes;"],
      ["Window Functions", "Calcule classements, cumuls et variations sans perdre le détail des lignes.", "SUM(ca) OVER (PARTITION BY ville ORDER BY mois) AS ca_cumule"],
      ["Fonctions Date", "Regroupe par semaine, mois ou année et calcule des écarts.", "DATE_TRUNC('month', created_at) AS mois"],
      ["COALESCE & NULLIF", "Remplace les NULL et évite les divisions par zéro en SQL.", "COALESCE(remise, 0)  |  ca / NULLIF(nb_commandes, 0)"],
      ["EXISTS & NOT EXISTS", "Vérifie efficacement si un client a passé au moins une commande.", "SELECT * FROM clients c WHERE NOT EXISTS (SELECT 1 FROM ventes v WHERE v.client_id = c.id);"],
    ]),
  },
  {
    id: "powerbi",
    name: "Power BI",
    tagline: "Modélisation en étoile, mesures DAX et tableaux de bord décisionnels",
    badgeCode: "Power BI Desktop & Service",
    recommendedLink: { label: "Formation Power BI Data Analyst", href: "/power-bi-data-analyst" },
    items: buildItems("da-pbi", [
      ["Power Query Editor", "Nettoie, pivote et fusionne les sources avant chargement.", "Accueil -> Transformer les données (étapes reproductibles)"],
      ["Sources de données", "Connecte Excel, CSV, PostgreSQL, dossiers ou APIs web.", "Obtenir les données -> Dossier / Base PostgreSQL / Web"],
      ["Modélisation en étoile", "Sépare tables de faits (ventes) et dimensions (clients, produits, temps).", "1 table Faits_Ventes reliée à Dim_Date, Dim_Client, Dim_Produit"],
      ["Relations (1-à-plusieurs)", "Définit le sens de filtrage propre entre dimensions et faits.", "Dim_Client[id] (1) ---> (*) Faits_Ventes[client_id]"],
      ["Mesures DAX", "Calcule dynamiquement les KPIs selon les filtres actifs du rapport.", "CA Total = SUM(Faits_Ventes[Montant])"],
      ["CALCULATE()", "La fonction DAX reine : modifie le contexte de filtre d'un calcul.", "CA Lomé = CALCULATE([CA Total], Dim_Client[Ville] = \"Lomé\")"],
      ["Colonnes calculées vs Mesures", "Utilise des mesures pour les KPIs (légères) et colonnes pour les segments.", "Mesure = calcul à la volée | Colonne = stockée en RAM"],
      ["Row & Filter Context", "Comprend comment Power BI évalue chaque ligne vs chaque visuel.", "SUMX itère ligne par ligne ; CALCULATE modifie le contexte de filtre"],
      ["Time Intelligence", "Compare mois précédent, année précédente (YoY) et cumul annuel (YTD).", "CA YTD = TOTALYTD([CA Total], Dim_Date[Date])"],
      ["Visualisations claires", "Choisit le bon graphique : KPI cards, barres, courbes, matrices.", "1 page = 1 question métier, 4 à 6 visuels maximum"],
      ["Actualisation planifiée", "Met à jour automatiquement les données sur Power BI Service.", "Power BI Service -> Jeu de données -> Actualisation planifiée"],
      ["Sécurité RLS & Partage", "Restreint chaque responsable d'agence à ses propres données.", "Modélisation -> Gérer les rôles -> [Agence] = USERPRINCIPALNAME()"],
    ]),
  },
  {
    id: "python",
    name: "Python",
    tagline: "Automatisation, nettoyage et analyse exploratoire à grande échelle",
    badgeCode: "Python 3 · Pandas · NumPy",
    recommendedLink: { label: "Mémento 160 fonctions Python", href: "/memento-python" },
    items: buildItems("da-py", [
      ["Variables & Types", "Stocke nombres, textes, booléens et dates proprement.", "ca = 150000; ville = 'Lomé'; actif = True"],
      ["Listes, Tuples & Dictionnaires", "Structures clés pour organiser des données en mémoire.", "client = {'nom': 'Amina', 'ca': 45000, 'ville': 'Lomé'}"],
      ["Boucles & Conditions", "Automatise des règles métier répétitives sur des séries.", "if marge < 0.15: alerte = 'Marge faible'"],
      ["Fonctions réutilisables", "Encapsule un calcul métier pour l'appliquer partout sans copier-coller.", "def taux_marge(ca, cout): return (ca - cout) / ca"],
      ["List Comprehensions", "Transforme ou filtre une liste en une ligne lisible.", "gros_panier = [x for x in paniers if x >= 20000]"],
      ["Pandas & NumPy", "Manipulation de DataFrames et calculs vectorisés ultra-rapides.", "df.groupby('ville')['ca'].agg(['count', 'sum', 'mean'])"],
      ["Matplotlib & Seaborn", "Graphiques professionnels et analyses visuelles multi-variables.", "sns.barplot(data=df, x='agence', y='ca')"],
      ["SciPy & Statsmodels", "Tests statistiques, corrélations, régressions et prévisions.", "stats.ttest_ind(agence_a, agence_b)"],
    ]),
  },
  {
    id: "cleaning",
    name: "Cleaning & EDA",
    tagline: "Fiabiliser les données brutes et révéler les tendances avant de conclure",
    badgeCode: "Qualité & Exploration",
    recommendedLink: { label: "Formation Python Data Analyst", href: "/python-data-analyst" },
    items: buildItems("da-eda", [
      ["Suppression des doublons", "Repère et élimine les factures ou clients enregistrés deux fois.", "df.drop_duplicates(subset=['facture_id'])"],
      ["Gestion des valeurs manquantes", "Décide entre imputation (médiane/0), catégorie 'Inconnu' ou suppression.", "df['delai'] = df['delai'].fillna(df['delai'].median())"],
      ["Correction des types", "Convertit dates texte et montants formatés en vrais types exploitables.", "pd.to_datetime(df['date_commande'])"],
      ["Standardisation des textes", "Unifie 'Lomé', 'LOME ', 'lome' pour éviter de fausser les totaux.", "df['ville'] = df['ville'].str.strip().str.title()"],
      ["Détection d'anomalies (Outliers)", "Repère les erreurs de saisie ou commandes exceptionnelles (IQR / boxplot).", "seuil_haut = q3 + 1.5 * (q3 - q1)"],
      ["Validation des règles métier", "Vérifie qu'aucun prix, quantité ou délai n'est négatif ou incohérent.", "assert (df['montant'] >= 0).all()"],
      ["Analyse univariée", "Examine chaque variable seule : moyenne, médiane, étendue, distribution.", "df['panier'].describe()"],
      ["Analyse bivariée & corrélation", "Croise deux variables (ex. budget pub vs ventes, agence vs retards).", "df[['visiteurs', 'achats']].corr()"],
      ["Tendances & saisonnalité", "Repère les pics hebdomadaires, mensuels ou de fin d'année.", "df.set_index('date')['ventes'].resample('ME').sum()"],
    ]),
  },
  {
    id: "business",
    name: "Business KPIs",
    tagline: "Les indicateurs métier que les dirigeants attendent vraiment",
    badgeCode: "Business Analytics",
    recommendedLink: { label: "Challenge IA, Données & Rentabilité", href: "/challenges" },
    items: buildItems("da-biz", [
      ["CLV / LTV (Valeur Vie Client)", "Revenu total moyen généré par un client sur toute sa relation avec l'entreprise.", "CLV = Panier moyen × Fréquence d'achat × Durée de vie client"],
      ["CAC (Coût d'Acquisition Client)", "Budget marketing & commercial dépensé pour gagner un nouveau client.", "CAC = Dépenses acquisition ÷ Nombre de nouveaux clients"],
      ["Ratio LTV / CAC", "Mesure la rentabilité du modèle d'acquisition (repère sain : ≥ 3).", "LTV / CAC = 90 000 FCFA ÷ 20 000 FCFA = 4,5"],
      ["Taux de conversion", "Pourcentage de visiteurs ou prospects qui passent réellement à l'achat.", "Conversion = (Acheteurs ÷ Visiteurs) × 100"],
      ["Taux de Churn (Attrition)", "Part des clients perdus ou qui ne renouvellent pas sur une période.", "Churn = (Clients perdus ÷ Clients début période) × 100"],
      ["Taux de rétention", "Part des clients conservés d'une période à l'autre (= 100 % − Churn).", "Rétention = ((Clients fin − Nouveaux) ÷ Clients début) × 100"],
      ["AOV (Panier moyen)", "Montant moyen dépensé par commande validée.", "AOV = Chiffre d'affaires total ÷ Nombre de commandes"],
      ["ROI (Retour sur investissement)", "Gain net rapporté au coût engagé sur une campagne ou un projet.", "ROI = ((Gain − Coût) ÷ Coût) × 100"],
      ["Analyse Funnel (Entonnoir)", "Mesure où les clients décrochent entre visite, panier et paiement.", "1 000 visites -> 180 paniers (18 %) -> 72 paiements (40 %)"],
      ["Analyse de Cohortes", "Suit dans le temps la rétention des clients recrutés le même mois.", "Cohorte Janvier : M1 100 % -> M2 48 % -> M3 35 %"],
      ["Cross-Sell & Upsell", "Augmente la valeur client via produits complémentaires ou montée en gamme.", "Ex. Acheteur Livre Statistique -> Pack Data Analyst"],
      ["Croissance MoM & YoY", "Compare mois sur mois (MoM) et année sur année (YoY, hors saisonnalité).", "YoY = ((CA 2026 − CA 2025) ÷ CA 2025) × 100"],
    ]),
  },
  {
    id: "projects",
    name: "4 Projets Portfolio",
    tagline: "4 cas concrets à construire pour prouver tes compétences en entretien",
    badgeCode: "Portfolio Job-Ready",
    recommendedLink: { label: "Pack Full-Stack Data Analyst (-50 %)", href: "/checkout?pack=full-stack-data-analyst" },
    items: buildItems("da-proj", [
      ["Projet 1 : Qualité de l'air (Python)", "Nettoyage, analyse temporelle et visualisation des pics de pollution urbaine.", "Stack : Pandas + Matplotlib + Seaborn + Rapport EDA"],
      ["Projet 2 : Adoption véhicules / mobilité (Excel)", "Tableau de bord dynamique avec Power Query, XLOOKUP et segments interactifs.", "Stack : Excel + Power Query + TCD + Graphiques croisés"],
      ["Projet 3 : Paiements digitaux & Fraude (SQL)", "Détection de transactions atypiques, taux d'échec et montants par opérateur.", "Stack : PostgreSQL + CTE + Window Functions + CASE WHEN"],
      ["Projet 4 : Marché de l'emploi Data & IA (Power BI)", "Dashboard exécutif des compétences demandées, salaires et tendances par région.", "Stack : Power BI + Modèle étoile + DAX + Publication Service"],
    ]),
  },
];
