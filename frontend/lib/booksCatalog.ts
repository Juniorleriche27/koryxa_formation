import type { BookCatalogItem } from "@/lib/api";

export const BOOKS_FALLBACK_CATALOG: BookCatalogItem[] = [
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

export function getFallbackBookBySlug(slug: string): BookCatalogItem | undefined {
  return BOOKS_FALLBACK_CATALOG.find((book) => book.slug === slug);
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
  return null;
}
