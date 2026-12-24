-- Migration: the browser key only reaches what the site and the launchers use
-- Date: 2026-12-24
--
-- The anon key of Supabase travels in the public website, so anybody can query the tables
-- without going through the API. With the default grants that allowed:
--
-- * Reading the codes that link accounts (universal_links): with a pending code, a stranger
--   links somebody else's Discord to their own account.
-- * Reading every site setting, the internal docs of the staff included (admin_docs), which
--   the API only gives to the staff.
-- * Signed-in players writing in the forum, the news comments and the poll votes with any
--   author name and role, skipping the filters and limits of the API.
-- * Players marking their own ticket messages as written by the staff.
-- * Staff accounts writing news, mods, rules or settings without the second factor and
--   without leaving a trace in the audit log.
--
-- The web-server and the Discord bot use service_role, which this does not touch.
-- Order: any time, before or after deploying the website. Safe to run twice.

BEGIN;

-- 1. Nobody reaches these from the browser.
DO $$
DECLARE
    closed_table text;
BEGIN
    FOREACH closed_table IN ARRAY ARRAY[
        'universal_links', 'site_settings', 'mod_knowledge_base', 'processed_mods_manifest'
    ] LOOP
        IF to_regclass('public.' || closed_table) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', closed_table);
            EXECUTE format(
                'REVOKE ALL ON TABLE public.%I FROM public, anon, authenticated', closed_table
            );
        END IF;
    END LOOP;
END $$;

-- 2. These stay readable (as their policies say), but only the API writes them.
DO $$
DECLARE
    read_only_table text;
BEGIN
    FOREACH read_only_table IN ARRAY ARRAY[
        'app_permissions', 'app_roles', 'comments', 'events', 'forum_posts', 'forum_threads',
        'launcher_settings', 'minecraft_players', 'news', 'news_feed_items', 'official_mods',
        'poll_options', 'poll_votes', 'polls', 'server_rules', 'site_policies', 'staff_notes',
        'staff_tasks', 'wiki_articles', 'world_locations'
    ] LOOP
        IF to_regclass('public.' || read_only_table) IS NOT NULL THEN
            EXECUTE format(
                'REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.%I '
                'FROM public, anon, authenticated', read_only_table
            );
        END IF;
    END LOOP;
END $$;

-- 3. Tickets: players open them and write in their own; only the API changes or deletes them.
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.tickets, public.ticket_messages
    FROM public, anon, authenticated;

DROP POLICY IF EXISTS "Insert messages" ON public.ticket_messages;
CREATE POLICY "Insert messages" ON public.ticket_messages
    FOR INSERT TO authenticated
    WITH CHECK (
        user_id = (SELECT auth.uid())
        AND is_staff IS NOT TRUE
        AND EXISTS (
            SELECT 1 FROM public.tickets
            WHERE tickets.id = ticket_messages.ticket_id
              AND tickets.user_id = (SELECT auth.uid())
        )
    );

-- 4. Without a session, the coins of a player and their gacha tiers are not visible.
--    Columns added later stay hidden until they are granted here.
REVOKE SELECT ON TABLE public.profiles FROM public, anon;
GRANT SELECT (
    id, username, avatar_url, role, created_at, full_name, status_message, avatar_preference,
    community_pref, minecraft_uuid, minecraft_nick, minecraft_name, social_discord, discord_tag,
    social_avatar_url, prestige_constructor, prestige_luchador, prestige_mercader,
    prestige_constancia, prestige_explorador, medals, reputation
) ON TABLE public.profiles TO anon;

COMMIT;

-- Undo (reopens the holes above): grant back what each block revokes, for example
--   GRANT SELECT ON public.profiles, public.site_settings, public.universal_links
--     TO anon, authenticated;
--   GRANT INSERT, UPDATE, DELETE ON public.forum_threads TO authenticated;
