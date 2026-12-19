BEGIN;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ADD COLUMN IF NOT EXISTS message_en text;
ALTER TABLE public.donations ALTER COLUMN is_public SET DEFAULT false;
-- Staff use the server's service role. Restrict existing permissive policies too.
DROP POLICY IF EXISTS donation_visibility ON public.donations;
CREATE POLICY donation_visibility ON public.donations AS RESTRICTIVE
  FOR SELECT TO anon, authenticated USING (is_public IS TRUE);
DROP POLICY IF EXISTS donation_feed ON public.donations;
CREATE POLICY donation_feed ON public.donations FOR SELECT TO anon, authenticated USING (is_public IS TRUE);
REVOKE SELECT ON public.donations FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, message_id, from_name, amount, currency, message, message_en, created_at, is_public)
  ON public.donations TO anon, authenticated;
COMMIT;
