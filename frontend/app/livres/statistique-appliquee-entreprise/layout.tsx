import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "La statistique appliquée à l’entreprise — Livre KORYXA",
  description:
    "20 chapitres expliqués simplement, des applications concrètes et des exercices corrigés pour comprendre et utiliser la statistique dans l’entreprise. PDF téléchargeable + édition interactive.",
  openGraph: {
    title: "La statistique appliquée à l’entreprise — KORYXA",
    description:
      "20 chapitres expliqués simplement, applications concrètes et exercices corrigés. PDF téléchargeable + édition interactive. Prix de lancement : 2 000 FCFA.",
    url: "/livres/statistique-appliquee-entreprise",
    type: "website",
    locale: "fr_FR",
    images: [
      {
        url: "/assets/books/statistique-entreprise-cover.png",
        width: 2000,
        height: 1500,
        alt: "La statistique appliquée à l’entreprise — KORYXA",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "La statistique appliquée à l’entreprise — KORYXA",
    description:
      "20 chapitres expliqués simplement, applications concrètes et exercices corrigés. PDF + édition interactive.",
    images: ["/assets/books/statistique-entreprise-cover.png"],
  },
};

export default function BookLayout({ children }: { children: React.ReactNode }) {
  return children;
}
