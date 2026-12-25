# Supabase Migrations (`web-server`)

Todas las migraciones PostgreSQL / Supabase del backend y de la plataforma web viven exclusivamente en esta carpeta (`database/web-server/migrations/`), incluyendo las migraciones históricas del bucle de IA (`005`–`008`) consolidados desde `apps/web-server/migrations/`.

> Para migraciones **MySQL 8** del servidor Minecraft (`linked_accounts`, plugin `CrystalCore`), consulta [`database/minecraft/migrations/README.md`](../../minecraft/migrations/README.md).

## Orden de aplicación en una base limpia

1. **Tablas base y contenido inicial** (ejecutar primero si no fueron provisionadas desde el dashboard inicial):
   - `create_locations_table.sql`
   - `create_policies_table.sql`
   - `create_rules_table.sql`
   - `create_wiki_table.sql`
   - `create_karma_votes.sql`
   - `create_profile_comments.sql`
2. **Columnas, slugs, traducciones y FKs históricas**:
   - `add_category_to_tickets.sql`
   - `add_developer_role.sql`
   - `add_slugs_to_content.sql`
   - `add_translations_to_policies.sql`
   - `add_translations_to_rules.sql`
   - `fix_tickets_fk.sql`
   - `enable_realtime_all.sql`
   - `enable_realtime_tickets.sql`
3. **Endurecimiento de seguridad, Storage y RLS inicial**:
   - `apply_global_rls.sql`
   - `fix_ticket_rls.sql`
   - `restrict_image_uploads_storage.sql`
   - `restrict_medals_storage.sql`
   - `security_hardening.sql`
4. **IA, RAG y Feed de Noticias (`005`–`008`, migradas desde `apps/web-server/migrations/`)**:
   - `005_mod_knowledge_base_rag.sql`
   - `006_ai_intelligence_loop.sql`
   - `007_hybrid_search_rrf.sql`
   - `008_news_and_announcements_feed.sql`
5. **Migraciones cronológicas (`YYYYMMDD_*`, aplicar en orden lexicográfico estricto)**:
   - `20260327_fix_poll_voting.sql`
   - `20260802_add_metadata_to_wiki_articles.sql`
   - `20260830_sast_rls_hardening.sql`
   - `20261004_fix_rls_idor_and_security_advisors.sql`
   - `20261017_ai_newspaper_likes.sql`
   - `20261017_align_profile_roles.sql`
   - `20261017_protect_profile_economy_columns.sql`
   - `20261017_strip_legacy_totp_secrets.sql`
   - `20261017_user_daily_streaks_unique_user.sql`
   - `20261017_user_totp_secrets.sql`
   - `20261018_news_likes.sql`
   - `20261128_background_jobs_queue.sql`
   - `20261128_deduplicate_mod_knowledge_base.sql`
   - `20261222_lock_reward_tables.sql`
   - `20261222_role_safeguards.sql`
   - `20261223_notifications.sql`
   - `20261223_official_mods_delta_columns.sql`
   - `20261223_suggestions_moderation.sql`
   - `20261224_close_direct_access.sql`

## Auditoría estática recomendada

```bash
npx squawk database/web-server/migrations/*.sql
npx supabase db lint
```
