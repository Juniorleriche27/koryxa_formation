import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KORYXA Formation — Data, IA & Automatisation",
    short_name: "KORYXA",
    description:
      "Formations pratiques en Data Analyse, Python, SQL, Power BI, Machine Learning, Data Engineering et IA directement dans votre application.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#faf9f5",
    theme_color: "#00a86b",
    lang: "fr",
    dir: "ltr",
    categories: ["education", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Mon Espace Apprenant",
        short_name: "Mon Espace",
        description: "Accéder à mes formations actives",
        url: "/dashboard",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Essai Gratuit Python",
        short_name: "Gratuit",
        description: "10 modules interactifs gratuits",
        url: "/formation-gratuite",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Catalogue & Packs",
        short_name: "Catalogue",
        description: "Explorer les 8 formations et 3 packs carrière",
        url: "/",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
