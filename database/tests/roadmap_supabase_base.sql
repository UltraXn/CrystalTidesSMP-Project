-- Test fixture: the slice of a Supabase project that the roadmap migrations touch.
-- Only for disposable databases. Never apply it to a real one.

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;

CREATE SCHEMA auth;
CREATE TABLE auth.users (id UUID PRIMARY KEY);

-- Supabase grants everything to the API roles by default, so a migration that
-- forgets to revoke leaves its tables and functions open.
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;

CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    gacha_balance BIGINT
);

CREATE TABLE public.gacha_history (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id UUID NOT NULL,
    reward_id TEXT NOT NULL,
    reward_name TEXT NOT NULL,
    rarity TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE public.gacha_free_roll_claims (
    user_id UUID NOT NULL,
    tier_id TEXT NOT NULL,
    claimed_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, tier_id)
);
