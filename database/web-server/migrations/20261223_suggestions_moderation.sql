-- Migration: suggestions can be stored, and only through the API
-- Date: 2026-12-23
--
-- * The web-server writes auto_validated and kc_awarded, which the table never had, so every
--   suggestion that passed the moderation failed when it was stored.
-- * With the default grants of Supabase, a signed-in player could write or edit rows straight
--   from the browser: that skips the language filter and lets them approve their own ideas.
--
-- Only the web-server (service_role) writes this table; everybody can still read it.
-- Order: any time, before or after deploying the website. Safe to run twice.

BEGIN;

ALTER TABLE public.suggestions
    ADD COLUMN IF NOT EXISTS auto_validated BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS kc_awarded INTEGER NOT NULL DEFAULT 0;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.suggestions
    FROM public, anon, authenticated;

COMMIT;

-- Undo (reopens the way in from the browser; dropping the columns breaks sending again):
--   GRANT INSERT, UPDATE, DELETE ON public.suggestions TO anon, authenticated;
--   ALTER TABLE public.suggestions DROP COLUMN auto_validated, DROP COLUMN kc_awarded;
