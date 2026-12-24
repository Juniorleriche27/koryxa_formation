import type { Metadata } from "next";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "https://koryxa-formation.onrender.com";

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const id = params.id;
  try {
    const res = await fetch(`${API_BASE_URL}/stories/series/${encodeURIComponent(id)}`, {
      next: { revalidate: 120 },
    });
    if (res.ok) {
      const ser = await res.json();
      const title = `${ser.title} — Série KORYXA`;
      const description =
        ser.premise || "Découvrez cette série originale à épisodes sur KORYXA Histoires.";
      return {
        title,
        description,
        openGraph: {
          title,
          description,
          type: "article",
          locale: "fr_FR",
          url: `/histoires/series/${encodeURIComponent(id)}`,
          images: [
            {
              url: `/histoires/series/${encodeURIComponent(id)}/opengraph-image`,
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
          images: [`/histoires/series/${encodeURIComponent(id)}/opengraph-image`],
        },
      };
    }
  } catch {
    // fallback below
  }

  return {
    title: "Série originale — KORYXA Histoires",
    description: "Découvrez les séries à épisodes originales sur KORYXA Histoires.",
  };
}

export default function SeriesDetailLayout({ children }: { children: React.ReactNode }) {
  return children;
}
