-- KORYXA FORMATION — COACH WEB PUSH NOTIFICATIONS
-- Table d'abonnements Web Push (Mobile Android/iOS PWA + PC Desktop)

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    user_email TEXT,
    clerk_user_id TEXT,
    mode TEXT NOT NULL DEFAULT 'duolingo' CHECK (mode IN ('duolingo', 'balanced', 'off')),
    timezone_offset_minutes INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_notified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE TRIGGER push_subscriptions_updated_at
    BEFORE UPDATE ON public.push_subscriptions
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_active_mode
    ON public.push_subscriptions(is_active, mode);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_email
    ON public.push_subscriptions(user_email)
    WHERE user_email IS NOT NULL;

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Service role manages push subscriptions"
    ON public.push_subscriptions FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

COMMENT ON TABLE public.push_subscriptions IS 'Abonnements Web Push (VAPID) du Coach KORYXA (Mobile & PC).';
