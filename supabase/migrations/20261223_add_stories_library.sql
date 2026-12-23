-- ============================================================
-- KORYXA FORMATION — BIBLIOTHÈQUE D'HISTOIRES (v1)
-- Séparation stricte : contenu éditorial / métadonnées internes
-- / lots d'import / télémétrie & historique / génération future
-- ============================================================

-- 1. Séries
CREATE TABLE IF NOT EXISTS public.story_series (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    premise TEXT NOT NULL DEFAULT '',
    setting TEXT NOT NULL DEFAULT '',
    characters JSONB NOT NULL DEFAULT '[]'::jsonb,
    relationship_notes_internal JSONB NOT NULL DEFAULT '[]'::jsonb,
    continuity_facts_internal JSONB NOT NULL DEFAULT '[]'::jsonb,
    episode_outline JSONB NOT NULL DEFAULT '[]'::jsonb,
    editorial_status TEXT NOT NULL DEFAULT 'draft' CHECK (editorial_status IN ('draft', 'published', 'archived')),
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Histoires (contenu éditorial public + statut)
CREATE TABLE IF NOT EXISTS public.stories (
    id TEXT PRIMARY KEY,
    version INT NOT NULL DEFAULT 1 CHECK (version >= 1),
    language TEXT NOT NULL DEFAULT 'fr',
    title TEXT NOT NULL,
    hook TEXT NOT NULL,
    story_type TEXT NOT NULL CHECK (story_type IN ('standalone', 'series_episode')),
    narrative_format TEXT NOT NULL CHECK (narrative_format IN ('narrative_dialogue', 'dialogue', 'chat')),
    primary_theme TEXT NOT NULL CHECK (primary_theme IN (
        'couple', 'family', 'friendship', 'neighborhood', 'work',
        'commerce', 'studies', 'money', 'social_appearances',
        'digital_life', 'transport', 'collective_life'
    )),
    secondary_themes JSONB NOT NULL DEFAULT '[]'::jsonb,
    primary_tone TEXT NOT NULL CHECK (primary_tone IN ('humor', 'tenderness', 'light_suspense', 'social_irony')),
    humor_devices JSONB NOT NULL DEFAULT '[]'::jsonb,
    setting TEXT NOT NULL DEFAULT '',
    series_id TEXT REFERENCES public.story_series(id) ON DELETE SET NULL,
    episode_number INT CHECK (episode_number IS NULL OR episode_number >= 1),
    previous_episode_id TEXT,
    next_episode_id TEXT,
    ending_type TEXT NOT NULL CHECK (ending_type IN (
        'comic_reversal', 'misunderstanding_resolved', 'emotional_resolution',
        'ironic_observation', 'open_resolution', 'cliffhanger'
    )),
    keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
    content_warnings JSONB NOT NULL DEFAULT '[]'::jsonb,
    editorial_status TEXT NOT NULL DEFAULT 'draft' CHECK (editorial_status IN ('draft', 'published', 'archived')),
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    featured_rank INT NOT NULL DEFAULT 0,
    word_count INT NOT NULL DEFAULT 0,
    reading_time_minutes INT NOT NULL DEFAULT 1,
    content_hash TEXT NOT NULL,
    provenance JSONB NOT NULL DEFAULT '{}'::jsonb,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    published_at TIMESTAMPTZ,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Personnages d'une histoire
CREATE TABLE IF NOT EXISTS public.story_characters (
    id TEXT NOT NULL,
    story_id TEXT NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT '',
    traits JSONB NOT NULL DEFAULT '[]'::jsonb,
    order_index INT NOT NULL DEFAULT 0,
    PRIMARY KEY (story_id, id)
);

-- 4. Blocs de contenu ordonnés
CREATE TABLE IF NOT EXISTS public.story_blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    story_id TEXT NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
    order_index INT NOT NULL,
    block_type TEXT NOT NULL CHECK (block_type IN ('narration', 'dialogue', 'message')),
    speaker_id TEXT,
    text TEXT NOT NULL,
    UNIQUE (story_id, order_index)
);

-- 5. Informations internes de production (JAMAIS exposées dans les routes publiques)
CREATE TABLE IF NOT EXISTS public.story_internal_metadata (
    story_id TEXT PRIMARY KEY REFERENCES public.stories(id) ON DELETE CASCADE,
    internal_summary TEXT NOT NULL DEFAULT '',
    plot_signature TEXT NOT NULL DEFAULT '',
    source_batch_id TEXT,
    similarity_warnings JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Lots d'import JSON
CREATE TABLE IF NOT EXISTS public.story_import_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id TEXT NOT NULL,
    schema_version TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('preview', 'imported', 'rejected', 'conflict')),
    manifest JSONB NOT NULL DEFAULT '{}'::jsonb,
    report JSONB NOT NULL DEFAULT '{}'::jsonb,
    imported_by TEXT,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Événements de lecture (contrat instrumenté & dédupliqué)
CREATE TABLE IF NOT EXISTS public.story_events (
    event_id TEXT PRIMARY KEY,
    event_name TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    session_id TEXT NOT NULL,
    user_ref TEXT,
    story_id TEXT REFERENCES public.stories(id) ON DELETE SET NULL,
    series_id TEXT REFERENCES public.story_series(id) ON DELETE SET NULL,
    navigation_source TEXT NOT NULL DEFAULT 'direct',
    suggestion_slot TEXT,
    recommendation_version TEXT,
    progress_milestone INT,
    active_reading_seconds INT,
    is_admin_traffic BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Historique de lecture (reprise de série & recommandations sans IA)
CREATE TABLE IF NOT EXISTS public.story_reading_history (
    session_id TEXT NOT NULL,
    story_id TEXT NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
    series_id TEXT REFERENCES public.story_series(id) ON DELETE SET NULL,
    episode_number INT,
    max_progress_pct INT NOT NULL DEFAULT 0,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    active_reading_seconds INT NOT NULL DEFAULT 0,
    last_block_index INT NOT NULL DEFAULT 0,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (session_id, story_id)
);

-- 9. Statistiques observées & scores calculés (séparés du contenu éditorial)
CREATE TABLE IF NOT EXISTS public.story_metrics (
    story_id TEXT PRIMARY KEY REFERENCES public.stories(id) ON DELETE CASCADE,
    opens_count INT NOT NULL DEFAULT 0,
    starts_count INT NOT NULL DEFAULT 0,
    completions_count INT NOT NULL DEFAULT 0,
    active_reading_seconds_total INT NOT NULL DEFAULT 0,
    shares_initiated_count INT NOT NULL DEFAULT 0,
    link_copies_count INT NOT NULL DEFAULT 0,
    suggestion_clicks_count INT NOT NULL DEFAULT 0,
    free_course_clicks_count INT NOT NULL DEFAULT 0,
    recommendation_score NUMERIC(6,3) NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Travaux de génération futurs & suivi budget/consommation
CREATE TABLE IF NOT EXISTS public.story_generation_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    idempotency_key TEXT NOT NULL UNIQUE,
    request_theme TEXT NOT NULL,
    request_tone TEXT NOT NULL,
    request_format TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'validated', 'draft_saved', 'rejected', 'failed', 'budget_blocked')),
    provider_name TEXT NOT NULL DEFAULT 'disabled',
    model_name TEXT,
    attempts INT NOT NULL DEFAULT 0,
    max_attempts INT NOT NULL DEFAULT 2,
    prompt_tokens INT,
    completion_tokens INT,
    estimated_cost_usd NUMERIC(12,6),
    cost_status TEXT NOT NULL DEFAULT 'unknown' CHECK (cost_status IN ('unknown', 'estimated', 'zero_simulated')),
    generated_story_id TEXT REFERENCES public.stories(id) ON DELETE SET NULL,
    error_message TEXT,
    created_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index utiles pour la découverte, la pagination, les filtres et les stats
CREATE INDEX IF NOT EXISTS idx_stories_public_feed ON public.stories(editorial_status, is_featured DESC, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_stories_theme_tone ON public.stories(editorial_status, primary_theme, primary_tone);
CREATE INDEX IF NOT EXISTS idx_stories_series_episode ON public.stories(series_id, episode_number) WHERE series_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_stories_content_hash ON public.stories(content_hash);
CREATE INDEX IF NOT EXISTS idx_story_events_story_name ON public.story_events(story_id, event_name) WHERE is_admin_traffic = FALSE;
CREATE INDEX IF NOT EXISTS idx_story_events_session ON public.story_events(session_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_story_history_session ON public.story_reading_history(session_id, last_read_at DESC);

-- RLS : lecture publique uniquement sur les contenus publiés, écriture réservée au service_role
ALTER TABLE public.story_series ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_internal_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_reading_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_generation_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads published stories" ON public.stories;
CREATE POLICY "Public reads published stories" ON public.stories FOR SELECT USING (editorial_status = 'published');

DROP POLICY IF EXISTS "Public reads published series" ON public.story_series;
CREATE POLICY "Public reads published series" ON public.story_series FOR SELECT USING (editorial_status = 'published');

DROP POLICY IF EXISTS "Service role full access stories" ON public.stories;
CREATE POLICY "Service role full access stories" ON public.stories FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role full access internal" ON public.story_internal_metadata;
CREATE POLICY "Service role full access internal" ON public.story_internal_metadata FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- 11. Liste blanche des emails autorisés à accéder à /admin/histoires
CREATE TABLE IF NOT EXISTS public.story_admin_emails (
    email TEXT PRIMARY KEY,
    role TEXT NOT NULL DEFAULT 'admin',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.story_admin_emails ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access story_admin_emails" ON public.story_admin_emails;
CREATE POLICY "Service role full access story_admin_emails" ON public.story_admin_emails
    FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');
