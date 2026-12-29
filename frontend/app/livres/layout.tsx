import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Librairie KORYXA — Livres Data, Statistiques & IA",
  description:
    "Découvrez les livres numériques KORYXA : ouvrages pratiques en statistiques, data analyse et IA livrés immédiatement en PDF et édition interactive.",
  openGraph: {
    title: "Librairie KORYXA — Livres Data, Statistiques & IA",
    description:
      "Ouvrages pratiques KORYXA livrés immédiatement en PDF téléchargeable et édition interactive.",
    url: "/livres",
    type: "website",
    locale: "fr_FR",
    images: [
      {
        url: "/assets/books/statistique-entreprise-cover.png",
        width: 1200,
        height: 630,
        alt: "Librairie KORYXA",
      },
    ],
  },
};

export default function BooksIndexLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
