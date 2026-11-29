-- ==============================================================================
-- MIGRATION: 20261128_deduplicate_mod_knowledge_base.sql
-- PURPOSE:
--   1. Remove duplicate (mod_id, entity_type, entity_name) rows accumulated when
--      ragController.ts used .insert() instead of .upsert() (observed 106 copies
--      of cataclysm/boss/Ignis in Supabase).
--   2. Enforce uniqueness with idx_mod_knowledge_unique_entity so future
--      upserts remain idempotent.
-- ==============================================================================

WITH ranked AS (
    SELECT
        id,
        ROW_NUMBER() OVER (
            PARTITION BY mod_id, entity_type, entity_name
            ORDER BY id DESC
        ) AS row_num
    FROM public.mod_knowledge_base
)

DELETE FROM public.mod_knowledge_base AS mk
USING ranked
WHERE
    mk.id = ranked.id
    AND ranked.row_num > 1;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mod_knowledge_unique_entity
ON public.mod_knowledge_base (mod_id, entity_type, entity_name);
