-- Migration: recoverable delivery of daily streak rewards (/api/roadmap/claim)
-- Date: 2026-12-21
-- Requires: 20261220_roadmap_streak_tables.sql
-- Counterpart: database/minecraft/migrations/20261221_roadmap_reward_delivery.sql
--
-- The streak lives here, but coins of a linked account and gacha spins live in
-- the Minecraft MySQL database. One receipt per user and claim number survives a
-- crash between both engines:
--   1. open_roadmap_claim      advances the streak, grants prestige and stores the
--                              decided reward in one transaction. A zero reward is
--                              already completed; anything else is 'pending'.
--   2. deliver_roadmap_claim   (MySQL) decides the destination once and pays it if
--                              it lives there.
--   3. complete_roadmap_claim  stores that destination. For 'profile' it also adds
--                              the coins, in the same transaction as the receipt.
-- Every step can be repeated with the same delivery_id. Pending receipts are the
-- work list for recovery; fail_roadmap_claim keeps the last error on them.

BEGIN;

DO $$
BEGIN
    IF to_regclass('public.user_daily_streaks') IS NULL
        OR to_regclass('public.user_achievements') IS NULL
        OR to_regclass('public.user_titles') IS NULL THEN
        RAISE EXCEPTION 'Apply 20261220_roadmap_streak_tables.sql first: user_daily_streaks, '
            'user_achievements and user_titles are required';
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.roadmap_reward_claims (
    -- Identity shared with MySQL (roadmap_reward_deliveries.delivery_id).
    delivery_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    -- Value of user_daily_streaks.total_claims once this claim is registered.
    claim_number INT NOT NULL CHECK (claim_number > 0),

    -- Decided once by open_roadmap_claim, never updated.
    claim_day SMALLINT NOT NULL CHECK (claim_day BETWEEN 1 AND 30),
    reward_type TEXT NOT NULL CHECK (reward_type IN ('killucoins', 'gacha_spin', 'achievement')),
    coins INT NOT NULL CONSTRAINT claim_coins CHECK (coins >= 0),
    spin_tier TEXT CONSTRAINT claim_spin_tier
    CHECK (spin_tier IN ('bronze', 'silver', 'gold', 'iridium')),
    spin_count INT NOT NULL CHECK (spin_count >= 0),
    used_shield BOOLEAN NOT NULL,
    streak_shields INT NOT NULL,
    prestige_level INT NOT NULL,
    unlocked_achievements TEXT [] NOT NULL,

    -- Progress of the delivery.
    status TEXT NOT NULL CHECK (status IN ('pending', 'completed')),
    destination TEXT CHECK (destination IN ('none', 'profile', 'linked', 'tokens')),
    balance_after BIGINT,
    attempts INT NOT NULL DEFAULT 0,
    last_error TEXT,
    last_failed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ,

    UNIQUE (user_id, claim_number),
    -- Only the last day of a cycle has an achievement to grant.
    CONSTRAINT claim_reward_shape CHECK (
        CASE
            WHEN reward_type = 'gacha_spin' THEN coins = 0 AND spin_tier IS NOT NULL
            ELSE spin_tier IS NULL AND spin_count = 0
        END
        AND (reward_type <> 'achievement' OR claim_day = 30)
    ),
    CONSTRAINT claim_settlement CHECK (
        CASE
            WHEN status = 'pending'
                THEN destination IS NULL AND balance_after IS NULL AND completed_at IS NULL
            WHEN destination IS NULL OR completed_at IS NULL THEN FALSE
            WHEN destination = 'none' THEN coins = 0 AND spin_count = 0
            WHEN destination = 'tokens' THEN spin_count > 0
            ELSE coins > 0 AND balance_after IS NOT NULL
        END
    )
);

CREATE INDEX IF NOT EXISTS roadmap_reward_claims_pending
ON public.roadmap_reward_claims (created_at) WHERE status = 'pending';

-- Server-only, and even the server cannot rewrite a decided reward or delete a receipt.
ALTER TABLE public.roadmap_reward_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.roadmap_reward_claims FROM public, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.roadmap_reward_claims TO service_role;
GRANT UPDATE (
    status, destination, balance_after, attempts, last_error, last_failed_at, completed_at
) ON public.roadmap_reward_claims TO service_role;

-- Registers claim `p_claim_number` (total_claims read by the caller, plus one).
-- The caller validates the cooldown and computes the reward from that same read;
-- the claim number makes this fail if anyone claimed since. If the claim already
-- exists its stored receipt is returned with created = false and the rest of the
-- arguments are ignored, so a retry never decides the reward again.
CREATE OR REPLACE FUNCTION public.open_roadmap_claim(
    p_user_id UUID,
    p_claim_number INT,
    p_day INT,
    p_used_shield BOOLEAN,
    p_reward_type TEXT,
    p_coins INT,
    p_spin_tier TEXT,
    p_spin_count INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    streak public.user_daily_streaks%ROWTYPE;
    claim public.roadmap_reward_claims%ROWTYPE;
    is_zero BOOLEAN := p_coins = 0 AND p_spin_count = 0;
    prestige_ids CONSTANT TEXT[] := ARRAY[
        'prestige_bronce', 'prestige_plata', 'prestige_oro',
        'prestige_diamante', 'prestige_esmeralda', 'prestige_iridium'
    ];
    prestige_names CONSTANT TEXT[] := ARRAY[
        'Prestigio Bronce', 'Prestigio Plata', 'Prestigio Oro',
        'Prestigio Diamante', 'Prestigio Esmeralda', 'Prestigio Iridium Mítico'
    ];
    unlocked TEXT[] := '{}';
BEGIN
    -- The streak row is the lock that orders every claim of a user, first one included.
    INSERT INTO public.user_daily_streaks (user_id) VALUES (p_user_id)
    ON CONFLICT (user_id) DO NOTHING;
    SELECT * INTO STRICT streak FROM public.user_daily_streaks
    WHERE user_id = p_user_id FOR UPDATE;

    SELECT * INTO claim FROM public.roadmap_reward_claims
    WHERE user_id = p_user_id AND claim_number = p_claim_number;
    IF FOUND THEN
        RETURN to_jsonb(claim) || '{"created": false}';
    END IF;

    IF p_claim_number IS DISTINCT FROM streak.total_claims + 1 THEN
        RAISE EXCEPTION 'ROADMAP_STALE_CLAIM' USING ERRCODE = 'PT409';
    END IF;
    IF p_day NOT IN (1, streak.current_streak % 30 + 1) THEN
        RAISE EXCEPTION 'ROADMAP_INVALID_DAY' USING ERRCODE = '22023';
    END IF;

    -- Only a completed cycle advances prestige, whatever the calendar says.
    IF p_day = 30 THEN
        streak.prestige_level := least(streak.prestige_level + 1, 6);
        WITH granted AS (
            INSERT INTO public.user_achievements (user_id, achievement_id, title)
            SELECT p_user_id, prestige_ids[streak.prestige_level],
                'Logro: ' || prestige_names[streak.prestige_level]
            UNION ALL
            SELECT p_user_id, 'legend_of_crystaltides', 'Leyenda de CrystalTides'
            WHERE streak.prestige_level = 6
            ON CONFLICT (user_id, achievement_id) DO NOTHING
            RETURNING achievement_id
        )
        SELECT coalesce(array_agg(achievement_id ORDER BY achievement_id), '{}')
        INTO unlocked FROM granted;

        INSERT INTO public.user_titles (user_id, title_id, title_name)
        VALUES (
            p_user_id, prestige_ids[streak.prestige_level], prestige_names[streak.prestige_level]
        )
        ON CONFLICT (user_id, title_id) DO NOTHING;
    END IF;

    UPDATE public.user_daily_streaks SET
        current_streak = p_day,
        streak_shields = streak.streak_shields - p_used_shield::INT,
        prestige_level = streak.prestige_level,
        last_claim_at = now(),
        total_claims = p_claim_number
    WHERE user_id = p_user_id
    RETURNING * INTO streak;

    INSERT INTO public.roadmap_reward_claims (
        user_id, claim_number, claim_day, reward_type, coins, spin_tier, spin_count,
        used_shield, streak_shields, prestige_level, unlocked_achievements,
        status, destination, completed_at
    ) VALUES (
        p_user_id, p_claim_number, p_day, p_reward_type, p_coins, p_spin_tier, p_spin_count,
        p_used_shield, streak.streak_shields, streak.prestige_level, unlocked,
        CASE WHEN is_zero THEN 'completed' ELSE 'pending' END,
        CASE WHEN is_zero THEN 'none' END,
        CASE WHEN is_zero THEN now() END
    )
    RETURNING * INTO claim;
    RETURN to_jsonb(claim) || '{"created": true}';
END;
$$;

-- Settles a pending claim with the destination that deliver_roadmap_claim returned.
-- 'profile' adds the coins here; 'linked' only records the balance MySQL reported.
-- Repeating it returns the stored receipt without paying again.
CREATE OR REPLACE FUNCTION public.complete_roadmap_claim(
    p_user_id UUID,
    p_delivery_id UUID,
    p_destination TEXT,
    p_balance_after BIGINT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    claim public.roadmap_reward_claims%ROWTYPE;
    new_balance BIGINT := p_balance_after;
BEGIN
    SELECT * INTO claim FROM public.roadmap_reward_claims
    WHERE delivery_id = p_delivery_id AND user_id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'ROADMAP_CLAIM_NOT_FOUND' USING ERRCODE = 'PT404';
    END IF;
    IF claim.status = 'completed' THEN
        IF claim.destination IS DISTINCT FROM p_destination THEN
            RAISE EXCEPTION 'ROADMAP_DESTINATION_CONFLICT' USING ERRCODE = 'PT409';
        END IF;
        RETURN to_jsonb(claim);
    END IF;

    IF p_destination = 'profile' THEN
        UPDATE public.profiles SET gacha_balance = coalesce(gacha_balance, 0) + claim.coins
        WHERE id = p_user_id
        RETURNING gacha_balance INTO new_balance;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'ROADMAP_PROFILE_NOT_FOUND' USING ERRCODE = 'PT404';
        END IF;
    END IF;

    UPDATE public.roadmap_reward_claims SET
        status = 'completed',
        destination = p_destination,
        balance_after = new_balance,
        completed_at = now()
    WHERE delivery_id = p_delivery_id
    RETURNING * INTO claim;
    RETURN to_jsonb(claim);
END;
$$;

-- Keeps the last error of a delivery that is still pending. Pass a code, not a
-- driver message: those can carry SQL and personal data.
CREATE OR REPLACE FUNCTION public.fail_roadmap_claim(
    p_user_id UUID,
    p_delivery_id UUID,
    p_error TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    UPDATE public.roadmap_reward_claims SET
        attempts = attempts + 1,
        last_error = left(p_error, 200),
        last_failed_at = now()
    WHERE delivery_id = p_delivery_id AND user_id = p_user_id AND status = 'pending';
    RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.open_roadmap_claim(UUID, INT, INT, BOOLEAN, TEXT, INT, TEXT, INT)
FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_roadmap_claim(UUID, UUID, TEXT, BIGINT)
FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.fail_roadmap_claim(UUID, UUID, TEXT)
FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_roadmap_claim(UUID, INT, INT, BOOLEAN, TEXT, INT, TEXT, INT)
TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_roadmap_claim(UUID, UUID, TEXT, BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.fail_roadmap_claim(UUID, UUID, TEXT) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
