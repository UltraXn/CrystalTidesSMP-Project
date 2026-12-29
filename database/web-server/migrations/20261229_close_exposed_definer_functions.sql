-- Migration: no SECURITY DEFINER function of the database is callable from the browser
-- Date: 2026-12-29
--
-- The security advisor of Supabase flags four SECURITY DEFINER functions that anybody can call
-- through /rest/v1/rpc with the public key:
--
-- * handle_poll_vote(): the trigger that counts poll votes. Anon and signed-in users had
--   EXECUTE on it, the only one of the four open without a session.
-- * get_user_role_level(uuid), has_min_role(uuid, int), is_staff(uuid): the role helpers.
--   Any signed-in player could ask for the role level of any account.
--
-- Nothing in the website, the API, the launchers or the edge function calls them by RPC.
--
-- * A trigger needs no EXECUTE to fire, so handle_poll_vote() loses it for everybody but its
--   owner and service_role. Votes keep counting.
-- * The RLS policies call is_staff() as the signed-in user, so those keep EXECUTE. The three
--   helpers move to the schema `private`, which the Data API does not expose. Policies point to
--   the function itself, not to its name, so they keep working without changes. Only code that
--   calls them by name changes: is_staff() and has_min_role() themselves, and
--   ascend_player_prestige(), which gets `private` in its search_path.
--
-- The web-server and the Discord bot use service_role, which keeps every grant.
-- Order: any time, before or after deploying the website. Safe to run twice.

BEGIN;

-- 1. The poll trigger: nobody calls it, it only fires.
REVOKE EXECUTE ON FUNCTION public.handle_poll_vote() FROM PUBLIC, anon, authenticated;

-- 2. A schema the Data API does not serve. Roles may use what is granted to them inside it.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated, service_role;

-- 3. The role helpers move there, keeping their grants (authenticated and service_role).
DO $$
DECLARE
    helper text;
BEGIN
    FOREACH helper IN ARRAY ARRAY[
        'get_user_role_level(uuid)', 'has_min_role(uuid, integer)', 'is_staff(uuid)'
    ] LOOP
        IF to_regprocedure('public.' || helper) IS NOT NULL THEN
            EXECUTE format('ALTER FUNCTION public.%s SET SCHEMA private', helper);
        END IF;
    END LOOP;
END $$;

-- 4. The same bodies, with every name written out.
CREATE OR REPLACE FUNCTION private.get_user_role_level(p_user_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_role text;
    v_level integer;
BEGIN
    -- 1. Get role name from profiles table
    SELECT role INTO v_role FROM public.profiles WHERE id = p_user_id;

    IF v_role IS NULL THEN
        RETURN 0;
    END IF;

    -- 2. Get level from app_roles (case insensitive)
    SELECT level INTO v_level FROM public.app_roles WHERE LOWER(role_name) = LOWER(v_role);

    RETURN COALESCE(v_level, 0);
END;
$function$;

CREATE OR REPLACE FUNCTION private.has_min_role(p_user_id uuid, p_min_level integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
    RETURN private.get_user_role_level(p_user_id) >= p_min_level;
END;
$function$;

CREATE OR REPLACE FUNCTION private.is_staff(p_user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
    -- Helper level is 1
    RETURN private.get_user_role_level(p_user_id) >= 1;
END;
$function$;

REVOKE EXECUTE ON FUNCTION private.get_user_role_level(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.has_min_role(uuid, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.is_staff(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_user_role_level(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.has_min_role(uuid, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_staff(uuid) TO authenticated, service_role;

-- 5. The prestige ascent calls is_staff() by name.
ALTER FUNCTION public.ascend_player_prestige(text, text)
    SET search_path TO 'public', 'private', 'pg_temp';

COMMIT;
