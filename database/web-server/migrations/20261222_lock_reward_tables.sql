-- Migration: players cannot grant themselves gacha rolls or prestige
-- Date: 2026-12-22
--
-- * gacha_history and gacha_free_roll_claims were created from the dashboard and no
--   migration restricts them. With the default grants of Supabase, a signed-in player could
--   delete the record of their free roll from the browser and roll again.
-- * ascend_player_prestige trusts profiles.username, which its owner can edit: calling
--   themselves like the best player was enough to receive that prestige.
--
-- Only the web-server (service_role) uses the tables, and no application calls the function
-- as a player. Order: any time; the web-server works with or without it. Objects that do not
-- exist are skipped.
--
-- Check first who can reach them today:
--   SELECT table_name, grantee, privilege_type FROM information_schema.role_table_grants
--   WHERE table_name IN ('gacha_history', 'gacha_free_roll_claims')
--     AND grantee IN ('anon', 'authenticated');

BEGIN;

DO $$
DECLARE
    reward_table text;
BEGIN
    FOREACH reward_table IN ARRAY ARRAY['gacha_history', 'gacha_free_roll_claims'] LOOP
        IF to_regclass('public.' || reward_table) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', reward_table);
            EXECUTE format(
                'REVOKE ALL ON TABLE public.%I FROM public, anon, authenticated', reward_table
            );
        END IF;
    END LOOP;

    IF to_regprocedure('public.ascend_player_prestige(text, text)') IS NOT NULL THEN
        REVOKE EXECUTE ON FUNCTION public.ascend_player_prestige(text, text)
            FROM public, anon, authenticated;
    END IF;
END $$;

COMMIT;

-- Undo (reopens both ways in):
--   GRANT ALL ON public.gacha_history, public.gacha_free_roll_claims TO anon, authenticated;
--   GRANT EXECUTE ON FUNCTION public.ascend_player_prestige(text, text) TO authenticated;
--   ALTER TABLE public.gacha_history DISABLE ROW LEVEL SECURITY;
--   ALTER TABLE public.gacha_free_roll_claims DISABLE ROW LEVEL SECURITY;
