-- Migration: retire the `killu` role and never lose the last owner account
-- Date: 2026-12-22
--
-- `killu` never was a real role: the account of that person uses `killuwu`. Keep the
-- list in sync with USER_ROLES in packages/shared/src/schemas/user.ts.
--
-- `owner`, `neroferno` and `killuwu` are equivalent and the only ones that may assign
-- roles. The web-server refuses to change one's own role, which is enough while requests
-- come one by one. Two owners demoting each other at the same time would still leave the
-- site without any, so the database has the last word (SQLSTATE CT001).
--
-- Order: any time after 20261017_align_profile_roles.sql. The web-server works with or
-- without it. To hand the site over, promote the new owner first and then demote the old one.
--
-- Check first; a remaining `killu` makes the migration fail without changing anything:
--   SELECT role, count(*) FROM public.profiles GROUP BY role ORDER BY 2 DESC;

BEGIN;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check CHECK (
        role IN (
            'user', 'donor', 'founder', 'helper', 'staff', 'mod', 'moderator',
            'developer', 'admin', 'killuwu', 'neroferno', 'owner'
        )
    ) NOT VALID;

ALTER TABLE public.profiles VALIDATE CONSTRAINT profiles_role_check;

CREATE OR REPLACE FUNCTION public.keep_last_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    -- One change of owners at a time: the next one sees the result of this one.
    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtext('public.profiles:last_owner')
    );

    IF NOT EXISTS (
        SELECT 1 FROM public.profiles WHERE role IN ('owner', 'neroferno', 'killuwu')
    ) THEN
        RAISE EXCEPTION 'The site needs at least one owner account'
            USING ERRCODE = 'CT001';
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS keep_last_owner_on_update ON public.profiles;
CREATE TRIGGER keep_last_owner_on_update
    AFTER UPDATE OF role ON public.profiles
    FOR EACH ROW
    WHEN (
        OLD.role IN ('owner', 'neroferno', 'killuwu')
        AND COALESCE(NEW.role, '') NOT IN ('owner', 'neroferno', 'killuwu')
    )
    EXECUTE FUNCTION public.keep_last_owner();

DROP TRIGGER IF EXISTS keep_last_owner_on_delete ON public.profiles;
CREATE TRIGGER keep_last_owner_on_delete
    AFTER DELETE ON public.profiles
    FOR EACH ROW
    WHEN (OLD.role IN ('owner', 'neroferno', 'killuwu'))
    EXECUTE FUNCTION public.keep_last_owner();

COMMIT;

-- Undo:
--   DROP TRIGGER keep_last_owner_on_update ON public.profiles;
--   DROP TRIGGER keep_last_owner_on_delete ON public.profiles;
--   DROP FUNCTION public.keep_last_owner();
-- and run 20261017_align_profile_roles.sql again to accept `killu`.
