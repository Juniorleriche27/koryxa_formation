export interface ChallengeMission {
  day: number;
  dateLabel: string;
  title: string;
  skill: string;
  aiLeverage: string;
  summary: string;
  theoryPoints: string[];
  datasetFilename: string;
  datasetDescription: string;
  datasetCsv: string;
  aiPromptTitle: string;
  aiPrompt: string;
  deliverableInstructions: string[];
  checklist: string[];
  correctionSummary: string;
  correctionKeyFindings: string[];
  businessRecommendation: string;
}

export interface ChallengeEdition {
  slug: string;
  productCode: string;
  editionBadge: string;
  title: string;
  tagline: string;
  slogan: string;
  datesLabel: string;
  registrationDeadline: string;
  durationLabel: string;
  projectsCount: number;
  price: number;
  originalPrice: number;
  currency: string;
  status: "open" | "upcoming";
  toolsLabel: string;
  targetAudience: string[];
  rewards: { rank: string; prize: string }[];
  whatsappText: string;
  accessCodeHint: string;
  validAccessCodes: string[];
  missions: ChallengeMission[];
}

export const CHALLENGES_CATALOG: ChallengeEdition[] = [
  {
    slug: "ia-donnees-rentabilite",
    productCode: "challenge-ia-donnees-rentabilite",
    editionBadge: "Édition Décembre 2026 • Inscriptions Ouvertes",
    title: "Challenge IA, Données & Rentabilité",
    tagline:
      "7 missions concrètes du 12 au 22 décembre pour exploiter l'IA (ChatGPT, Gemini, Claude) et vos chiffres afin de nettoyer des données, analyser vos marges et prendre des décisions rentables — sans coder.",
    slogan: "Un jour. Une compétence. Un projet concret avec l'IA.",
    datesLabel: "Du 12 au 22 décembre 2026",
    registrationDeadline: "Inscriptions jusqu'au 11 décembre 2026",
    durationLabel: "Du 12 au 22 déc. (7 projets)",
    projectsCount: 7,
    price: 5000,
    originalPrice: 15000,
    currency: "FCFA",
    status: "open",
    toolsLabel: "Excel / Google Sheets + IA (ChatGPT, Gemini ou Claude) · 0 code",
    targetAudience: [
      "Entrepreneurs, commerçants & vendeurs en ligne qui veulent lire leurs marges et arrêter de vendre à perte",
      "Étudiants & diplômés qui veulent maîtriser l'analyse de données assistée par IA avec 7 projets portfolio",
      "Salariés, gestionnaires & freelances qui veulent produire des rapports et dashboards 5× plus vite grâce à l'IA",
    ],
    rewards: [
      {
        rank: "1er Prix · Meilleur Portfolio",
        prize: "Accès offert au Pack Full-Stack Data Analyst (valeur 15 000 FCFA)",
      },
      {
        rank: "2e Prix · Meilleure Analyse Rentabilité",
        prize: "Accès offert au Pack « Mon premier assistant IA » (valeur 11 000 FCFA)",
      },
      {
        rank: "3e Prix · Coup de cœur IA",
        prize: "1 formation certifiante KORYXA au choix offerte (valeur jusqu'à 12 000 FCFA)",
      },
    ],
    whatsappText:
      "Bonjour KORYXA, je souhaite m'inscrire au Challenge Décembre 2026 : IA, Données & Rentabilité (du 12 au 22 décembre - 5 000 FCFA).",
    accessCodeHint: "Code reçu par e-mail ou WhatsApp après règlement KORYXA Pay",
    validAccessCodes: ["KORYXA-DEC26", "DECEMBRE2026", "KORYXA-IA-DATA"],
    missions: [
      {
        day: 1,
        dateLabel: "12 décembre",
        title: "Nettoyer et structurer un fichier de ventes avec l'IA",
        skill: "Audit qualité & nettoyage assisté par IA",
        aiLeverage: "Détecter les doublons, fautes de saisie et valeurs manquantes en 60 secondes avec un prompt structuré",
        summary:
          "Avant toute décision rentable, vos données doivent être fiables. Vous auditez un vrai fichier de ventes e-commerce rempli d'erreurs courantes (doublons, montants manquants, villes mal orthographiées) en utilisant l'IA comme copilote.",
        theoryPoints: [
          "Une seule ligne en double ou un montant vide peut fausser votre chiffre d'affaires de 15 à 30 %.",
          "La règle d'or IA + Data : on ne demande jamais « nettoie mon fichier » sans règles précises — on fournit un protocole d'audit (doublons, formats de date, valeurs nulles, standardisation).",
          "On conserve toujours une copie brute (« raw ») et un onglet nettoyé (« clean ») pour pouvoir justifier chaque correction.",
        ],
        datasetFilename: "jour1_ventes_boutique_brutes.csv",
        datasetDescription: "12 commandes d'une boutique WhatsApp / Instagram à Lomé et Cotonou contenant volontairement des doublons, un prix manquant et des noms de villes incohérents.",
        datasetCsv: [
          "commande_id;date;client;ville;produit;quantite;prix_unitaire_fcfa;statut",
          "CMD-001;12/11/2026;Afi Mensah;Lomé;Sac Cuir Classic;1;18000;Payé",
          "CMD-002;12-11-2026;Koffi Adjo;lome;Montre Minimal;2;12500;Payé",
          "CMD-002;12-11-2026;Koffi Adjo;lome;Montre Minimal;2;12500;Payé",
          "CMD-003;13/11/2026;Mariam Diallo;Cotonou;Sac Cuir Classic;1;;Payé",
          "CMD-004;14/11/2026;Jean-Luc Tossou;LOMÉ;Ceinture Cuir;3;6000;Annulé",
          "CMD-005;14/11/2026;Nadia Kaboré;Abidjan;Montre Minimal;1;12500;Payé",
          "CMD-006;15/11/2026;Yao Agbeko;Lome;Sac Cuir Classic;2;18000;Payé",
          "CMD-007;16/11/2026;Binta Traoré;Cotonou ;Parfum Oud 50ml;2;15000;Payé",
          "CMD-008;16/11/2026;Sébastien K.;Lomé;Parfum Oud 50ml;1;15000;En attente",
          "CMD-009;17/11/2026;Afi Mensah;Lomé;Ceinture Cuir;2;6000;Payé",
          "CMD-010;18/11/2026;Chantal Dossou;Cotonou;Montre Minimal;1;12500;Payé",
        ].join("\n"),
        aiPromptTitle: "Prompt IA d'audit & nettoyage (ChatGPT / Gemini / Claude)",
        aiPrompt: `Tu es un Data Analyst senior spécialisé en e-commerce africain.
Voici un extrait CSV de mes ventes brutes (séparateur ";").
1. Liste TOUTES les anomalies détectées (doublons exacts, valeurs manquantes, formats de dates incohérents, casse/espaces sur les villes, statuts à exclure du CA réel).
2. Propose les règles de nettoyage précises.
3. Donne-moi le tableau propre prêt à coller dans Excel/Google Sheets avec une colonne "ca_fcfa = quantite * prix_unitaire_fcfa".
4. Calcule le chiffre d'affaires réel (commandes "Payé" uniquement) avant et après nettoyage.`,
        deliverableInstructions: [
          "Téléchargez le fichier CSV du Jour 1 et ouvrez-le dans Excel ou Google Sheets.",
          "Copiez le Prompt IA ci-dessus, collez le contenu du CSV dans votre IA (ChatGPT, Gemini ou Claude) et vérifiez ses détections.",
          "Calculez le Chiffre d'Affaires réel encaissé (statut = Payé uniquement, sans doublon) et rédigez votre mini-rapport de 4 lignes ci-dessous.",
        ],
        checklist: [
          "J'ai supprimé la commande en double (CMD-002)",
          "J'ai complété le prix manquant du Sac Cuir Classic (18 000 FCFA) sur CMD-003",
          "J'ai standardisé les noms de villes (Lomé, Cotonou, Abidjan)",
          "J'ai exclu les commandes « Annulé » et « En attente » du CA encaissé",
        ],
        correctionSummary:
          "Sans nettoyage, le fichier affichait un faux total gonflé par un doublon (25 000 F) et des commandes non encaissées (33 000 F), tout en oubliant 18 000 F sur CMD-003.",
        correctionKeyFindings: [
          "Doublon détecté : CMD-002 (Koffi Adjo) apparaît deux fois → retrait de 25 000 FCFA fictifs.",
          "Prix manquant sur CMD-003 : le Sac Cuir Classic coûte 18 000 FCFA d'après CMD-001 et CMD-006 → imputation vérifiée.",
          "Statuts hors encaissement : CMD-004 (Annulé, 18 000 F) et CMD-008 (En attente, 15 000 F) sont écartés du CA encaissé.",
          "CA net encaissé après nettoyage : 18 000 + 25 000 + 18 000 + 12 500 + 36 000 + 30 000 + 12 000 + 12 500 = 164 000 FCFA (8 commandes payées).",
        ],
        businessRecommendation:
          "Imposez une liste déroulante pour les villes et les produits dans votre fichier de commandes : 80 % des erreurs disparaissent dès la saisie.",
      },
      {
        day: 2,
        dateLabel: "13 décembre",
        title: "Moyenne, Médiane & Panier Réel — Ne plus se tromper de cible",
        skill: "Statistiques descriptives utiles & diagnostic IA",
        aiLeverage: "Utiliser l'IA pour expliquer simplement l'écart moyenne/médiane et en tirer une stratégie de prix",
        summary:
          "Beaucoup d'entrepreneurs fixent leurs offres sur une « moyenne » trompeuse. Vous analysez 15 paniers clients où 2 grosses commandes B2B faussent complètement la lecture, puis vous faites rédiger un diagnostic actionnable par l'IA.",
        theoryPoints: [
          "La moyenne additionne tout et divise par le nombre de clients : un seul très gros client la tire fortement vers le haut.",
          "La médiane coupe vos clients exactement en deux : 50 % dépensent moins, 50 % dépensent plus — c'est le vrai profil du client typique.",
          "Quand Moyenne > 1,5 × Médiane, vous avez en réalité deux business différents (particuliers vs gros comptes) qui demandent deux offres distinctes.",
        ],
        datasetFilename: "jour2_commandes_clients_decembre.csv",
        datasetDescription: "15 paniers clients enregistrés sur 10 jours avec deux commandes grossistes atypiques.",
        datasetCsv: [
          "client_id;canal;panier_fcfa",
          "C01;WhatsApp;6500",
          "C02;Instagram;8000",
          "C03;Facebook;7000",
          "C04;WhatsApp;9500",
          "C05;WhatsApp;11000",
          "C06;Instagram;6000",
          "C07;Facebook;7500",
          "C08;WhatsApp;8500",
          "C09;Boutique;12000",
          "C10;WhatsApp;9000",
          "C11;Facebook;5500",
          "C12;Instagram;10000",
          "C13;WhatsApp;8000",
          "C14;B2B Direct;145000",
          "C15;B2B Direct;180000",
        ].join("\n"),
        aiPromptTitle: "Prompt IA de diagnostic Moyenne vs Médiane",
        aiPrompt: `Agis comme un consultant Data & Pricing.
Analyse ce tableau de 15 paniers clients (en FCFA) :
1. Calcule la moyenne, la médiane, le minimum, le maximum et le chiffre d'affaires total.
2. Explique en 3 phrases simples (comme à un commerçant non technicien) pourquoi se baser sur la moyenne serait une grave erreur commerciale ici.
3. Propose 2 offres concrètes adaptées : une offre packagée pour les particuliers autour de la médiane, et une offre B2B dédiée.`,
        deliverableInstructions: [
          "Calculez dans Excel/Sheets (=MOYENNE et =MEDIANE) ou vérifiez avec votre IA le panier moyen et le panier médian.",
          "Comparez l'écart entre les deux chiffres.",
          "Soumettez ci-dessous vos deux chiffres clés + votre proposition d'offre pour augmenter le panier médian.",
        ],
        checklist: [
          "J'ai calculé la moyenne exacte (~28 900 FCFA)",
          "J'ai calculé la médiane exacte (8 500 FCFA)",
          "J'ai identifié les 2 commandes atypiques (C14 et C15)",
          "J'ai formulé une offre packagée adaptée au client typique",
        ],
        correctionSummary:
          "Le panier moyen affiche 28 900 FCFA alors que le client typique (médiane) ne dépense que 8 500 FCFA : les 2 commandes B2B représentent 75 % du CA à elles seules.",
        correctionKeyFindings: [
          "CA total : 433 500 FCFA | Panier moyen : 28 900 FCFA | Panier médian : 8 500 FCFA.",
          "Si vous créez un pack grand public à 25 000 FCFA en vous fiant à la moyenne, plus de 85 % de vos clients WhatsApp/Facebook le trouveront trop cher.",
          "La vraie opportunité grand public est un pack malin à 12 000–14 000 FCFA (upsell naturel au-dessus de 8 500 FCFA).",
        ],
        businessRecommendation:
          "Séparez immédiatement votre suivi particuliers (objectif : faire passer la médiane de 8 500 F à 12 000 F via des lots) et votre prospection B2B (objectif : signer 2 nouveaux grossistes par mois).",
      },
      {
        day: 3,
        dateLabel: "15 décembre",
        title: "Coûts cachés, Marges & Produits qui vous font perdre de l'argent",
        skill: "Calcul de marge nette unitaire & arbitrage catalogue",
        aiLeverage: "Faire modéliser par l'IA la marge nette après pub, livraison et emballage, puis simuler les nouveaux prix",
        summary:
          "Vendre beaucoup ne signifie pas gagner de l'argent. Vous analysez un catalogue de 6 produits en intégrant les frais réels (coût d'achat, livraison subventionnée, pub Facebook/TikTok, emballage) pour repérer les faux best-sellers.",
        theoryPoints: [
          "Marge brute = Prix de vente − Coût d'achat. Elle est souvent flatteuse… et dangereuse.",
          "Marge nette = Prix de vente − (Achat + Emballage + Livraison offerte + Coût pub par vente).",
          "Un produit à fort volume mais à marge nette négative vous appauvrit à chaque nouvelle commande.",
        ],
        datasetFilename: "jour3_catalogue_couts_marges.csv",
        datasetDescription: "6 produits vendus sur un mois avec prix de vente, coûts directs et frais cachés (pub, emballage, livraison).",
        datasetCsv: [
          "produit;ventes_mois;prix_vente_fcfa;cout_achat_fcfa;emballage_fcfa;livraison_offerte_fcfa;cout_pub_par_vente_fcfa",
          "Pack Skincare Éclat;42;12000;7200;800;1500;3200",
          "Sérum Vitamine C;35;9500;4000;500;0;1800",
          "Beurre Karité Bio 250g;60;4500;2100;600;1000;1200",
          "Coffret Cadeau Premium;18;25000;11500;1500;1500;3500",
          "Savon Noir Artisanal;50;3000;1200;300;0;700",
          "Huile Barbe & Cheveux;28;8000;3100;500;0;1500",
        ].join("\n"),
        aiPromptTitle: "Prompt IA d'audit de rentabilité par produit",
        aiPrompt: `Tu es directeur financier pour une PME e-commerce.
À partir de ce tableau CSV :
1. Calcule pour chaque produit : le Coût Complet Unitaire, la Marge Nette Unitaire (FCFA), le Taux de Marge Nette (%) et le Bénéfice Net Mensuel Total.
2. Classe les produits du plus rentable au moins rentable.
3. Identifie clairement les produits qui FONT PERDRE de l'argent malgré de bonnes ventes.
4. Propose 3 décisions chiffrées (hausse de prix, arrêt livraison gratuite, vente en lot) pour rendre tout le catalogue rentable.`,
        deliverableInstructions: [
          "Calculez la marge nette unitaire et le bénéfice mensuel de chacun des 6 produits dans votre tableur avec l'aide du Prompt IA.",
          "Repérez les 2 produits déficitaires qui détruisent votre bénéfice.",
          "Soumettez votre diagnostic et vos 2 décisions prioritaires de réajustement.",
        ],
        checklist: [
          "J'ai calculé le coût complet unitaire de chaque produit",
          "J'ai identifié les 2 produits vendus à perte (Pack Skincare Éclat et Beurre Karité Bio)",
          "J'ai repéré les 2 champions de marge (Coffret Cadeau Premium et Sérum Vitamine C)",
          "J'ai proposé un ajustement concret (prix minimum ou suppression de la livraison offerte)",
        ],
        correctionSummary:
          "Les deux produits les plus vendus en volume (Beurre Karité : 60 ventes, Pack Skincare : 42 ventes) font en réalité PERDRE 53 400 FCFA par mois à la boutique !",
        correctionKeyFindings: [
          "Pack Skincare Éclat : coût complet 12 700 F pour un prix de 12 000 F → perte de -700 F/vente (-29 400 F/mois).",
          "Beurre Karité Bio : coût complet 4 900 F pour un prix de 4 500 F → perte de -400 F/vente (-24 000 F/mois).",
          "Champions rentables : Coffret Cadeau (+7 000 F/u → +126 000 F/mois), Sérum Vitamine C (+3 200 F/u → +112 000 F/mois), Huile Barbe (+2 900 F/u → +81 200 F/mois), Savon Noir (+800 F/u → +40 000 F/mois).",
          "Bénéfice net global actuel : 305 800 F. En corrigeant juste les 2 produits déficitaires, il grimpe au-delà de 380 000 F sans dépenser 1 F de pub en plus.",
        ],
        businessRecommendation:
          "Ne offrez jamais la livraison sur un produit en dessous de 10 000 FCFA : vendez le Beurre Karité par lot de 3 (12 500 F) et passez le Pack Skincare à 14 500 F.",
      },
      {
        day: 4,
        dateLabel: "16 décembre",
        title: "Croissance, Saisonnalité & Alertes de baisse avec l'IA",
        skill: "Analyse de tendance mensuelle & détection d'anomalies",
        aiLeverage: "Faire analyser 6 mois de ventes + dépenses pub pour détecter l'essoufflement du ROAS avant la casse",
        summary:
          "Votre chiffre d'affaires augmente-t-il vraiment parce que vous grandissez, ou simplement parce que vous dépensez deux fois plus en pub ? Vous analysez 6 mois d'historique pour calculer croissance mensuelle et retour sur dépense pub (ROAS).",
        theoryPoints: [
          "Taux de croissance mensuel = (CA mois N − CA mois N-1) / CA mois N-1.",
          "ROAS (Return On Ad Spend) = Chiffre d'affaires / Budget publicitaire. En dessous de 3× en e-commerce, la marge disparaît vite.",
          "Croiser CA, commandes et budget pub révèle immédiatement les mois où l'acquisition dérape.",
        ],
        datasetFilename: "jour4_evolution_ventes_6mois.csv",
        datasetDescription: "Historique sur 6 mois (juin à novembre) : chiffre d'affaires, nombre de commandes et dépenses publicitaires.",
        datasetCsv: [
          "mois;ca_fcfa;commandes;budget_pub_fcfa",
          "2026-06;620000;54;95000",
          "2026-07;710000;61;105000",
          "2026-08;790000;68;115000",
          "2026-09;830000;70;165000",
          "2026-10;860000;72;230000",
          "2026-11;810000;66;260000",
        ].join("\n"),
        aiPromptTitle: "Prompt IA d'analyse de croissance & ROAS",
        aiPrompt: `Tu es analyste performance marketing & croissance.
Analyse ces 6 mois de données (en FCFA) :
1. Calcule pour chaque mois : le taux de croissance du CA (%), le panier moyen, le ROAS (CA / Budget Pub) et le Coût d'Acquisition par Commande (CAC = Budget Pub / Commandes).
2. Identifie exactement le mois où la rentabilité marketing a commencé à se dégrader.
3. Propose un plan de redressement concret en 3 étapes pour décembre afin de ramener le ROAS au-dessus de 5×.`,
        deliverableInstructions: [
          "Calculez la croissance mensuelle, le ROAS et le coût par commande sur les 6 mois.",
          "Identifiez le point de bascule où la pub devient de moins en moins efficace.",
          "Soumettez vos chiffres d'alerte et votre plan de correction pour décembre.",
        ],
        checklist: [
          "J'ai calculé le ROAS de juin (6,5×) à novembre (3,1×)",
          "J'ai calculé le coût pub par commande (passé de 1 759 F à 3 939 F)",
          "J'ai identifié le mois de bascule (septembre/octobre)",
          "J'ai formulé 3 actions concrètes pour relancer la rentabilité sans brûler le budget pub",
        ],
        correctionSummary:
          "En surface, le CA a progressé jusqu'en octobre, mais le budget pub a presque triplé (de 95 000 F à 260 000 F) : le ROAS s'est effondré de 6,5× à 3,1× !",
        correctionKeyFindings: [
          "De juin à août, le ROAS est excellent (6,5× à 6,9×) avec un coût par commande stable (~1 700 F).",
          "Dès septembre, la dépense pub bondit de +43 % mais le CA ne suit pas (+5 %) : fatigue créative ou mauvais ciblage.",
          "En novembre, le CA recule (-5,8 %) malgré un budget record de 260 000 F : chaque commande coûte désormais 3 939 F en pub (+124 % vs juin).",
        ],
        businessRecommendation:
          "Coupez les campagnes publicitaires sous 4× de ROAS, renouvelez les créatifs vidéo (témoignages clients), et relancez gratuitement vos anciens acheteurs sur WhatsApp avant d'augmenter le budget.",
      },
      {
        day: 5,
        dateLabel: "18 décembre",
        title: "Segmentation Clients Pareto 80/20 & Relance IA personnalisée",
        skill: "Analyse ABC / Pareto & fidélisation assistée par IA",
        aiLeverage: "Segmenter vos clients VIP en 1 clic et générer des messages WhatsApp de relance personnalisés par segment",
        summary:
          "Acquérir un nouveau client coûte 5 fois plus cher que de revendre à un client satisfait. Vous appliquez la loi de Pareto (80/20) sur une base clients réelle et utilisez l'IA pour préparer une campagne de relance ciblée à coût zéro.",
        theoryPoints: [
          "La loi de Pareto montre qu'environ 20 à 30 % des clients génèrent 70 à 80 % du chiffre d'affaires.",
          "On classe les clients en 3 groupes : VIP (A — fidèles à forte valeur), Réguliers (B — potentiel à développer), Occasionnels/Dormants (C — à réactiver).",
          "L'IA excelle pour rédiger un message court, chaleureux et personnalisé par segment (sans ton robotique).",
        ],
        datasetFilename: "jour5_base_clients_fidelite.csv",
        datasetDescription: "12 clients avec nombre d'achats, montant total dépensé et nombre de jours depuis la dernière commande.",
        datasetCsv: [
          "client;ville;nb_achats;total_depense_fcfa;jours_depuis_dernier_achat",
          "Amélie K.;Lomé;9;215000;12",
          "Brice A.;Cotonou;7;178000;18",
          "Djeneba S.;Abidjan;6;142000;45",
          "Euloge M.;Lomé;4;68000;22",
          "Fanta T.;Dakar;3;52000;30",
          "Gilles N.;Lomé;3;44000;65",
          "Hawa O.;Ouaga;2;28000;15",
          "Ibrahim C.;Cotonou;2;24000;80",
          "Joëlle D.;Lomé;1;14000;10",
          "Komi B.;Lomé;1;12000;95",
          "Laure E.;Abidjan;1;11000;110",
          "Moussa Z.;Lomé;1;9000;50",
        ].join("\n"),
        aiPromptTitle: "Prompt IA de segmentation Pareto + messages WhatsApp",
        aiPrompt: `Tu es spécialiste CRM & Fidélisation.
À partir de cette base clients :
1. Calcule le CA total et le pourcentage cumulé de chaque client (trié du plus gros au plus petit).
2. Segmente en 3 catégories : VIP (Top 25 % du portefeuille), Potentiel (intermédiaires), Dormants (> 45 jours sans achat).
3. Repère la cliente VIP à risque de perte (forte dépense mais inactive depuis plus d'un mois).
4. Rédige 2 messages WhatsApp courts, humains et persuasifs (max 5 lignes chacun) : un pour remercier et vendre une avant-première aux VIP, un pour réactiver les dormants.`,
        deliverableInstructions: [
          "Calculez la part (%) des 3 meilleurs clients dans le chiffre d'affaires total.",
          "Identifiez la cliente VIP qui n'a pas commandé depuis 45 jours (signal de perte à sauver d'urgence).",
          "Soumettez votre calcul Pareto + votre meilleur message WhatsApp généré et adapté par vos soins.",
        ],
        checklist: [
          "J'ai calculé le CA total (797 000 FCFA) et la part du Top 3 (67,1 %)",
          "J'ai identifié Djeneba S. (142 000 F, inactive depuis 45 jours) comme priorité absolue",
          "J'ai séparé VIP, Réguliers et Dormants",
          "J'ai rédigé et affiné un message WhatsApp court, naturel et orienté action",
        ],
        correctionSummary:
          "3 clients sur 12 (25 %) génèrent 535 000 FCFA, soit 67,1 % du chiffre d'affaires total ! Et l'une d'elles (Djeneba S.) n'a plus commandé depuis 45 jours.",
        correctionKeyFindings: [
          "Top 3 VIP : Amélie K. (215 000 F), Brice A. (178 000 F), Djeneba S. (142 000 F) = 535 000 F sur 797 000 F.",
          "Alerte VIP : Djeneba S. (Abidjan, 6 achats, 142 000 F) est inactive depuis 45 jours — un message personnalisé avec une offre prioritaire peut sauver plus de 100 000 F de CA futur.",
          "Clients dormants à réactiver : Gilles N. (65j), Ibrahim C. (80j), Komi B. (95j), Laure E. (110j).",
        ],
        businessRecommendation:
          "Chaque vendredi, envoyez 5 messages WhatsApp personnalisés (pas de diffusion générique) à vos VIP et clients inactifs depuis 30–45 jours : c'est votre canal le plus rentable (coût = 0 FCFA).",
      },
      {
        day: 6,
        dateLabel: "19 décembre",
        title: "Construire un Tableau de Bord Décisionnel (5 KPIs + formules IA)",
        skill: "Conception de dashboard lisible en 30 secondes",
        aiLeverage: "Faire écrire les formules Excel/Google Sheets (SOMME.SI, NB.SI, taux) par l'IA et choisir les bons graphiques",
        summary:
          "Un bon tableau de bord ne montre pas 40 chiffres : il répond en 30 secondes à 5 questions vitales. Vous utilisez l'IA pour générer exactement les formules Excel/Sheets et structurer un mini-dashboard de pilotage par canal.",
        theoryPoints: [
          "Règle des 5 KPIs : Chiffre d'Affaires, Bénéfice Net, Taux de Marge (%), Panier Moyen, Canal le plus rentable.",
          "Ne mélangez jamais des camemberts à 12 tranches : utilisez des barres horizontales pour comparer des canaux ou produits, et une courbe pour l'évolution dans le temps.",
          "L'IA peut écrire et déboguer vos formules Excel/Google Sheets en français (`SOMME.SI.ENS`, `SIERREUR`) en quelques secondes.",
        ],
        datasetFilename: "jour6_synthese_kpi_activite.csv",
        datasetDescription: "Performance détaillée par canal de vente (WhatsApp, Instagram, Facebook, Boutique, B2B) : CA, coûts totaux et commandes.",
        datasetCsv: [
          "canal;commandes;ca_fcfa;couts_totaux_fcfa;budget_pub_fcfa",
          "WhatsApp Organique;48;528000;295000;0",
          "Instagram Ads;34;408000;245000;85000",
          "Facebook Ads;41;451000;280000;125000",
          "Boutique Physique;22;352000;210000;15000",
          "Partenaires B2B;6;420000;240000;10000",
        ].join("\n"),
        aiPromptTitle: "Prompt IA générateur de Dashboard & formules Excel/Sheets",
        aiPrompt: `Tu es expert Excel / Google Sheets & Business Intelligence.
Voici les performances de mes 5 canaux de vente (en FCFA).
1. Donne-moi les formules exactes Excel en français pour calculer : Bénéfice Net par canal (CA - Coûts Totaux - Budget Pub), Taux de Marge Nette (%), Panier Moyen par canal, et les totaux globaux.
2. Indique quels 2 graphiques exacts créer pour qu'un dirigeant comprenne la situation en 30 secondes.
3. Calcule les 5 KPIs globaux et désigne le canal #1 à renforcer en priorité.`,
        deliverableInstructions: [
          "Montez le tableau récapitulatif dans Excel ou Google Sheets avec les formules générées par votre IA.",
          "Ajoutez 1 graphique en barres comparant le Bénéfice Net par canal.",
          "Soumettez vos 5 KPIs globaux + le canal champion identifié (et pourquoi ce n'est pas forcément celui avec le plus gros budget pub).",
        ],
        checklist: [
          "J'ai calculé le CA global (2 159 000 FCFA) et le Bénéfice Net global (654 000 FCFA)",
          "J'ai calculé le Taux de Marge Nette global (30,3 %)",
          "J'ai comparé le Bénéfice Net par canal (WhatsApp Organique = 233 000 F vs Facebook Ads = 46 000 F)",
          "J'ai créé au moins un graphique clair dans mon tableur",
        ],
        correctionSummary:
          "Facebook Ads génère 451 000 F de CA mais seulement 46 000 F de bénéfice net (10,2 % de marge), tandis que WhatsApp Organique (233 000 F) et B2B (170 000 F) produisent 61,6 % de tout le bénéfice !",
        correctionKeyFindings: [
          "KPIs globaux : 151 commandes | CA = 2 159 000 F | Coûts + Pub = 1 505 000 F | Bénéfice Net = 654 000 F (30,3 % de marge nette) | Panier moyen = 14 298 F.",
          "Classement par Bénéfice Net : 1. WhatsApp Organique (233 000 F · 44,1 %), 2. Partenaires B2B (170 000 F · 40,5 %), 3. Boutique (127 000 F · 36,1 %), 4. Instagram Ads (78 000 F · 19,1 %), 5. Facebook Ads (46 000 F · 10,2 %).",
          "Graphiques recommandés : Barres horizontales « Bénéfice Net par Canal » + Barres groupées « CA vs Bénéfice Net ».",
        ],
        businessRecommendation:
          "Transformez vos publicités Facebook/Instagram en tunnel vers WhatsApp (pour capter les contacts et revendre sans repayer de pub), et consacrez 2h par semaine à décrocher 2 nouveaux comptes B2B.",
      },
      {
        day: 7,
        dateLabel: "20–21 décembre (Bilan & Top 3 le 22 déc.)",
        title: "Projet de Synthèse : Note Décisionnelle IA (+25 % de bénéfice)",
        skill: "Restitution exécutive & plan d'action chiffré",
        aiLeverage: "Combiner toutes vos analyses (J1 à J6) avec l'IA pour produire une note stratégique digne d'un consultant",
        summary:
          "C'est le livrable final qui entre directement dans votre portfolio (ou que vous appliquez dans votre propre entreprise dès demain) : un audit complet d'une PME fictive « Maison Kora » avec 3 décisions chiffrées pour faire bondir son bénéfice net de +25 % en 60 jours.",
        theoryPoints: [
          "Un décideur n'a pas besoin de 20 pages : une note stratégique d'1 page suit toujours le format Constat chiffré → 3 Priorités d'action → Impact financier estimé.",
          "Avec l'IA, vous passez 80 % de votre temps sur la qualité des décisions et la vérification des chiffres, pas sur la mise en forme.",
          "Ce projet final valide votre attestation KORYXA et vous qualifie pour le Top 3 du 22 décembre.",
        ],
        datasetFilename: "jour7_audit_complet_maison_kora.csv",
        datasetDescription: "Synthèse financière complète de la PME « Maison Kora » sur le trimestre : 4 gammes de produits, volumes, prix, coûts, pub et taux de rachat.",
        datasetCsv: [
          "gamme;ventes_trimestre;prix_fcfa;cout_produit_fcfa;livraison_offerte_fcfa;pub_trimestre_fcfa;taux_rachat_pct",
          "Gamme Accessoires;180;7000;4200;1000;380000;12",
          "Gamme Maroquinerie;95;22000;10500;1500;290000;34",
          "Gamme Coffrets Pro;32;45000;19000;2000;110000;58",
          "Gamme Entretien;140;4000;1600;0;45000;46",
        ].join("\n"),
        aiPromptTitle: "Prompt IA de rédaction de Note Exécutive Stratégique",
        aiPrompt: `Tu es un consultant senior Data & Rentabilité qui prépare une note exécutive d'1 page pour la dirigeante de « Maison Kora ».
Voici les résultats du trimestre par gamme (en FCFA).
1. Calcule le CA, la Marge avant pub, le Bénéfice Net réel (après pub) et le taux de marge nette de chaque gamme, puis le total de l'entreprise.
2. Identifie la gamme qui détruit de la trésorerie et la pépite sous-exploitée (meilleure marge + meilleur taux de rachat).
3. Rédige une Note de Décision claire et structurée (max 250 mots) avec 3 actions chiffrées sur 60 jours pour augmenter le bénéfice net d'au moins +25 %.`,
        deliverableInstructions: [
          "Téléchargez le dossier final « Maison Kora » et réalisez l'audit complet de rentabilité des 4 gammes.",
          "Utilisez l'IA pour structurer votre Note de Décision d'1 page (Constat chiffré + 3 actions concrètes + gain estimé en FCFA).",
          "Soumettez votre Note Stratégique finale ci-dessous pour débloquer le corrigé de référence et générer votre Attestation KORYXA officielle.",
        ],
        checklist: [
          "J'ai calculé le bénéfice net des 4 gammes (Total = 1 516 000 FCFA)",
          "J'ai repéré que la Gamme Accessoires est déficitaire (-56 000 FCFA après pub et livraison)",
          "J'ai identifié la Gamme Coffrets Pro (658 000 F de bénéfice, 58 % de rachat) comme levier #1",
          "J'ai rédigé 3 décisions chiffrées visant au moins +380 000 FCFA (+25 %) de bénéfice supplémentaire",
        ],
        correctionSummary:
          "Maison Kora génère 5 350 000 F de CA et 1 516 000 F de bénéfice net trimestriel, mais perd 56 000 F sur sa Gamme Accessoires alors que ses Coffrets Pro affichent 45,7 % de marge nette et 58 % de rachat !",
        correctionKeyFindings: [
          "Accessoires : CA 1 260 000 F | Marge avant pub 324 000 F | Pub 380 000 F → PERTE NETTE de -56 000 F (-4,4 %).",
          "Maroquinerie : CA 2 090 000 F | Marge avant pub 950 000 F | Pub 290 000 F → +660 000 F (31,6 %).",
          "Coffrets Pro : CA 1 440 000 F | Marge avant pub 768 000 F | Pub 110 000 F → +658 000 F (45,7 % · 58 % rachat).",
          "Entretien : CA 560 000 F | Marge avant pub 336 000 F | Pub 45 000 F → +291 000 F (52,0 % · 46 % rachat).",
          "Plan +25 % (+379 000 F visés) : (1) Couper 200 000 F de pub déficitaire sur Accessoires & supprimer livraison offerte (+256 000 F), (2) Réallouer 100 000 F vers Coffrets Pro pour +12 coffrets (+288 000 F), (3) Proposer la Gamme Entretien en vente additionnelle à chaque acheteur Maroquinerie (+76 000 F) → gain potentiel > +500 000 F (+33 %).",
        ],
        businessRecommendation:
          "Félicitations ! Vous disposez désormais d'une méthode complète et réplicable — applicable à votre propre activité ou vendable comme prestation d'audit IA & Rentabilité à des PME locales.",
      },
    ],
  },
];

export const UPCOMING_CHALLENGES = [
  {
    slug: "productivite-ia-7-jours",
    editionBadge: "Édition Janvier 2027 • Bientôt",
    title: "Challenge Productivité & Automatisation IA",
    durationLabel: "7 jours · 7 livrables",
    priceLabel: "5 000 FCFA",
    description:
      "Automatiser vos recherches, vos propositions commerciales, vos synthèses de réunions et vos contenus professionnels avec les meilleurs workflows IA.",
  },
  {
    slug: "python-pratique-14-jours",
    editionBadge: "Édition Février 2027 • Bientôt",
    title: "Challenge Python & Data par la Pratique",
    durationLabel: "14 jours · 14 scripts utiles",
    priceLabel: "10 000 FCFA",
    description:
      "Partir de zéro et livrer chaque jour un petit programme Python utile directement dans le navigateur, guidé par l'IA.",
  },
];

export function getChallengeBySlug(slug: string): ChallengeEdition | undefined {
  return CHALLENGES_CATALOG.find((item) => item.slug === slug);
}
