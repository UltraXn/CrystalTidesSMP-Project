-- Test fixture: verbatim copy of 20261220_roadmap_streak_tables.sql from PR #37 (3db988f).
-- Never apply it to a real database. The suite uses the real migration once it is merged.
-- Migration: tables behind the daily rewards roadmap (/api/roadmap)
-- Date: 2026-12-20
--
-- roadmapController reads and writes four tables that were never created in
-- production. PostgREST answers 404 (PGRST205) for each of them, so:
--   * GET  /api/roadmap/config  silently falls back to DEFAULT_ROADMAP,
--   * PUT  /api/roadmap/admin/config  fails with UPDATE_FAILED,
--   * POST /api/roadmap/claim  fails with CLAIM_FAILED (no streak row can be read).
--
-- Columns mirror the controller and @crystaltides/shared roadmapDayConfigSchema.
-- All four tables are server-only: RLS enabled and zero policies, so only the
-- web-server (service_role) can touch them, same as public.news_likes.

-- 1. Per-day reward config, edited from the admin panel.
--    Keyed by day so the admin upsert updates rows in place.
CREATE TABLE IF NOT EXISTS public.monthly_roadmap_config (
    day SMALLINT PRIMARY KEY CHECK (day BETWEEN 1 AND 30),
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
    reward_type TEXT NOT NULL CHECK (reward_type IN ('killucoins', 'gacha_spin', 'achievement')),
    reward_value INT NOT NULL CHECK (reward_value BETWEEN 0 AND 10000),
    multiplier NUMERIC DEFAULT 1 CHECK (multiplier > 0 AND multiplier <= 100),
    is_jackpot BOOLEAN DEFAULT FALSE
);

-- 2. One streak row per user. user_id is the primary key, so the first claim
--    relies on a unique violation (23505) to reject a concurrent duplicate.
CREATE TABLE IF NOT EXISTS public.user_daily_streaks (
    user_id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    current_streak INT NOT NULL DEFAULT 0 CHECK (current_streak BETWEEN 0 AND 30),
    streak_shields INT NOT NULL DEFAULT 3 CHECK (streak_shields >= 0),
    prestige_level INT NOT NULL DEFAULT 0 CHECK (prestige_level BETWEEN 0 AND 6),
    last_claim_at TIMESTAMPTZ,
    total_claims INT NOT NULL DEFAULT 0 CHECK (total_claims >= 0)
);

-- 3. Achievements unlocked by streak milestones (upserted on user_id + achievement_id).
CREATE TABLE IF NOT EXISTS public.user_achievements (
    user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    achievement_id TEXT NOT NULL,
    title TEXT NOT NULL,
    unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, achievement_id)
);

-- 4. Titles granted alongside those achievements (upserted on user_id + title_id).
CREATE TABLE IF NOT EXISTS public.user_titles (
    user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    title_id TEXT NOT NULL,
    title_name TEXT NOT NULL,
    unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, title_id)
);

ALTER TABLE public.monthly_roadmap_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_daily_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_titles ENABLE ROW LEVEL SECURITY;

-- Belt and braces on top of RLS: no direct access for client roles.
REVOKE ALL ON public.monthly_roadmap_config, public.user_daily_streaks,
    public.user_achievements, public.user_titles FROM anon, authenticated;

-- Make the new tables visible to PostgREST right away.
NOTIFY pgrst, 'reload schema';
