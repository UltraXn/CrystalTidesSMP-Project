-- ==============================================================================
-- MIGRATION: 20261128_background_jobs_queue.sql
-- PURPOSE:
--   Persistent idempotent job queue (AI_SYSTEM.md §6 Fase 0 / P3) so multiple
--   Cloud Run instances or overlapping Cloud Scheduler triggers execute each
--   scheduled pipeline run at most once via FOR UPDATE SKIP LOCKED.
-- INVARIANTS:
--   - RLS enabled, no client policies (service_role backend only)
--   - SECURITY INVOKER / explicit search_path = public, pg_temp
--   - EXECUTE granted solely to service_role
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.background_jobs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    job_type VARCHAR(64) NOT NULL,
    run_key VARCHAR(128) UNIQUE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'running', 'completed', 'failed')),
    locked_by VARCHAR(128),
    locked_at TIMESTAMPTZ,
    attempts INT NOT NULL DEFAULT 0,
    result JSONB NOT NULL DEFAULT '{}'::JSONB,
    last_error TEXT,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_background_jobs_type_status
ON public.background_jobs (job_type, status, created_at DESC);

ALTER TABLE public.background_jobs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.background_jobs FROM public, anon, authenticated;
GRANT ALL ON TABLE public.background_jobs TO service_role;

CREATE OR REPLACE FUNCTION public.claim_background_job(
    p_job_type TEXT,
    p_run_key TEXT,
    p_worker_id TEXT,
    p_stale_after_seconds INT DEFAULT 600
)
RETURNS TABLE (
    claimed BOOLEAN,
    job_id BIGINT,
    current_status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_inserted_id BIGINT;
    v_existing_id BIGINT;
    v_existing_status TEXT;
    v_locked_at TIMESTAMPTZ;
    v_stale_interval INTERVAL;
BEGIN
    v_stale_interval := make_interval(secs => GREATEST(COALESCE(p_stale_after_seconds, 600), 1));

    INSERT INTO public.background_jobs (
        job_type,
        run_key,
        status,
        locked_by,
        locked_at,
        attempts
    )
    VALUES (
        p_job_type,
        p_run_key,
        'running',
        p_worker_id,
        NOW(),
        1
    )
    ON CONFLICT (run_key) DO NOTHING
    RETURNING id INTO v_inserted_id;

    IF v_inserted_id IS NOT NULL THEN
        RETURN QUERY SELECT TRUE, v_inserted_id, 'running'::TEXT;
        RETURN;
    END IF;

    SELECT j.id, j.status, j.locked_at
    INTO v_existing_id, v_existing_status, v_locked_at
    FROM public.background_jobs j
    WHERE j.run_key = p_run_key
    FOR UPDATE SKIP LOCKED;

    IF NOT FOUND THEN
        RETURN QUERY SELECT FALSE, 0::BIGINT, 'running'::TEXT;
        RETURN;
    END IF;

    IF v_existing_status = 'completed' THEN
        RETURN QUERY SELECT FALSE, v_existing_id, v_existing_status;
        RETURN;
    END IF;

    IF v_existing_status = 'running'
       AND v_locked_at IS NOT NULL
       AND v_locked_at >= NOW() - v_stale_interval THEN
        RETURN QUERY SELECT FALSE, v_existing_id, v_existing_status;
        RETURN;
    END IF;

    UPDATE public.background_jobs
    SET
        status = 'running',
        locked_by = p_worker_id,
        locked_at = NOW(),
        last_error = NULL,
        attempts = attempts + 1,
        updated_at = NOW()
    WHERE id = v_existing_id;

    RETURN QUERY SELECT TRUE, v_existing_id, 'running'::TEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_background_job(
    p_job_id BIGINT,
    p_worker_id TEXT,
    p_result JSONB DEFAULT '{}'::JSONB
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_updated BIGINT;
BEGIN
    UPDATE public.background_jobs
    SET
        status = 'completed',
        result = COALESCE(p_result, '{}'::JSONB),
        completed_at = NOW(),
        updated_at = NOW()
    WHERE id = p_job_id
      AND locked_by = p_worker_id
      AND status = 'running';

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.fail_background_job(
    p_job_id BIGINT,
    p_worker_id TEXT,
    p_error TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_updated BIGINT;
BEGIN
    UPDATE public.background_jobs
    SET
        status = 'failed',
        last_error = LEFT(COALESCE(p_error, 'Unknown error'), 1000),
        updated_at = NOW()
    WHERE id = p_job_id
      AND locked_by = p_worker_id;

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_background_job(TEXT, TEXT, TEXT, INT) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_background_job(TEXT, TEXT, TEXT, INT) TO service_role;

REVOKE ALL ON FUNCTION public.complete_background_job(BIGINT, TEXT, JSONB) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_background_job(BIGINT, TEXT, JSONB) TO service_role;

REVOKE ALL ON FUNCTION public.fail_background_job(BIGINT, TEXT, TEXT) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fail_background_job(BIGINT, TEXT, TEXT) TO service_role;
