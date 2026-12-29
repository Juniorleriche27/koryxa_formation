import type { BookCatalogItem, BookPreviewData } from "@/lib/api";

export const BOOKS_FALLBACK_CATALOG: BookCatalogItem[] = [
  {
    slug: "nextstep-business-pack-4-livres",
    title: "4 livres pour passer de l’idée à l’entreprise — NextStep Business",
    author: "Adjo Sylvie AWASSIMI & Yayra LAMADOKOU",
    short_description:
      "Le pack complet NextStep Business (4 livres pratiques + guide de démarrage, 179 pages A4) : trouver une idée rentable avec peu, valider parmi 30 business accessibles, décrocher ses premiers clients et structurer son entreprise.",
    cover_url: "/assets/books/nextstep-business-pack-4-livres-cover.jpg",
    category: "Entrepreneuriat & Business",
    badge: "Pack 4 Livres PDF + ZIP",
    has_interactive: false,
    pages_count: 179,
    chapters_count: 4,
    parts_count: 4,
    downloads: [
      {
        id: "pack",
        label: "Tout le Pack complet (.ZIP · 5 PDF)",
        filename: "NextStep-Business-Pack-4-Livres.zip",
        media_type: "application/zip",
        pages: 179,
        is_bundle: true,
      },
      {
        id: "guide",
        label: "Guide : Commencez ici (1 page)",
        filename: "COMMENCEZ-ICI.pdf",
        media_type: "application/pdf",
        pages: 1,
      },
      {
        id: "livre-1",
        label: "Livre 1 — Trouver une idée rentable et démarrer avec peu (40 p.)",
        filename: "01-Trouver-une-idee-rentable.pdf",
        media_type: "application/pdf",
        pages: 40,
      },
      {
        id: "livre-2",
        label: "Livre 2 — 30 idées de business accessibles et validation (48 p.)",
        filename: "02-30-idees-de-business-et-validation.pdf",
        media_type: "application/pdf",
        pages: 48,
      },
      {
        id: "livre-3",
        label: "Livre 3 — Trouver ses premiers clients et premières ventes (42 p.)",
        filename: "03-Trouver-ses-premiers-clients.pdf",
        media_type: "application/pdf",
        pages: 42,
      },
      {
        id: "livre-4",
        label: "Livre 4 — Gérer son argent et transformer son activité (48 p.)",
        filename: "04-Gerer-son-argent-et-son-entreprise.pdf",
        media_type: "application/pdf",
        pages: 48,
      },
    ],
    formats: [
      {
        id: "pdf",
        label: "5 fichiers PDF en téléchargement direct (1 clic)",
        description:
          "Téléchargez librement le guide « Commencez ici » et chacun des 4 livres séparément sur téléphone ou ordinateur, sans besoin de dézipper.",
      },
      {
        id: "zip",
        label: "Archive complète .ZIP incluse (179 pages A4)",
        description:
          "Les 4 volumes complets, 30 fiches business, 13 scripts de vente, 19 outils financiers et plans d’action en un seul clic.",
      },
    ],
    pricing: {
      current_price: 5000,
      launch_price: 5000,
      regular_price: 8000,
      currency: "XOF",
      is_launch_active: true,
      pricing_tier: "launch",
      launch_starts_at: "2026-12-29T00:00:00+00:00",
      launch_ends_at: "2027-01-31T23:59:59+00:00",
      announcement:
        "Prix de lancement : 5 000 FCFA le pack complet de 4 livres (au lieu de 8 000 FCFA).",
    },
  },
  {
    slug: "statistique-appliquee-entreprise",
    title: "La statistique appliquée à l’entreprise",
    author: "KORYXA",
    short_description:
      "20 chapitres expliqués simplement, des applications concrètes et des exercices corrigés pour comprendre et utiliser la statistique dans l’entreprise.",
    cover_url: "/assets/books/statistique-entreprise-cover.png",
    category: "Statistiques & Data",
    badge: "PDF + Édition interactive",
    has_interactive: true,
    pages_count: 80,
    chapters_count: 20,
    parts_count: 5,
    downloads: [
      {
        id: "pdf",
        label: "Livre complet (PDF · 80 pages)",
        filename: "La_statistique_appliquee_a_l_entreprise_KORYXA.pdf",
        media_type: "application/pdf",
        pages: 80,
      },
    ],
    formats: [
      {
        id: "pdf",
        label: "PDF téléchargeable",
        description:
          "80 pages mises en page, 20 chapitres, graphiques vectoriels, exercices et corrigés.",
      },
      {
        id: "interactive",
        label: "Édition interactive dans la plateforme",
        description:
          "Lecture web confortable, 4 simulateurs interactifs, étapes progressives et corrigés masquables.",
      },
    ],
    pricing: {
      current_price: 2000,
      launch_price: 2000,
      regular_price: 7500,
      currency: "XOF",
      is_launch_active: true,
      pricing_tier: "launch",
      launch_starts_at: "2026-12-24T00:00:00+00:00",
      launch_ends_at: "2027-01-07T23:59:59+00:00",
      announcement:
        "Prix de lancement : 2 000 FCFA pendant deux semaines. Ensuite : 7 500 FCFA.",
    },
  },
];

export const BOOK_PREVIEW_FALLBACKS: Record<string, BookPreviewData> = {
  "nextstep-business-pack-4-livres": {
    slug: "nextstep-business-pack-4-livres",
    title: "4 livres pour passer de l’idée à l’entreprise — NextStep Business",
    author: "Adjo Sylvie AWASSIMI & Yayra LAMADOKOU",
    cover_url: "/assets/books/nextstep-business-pack-4-livres-cover.jpg",
    toc_parts: [
      {
        part: "LIVRE 1 · TROUVER UNE IDÉE RENTABLE ET DÉMARRER AVEC PEU (40 PAGES)",
        chapters: [
          "Introduction — Le vrai point de départ",
          "Chapitre 1 — Le capital ne remplace pas la stratégie",
          "Chapitre 2 — Les huit critères d’une idée solide",
          "Chapitre 3 — Trouver l’idée adaptée à ta situation",
          "Ton choix final et ton plan d’action de 14 jours",
        ],
      },
      {
        part: "LIVRE 2 · 30 IDÉES DE BUSINESS ACCESSIBLES ET COMMENT LES VALIDER (48 PAGES)",
        chapters: [
          "Carte des 30 idées & familles d’activités accessibles",
          "Partie 1 — Les 30 fiches business complètes (client, offre, budget de test, risque)",
          "2 tableaux comparatifs pour sélectionner tes 3 meilleures pistes",
          "Partie 2 — Valider sur le terrain sans se raconter d’histoire (11 outils)",
          "Dossier final de validation avant d’investir",
        ],
      },
      {
        part: "LIVRE 3 · TROUVER SES PREMIERS CLIENTS ET RÉALISER SES PREMIÈRES VENTES (42 PAGES)",
        chapters: [
          "Le système commercial minimum",
          "Partie 1 — Construire une offre facile à comprendre",
          "Partie 2 — Prospecter, écouter et conduire la vente (13 modèles de messages)",
          "Transformer la première vente en confiance & tableau de bord commercial",
          "Partie 3 — Programme commercial concret de 14 jours",
        ],
      },
      {
        part: "LIVRE 4 · GÉRER SON ARGENT ET TRANSFORMER SON ACTIVITÉ EN ENTREPRISE (48 PAGES)",
        chapters: [
          "Partie 1 — Coûts, marge, seuil de rentabilité, trésorerie et réinvestissement",
          "Partie 2 — Organiser stock, fournisseurs, clients, qualité et délégation",
          "Choisir les bons outils numériques selon un besoin réel",
          "Partie 3 — Grandir sans fragiliser l’entreprise (19 outils et tableaux)",
          "Plan de consolidation 30 à 90 jours",
        ],
      },
    ],
    excerpt: {
      heading: "Extrait — Mot des auteurs (Collection NextStep Business)",
      paragraphs: [
        "Beaucoup de personnes veulent entreprendre, mais restent bloquées entre deux idées : « il me faut beaucoup d’argent » et « il suffit de se lancer ». Un projet sérieux commence par une question plus utile : quel problème puis-je résoudre, pour qui, avec les ressources que je peux réellement mobiliser ?",
        "Une bonne idée n’est pas celle qui impressionne le plus. C’est celle qu’un client comprend, désire et peut acheter — et que tu peux exécuter correctement. Avec des exemples concrets en FCFA, 30 fiches business, 13 modèles de messages commerciaux et 19 outils de gestion financière.",
        "Vendre crée du mouvement. Gérer transforme ce mouvement en entreprise. Ce pack de 4 volumes te guide étape par étape : choisir ton idée, la valider sur le terrain, décrocher tes premières ventes puis piloter ta marge et ta trésorerie.",
      ],
      notice:
        "Aperçu avant achat. L’achat débloque immédiatement les 5 fichiers PDF en téléchargement individuel (1 clic sur téléphone) + l’archive complète .ZIP (179 pages A4).",
    },
  },
};

export function getFallbackBookBySlug(slug: string): BookCatalogItem | undefined {
  return BOOKS_FALLBACK_CATALOG.find((book) => book.slug === slug);
}

export function getFallbackBookPreview(slug: string): BookPreviewData | null {
  return BOOK_PREVIEW_FALLBACKS[slug] || null;
}

export function formatBookStatsLabel(book: Pick<BookCatalogItem, "chapters_count" | "parts_count" | "pages_count" | "downloads">): string {
  const isMultiBookPack = Boolean(book.downloads && book.downloads.length > 1);
  if (isMultiBookPack) {
    return `${book.parts_count} livres + guide · ${book.pages_count} pages`;
  }
  return `${book.chapters_count} chapitres · ${book.pages_count} pages`;
}

export function getBookRelatedCourse(slug: string): {
  title: string;
  href: string;
  price: string;
} | null {
  if (slug === "statistique-appliquee-entreprise") {
    return {
      title: "Statistiques & Data Science avec Python",
      href: "/formations/statistics-data-science-python",
      price: "8 000 FCFA",
    };
  }
  if (slug === "nextstep-business-pack-4-livres") {
    return {
      title: "Challenge IA, Données & Rentabilité (7 projets business)",
      href: "/challenges",
      price: "5 000 FCFA",
    };
  }
  return null;
}
