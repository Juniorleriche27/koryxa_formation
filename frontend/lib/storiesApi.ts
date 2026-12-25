import { API_BASE_URL } from "./api";

export interface StoryCharacter {
  id: string;
  name: string;
  role: string;
  traits: string[];
}

export interface StoryBlock {
  order_index: number;
  type: "narration" | "dialogue" | "message";
  speaker_id: string | null;
  text: string;
}

export interface StoryCard {
  id: string;
  version: number;
  language: string;
  title: string;
  hook: string;
  story_type: "standalone" | "series_episode";
  narrative_format: "narrative_dialogue" | "dialogue" | "chat";
  primary_theme: string;
  secondary_themes: string[];
  primary_tone: string;
  setting: string;
  series_id: string | null;
  episode_number: number | null;
  ending_type: string;
  keywords: string[];
  content_warnings: string[];
  is_featured: boolean;
  word_count: number;
  reading_time_minutes: number;
  published_at: string | null;
  is_demo: boolean;
  recommendation_reason?: string;
}

export interface StoryDetail extends StoryCard {
  characters: StoryCharacter[];
  content_blocks: StoryBlock[];
  series: { id: string; title: string; premise: string } | null;
  previous_episode: { id: string; title: string; episode_number: number } | null;
  next_episode: { id: string; title: string; episode_number: number } | null;
}

export interface SeriesSummary {
  id: string;
  title: string;
  premise: string;
  setting: string;
  published_episodes_count: number;
  first_episode_id: string;
  is_demo: boolean;
}

export interface SeriesDetail {
  id: string;
  title: string;
  premise: string;
  setting: string;
  characters: StoryCharacter[];
  is_demo: boolean;
  resume_story_id: string;
  episodes: (StoryCard & {
    reader_progress_pct: number;
    reader_completed: boolean;
  })[];
}

export const THEME_LABELS: Record<string, string> = {
  couple: "Couple",
  family: "Famille",
  friendship: "Amitié",
  neighborhood: "Voisinage",
  work: "Travail",
  commerce: "Commerce",
  studies: "Études",
  money: "Argent",
  social_appearances: "Apparences",
  digital_life: "Vie numérique",
  transport: "Transport",
  collective_life: "Vie collective",
};

export const TONE_LABELS: Record<string, string> = {
  humor: "Humour",
  tenderness: "Tendresse",
  light_suspense: "Suspense léger",
  social_irony: "Ironie sociale",
};

export const FORMAT_LABELS: Record<string, string> = {
  narrative_dialogue: "Récit & Dialogues",
  dialogue: "Dialogue vif",
  chat: "Conversation Chat",
};

export const LENGTH_LABELS: Record<string, string> = {
  short: "Express (1–2 min)",
  medium: "Moyen (3–5 min)",
  long: "Long (6+ min)",
};

const SESSION_KEY = "koryxa_stories_session_id_v1";

export function getOrCreateStorySessionId(): string {
  if (typeof window === "undefined") return "ssr-session";
  try {
    let existing = window.localStorage.getItem(SESSION_KEY);
    if (!existing) {
      existing = `sess_${crypto.randomUUID()}`;
      window.localStorage.setItem(SESSION_KEY, existing);
    }
    return existing;
  } catch {
    return `sess_ephemeral_${Date.now()}`;
  }
}

export interface TrackEventInput {
  event_name:
    | "selection_displayed"
    | "card_impression"
    | "story_clicked"
    | "reading_started"
    | "reading_progress"
    | "reading_completed"
    | "active_reading_heartbeat"
    | "share_initiated"
    | "link_copied"
    | "suggestion_opened"
    | "next_episode_clicked"
    | "free_course_clicked"
    | "free_course_started"
    | "story_liked"
    | "story_disliked"
    | "next_episode_requested";
  story_id?: string | null;
  series_id?: string | null;
  navigation_source?: string;
  suggestion_slot?: string | null;
  recommendation_version?: string | null;
  progress_milestone?: number | null;
  active_reading_seconds?: number | null;
  last_block_index?: number | null;
  metadata?: Record<string, unknown>;
}

export function trackStoryEvent(input: TrackEventInput): void {
  if (typeof window === "undefined") return;
  const payload = {
    event_id: `evt_${crypto.randomUUID()}`,
    event_name: input.event_name,
    timestamp: new Date().toISOString(),
    session_id: getOrCreateStorySessionId(),
    story_id: input.story_id ?? null,
    series_id: input.series_id ?? null,
    navigation_source: input.navigation_source ?? "direct",
    suggestion_slot: input.suggestion_slot ?? null,
    recommendation_version: input.recommendation_version ?? null,
    progress_milestone: input.progress_milestone ?? null,
    active_reading_seconds: input.active_reading_seconds ?? null,
    last_block_index: input.last_block_index ?? null,
    is_admin_traffic: false,
    metadata: input.metadata ?? {},
  };

  fetch(`${API_BASE_URL}/stories/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => undefined);
}

export async function fetchPublishedStories(params: {
  theme?: string;
  tone?: string;
  length?: string;
  narrative_format?: string;
  q?: string;
  featured?: boolean;
  page?: number;
  page_size?: number;
}) {
  const sp = new URLSearchParams();
  if (params.theme) sp.set("theme", params.theme);
  if (params.tone) sp.set("tone", params.tone);
  if (params.length) sp.set("length", params.length);
  if (params.narrative_format) sp.set("narrative_format", params.narrative_format);
  if (params.q) sp.set("q", params.q);
  if (params.featured) sp.set("featured", "true");
  if (params.page) sp.set("page", String(params.page));
  if (params.page_size) sp.set("page_size", String(params.page_size));

  const res = await fetch(`${API_BASE_URL}/stories?${sp.toString()}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Impossible de charger les histoires");
  return res.json() as Promise<{
    items: StoryCard[];
    total: number;
    page: number;
    page_size: number;
    has_more: boolean;
  }>;
}

export async function fetchStoryRecommendations(sessionId?: string, currentStoryId?: string, limit = 4) {
  const sp = new URLSearchParams({ limit: String(limit) });
  if (sessionId) sp.set("session_id", sessionId);
  if (currentStoryId) sp.set("current_story_id", currentStoryId);
  const res = await fetch(`${API_BASE_URL}/stories/recommendations?${sp.toString()}`, { cache: "no-store" });
  if (!res.ok) return { recommendation_version: "rules-v1.0", visitor_profile: "new", items: [] as StoryCard[] };
  return res.json() as Promise<{
    recommendation_version: string;
    visitor_profile: string;
    items: StoryCard[];
  }>;
}

export async function fetchPublishedSeries() {
  const res = await fetch(`${API_BASE_URL}/stories/series`, { cache: "no-store" });
  if (!res.ok) return { items: [] as SeriesSummary[] };
  return res.json() as Promise<{ items: SeriesSummary[] }>;
}

export async function fetchDiscoverStory(sessionId?: string): Promise<StoryCard | null> {
  const sp = new URLSearchParams();
  if (sessionId) sp.set("session_id", sessionId);
  const res = await fetch(`${API_BASE_URL}/stories/discover?${sp.toString()}`, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}
