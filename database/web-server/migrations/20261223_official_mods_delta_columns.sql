-- Migration: the columns the launcher asks for in official_mods
-- Date: 2026-12-23
--
-- Launcher Lite v0.1.0 to v0.1.2 select patch_url and base_sha1. They did not exist, so the
-- API answered 400 and no launcher could install the server mods. Empty means "no delta
-- patch": the launcher downloads the whole mod.
--
-- Order: any time. Safe to run twice.

ALTER TABLE public.official_mods
    ADD COLUMN IF NOT EXISTS patch_url TEXT,
    ADD COLUMN IF NOT EXISTS base_sha1 TEXT;

-- Undo (breaks the installed launchers again):
--   ALTER TABLE public.official_mods DROP COLUMN patch_url, DROP COLUMN base_sha1;
