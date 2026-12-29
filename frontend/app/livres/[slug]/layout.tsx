import type { Metadata } from "next";
import { getFallbackBookBySlug } from "@/lib/booksCatalog";

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const slug = decodeURIComponent(params.slug || "");
  const book = getFallbackBookBySlug(slug);

  const title = book
    ? `${book.title} — Livre KORYXA`
    : "Ouvrage numérique — Librairie KORYXA";
  const description =
    book?.short_description ||
    "Découvrez les livres numériques KORYXA : ouvrages pratiques Data, Statistiques et IA en PDF téléchargeable et édition interactive.";
  const coverUrl = book?.cover_url || "/assets/brand/koryxa-og-card.png";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `/livres/${encodeURIComponent(slug)}`,
      type: "website",
      locale: "fr_FR",
      images: [
        {
          url: coverUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [coverUrl],
    },
  };
}

export default function BookSlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
