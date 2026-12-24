import type { Metadata } from "next";
import { notFound } from "next/navigation";
import StoriesShell from "@/components/stories/StoriesShell";
import StoryReader from "@/components/stories/StoryReader";
import type { StoryDetail } from "@/lib/storiesApi";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

async function loadPublishedStory(id: string): Promise<StoryDetail | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/stories/${encodeURIComponent(id)}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as StoryDetail;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const story = await loadPublishedStory(params.id);
  if (!story) {
    return {
      title: "Histoire introuvable — KORYXA",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: `${story.title} — Histoires KORYXA`,
    description: story.hook,
    alternates: { canonical: `/histoires/${encodeURIComponent(story.id)}` },
    openGraph: {
      title: story.title,
      description: story.hook,
      type: "article",
      locale: "fr_FR",
      images: [
        {
          url: `/histoires/${encodeURIComponent(story.id)}/opengraph-image`,
          width: 1200,
          height: 630,
          alt: story.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: story.title,
      description: story.hook,
      images: [`/histoires/${encodeURIComponent(story.id)}/opengraph-image`],
    },
  };
}

export default async function StoryDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams?: { source?: string };
}) {
  const story = await loadPublishedStory(params.id);
  if (!story) {
    notFound();
  }

  return (
    <StoriesShell activeTheme={story.primary_theme}>
      <StoryReader story={story} navigationSource={searchParams?.source || "direct"} />
    </StoriesShell>
  );
}
