-- Migration: real notifications for the bell of the website
-- Date: 2026-12-23
--
-- The bell showed three invented notices. Now the database writes one row per user when
-- something happens, no matter who caused it: tickets are written by the browser and the
-- rest by the web-server, so triggers are the only place that sees everything.
--
--   ticket_new         staff      a player opens a ticket
--   ticket_reply       its owner  somebody else answers the ticket
--   ticket_status      its owner  the ticket changes status
--   suggestion_status  its author the suggestion changes status
--   forum_reply        its author somebody else answers the thread
--   profile_comment    its owner  somebody else comments on the profile
--   news               everybody  a news item is published
--
-- `data` only carries ids, names and titles: the website writes the text in the language of
-- the reader and builds the link. The switches of the account settings are respected:
-- `notify_events` (news) and `notify_mentions` (forum and profile).
--
-- A failure here never blocks the ticket, post or news that caused it.
--
-- Order: any time, before or after the website that reads it. Notices older than 90 days are
-- deleted when their owner receives a new one. Keep the types in sync with
-- apps/web-client/src/services/notificationService.ts.

BEGIN;

CREATE TABLE IF NOT EXISTS public.notifications (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (
        type IN (
            'ticket_new', 'ticket_reply', 'ticket_status', 'suggestion_status',
            'forum_reply', 'profile_comment', 'news'
        )
    ),
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
    ON public.notifications (user_id, created_at DESC);

-- Each user reads, marks and discards their own; nobody writes them from the browser.
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.notifications FROM public, anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.notifications TO authenticated;
GRANT UPDATE (read_at) ON TABLE public.notifications TO authenticated;
GRANT ALL ON TABLE public.notifications TO service_role;

DROP POLICY IF EXISTS "Read own notifications" ON public.notifications;
CREATE POLICY "Read own notifications" ON public.notifications
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Mark own notifications" ON public.notifications;
CREATE POLICY "Mark own notifications" ON public.notifications
    FOR UPDATE TO authenticated
    USING (user_id = (SELECT auth.uid()))
    WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Discard own notifications" ON public.notifications;
CREATE POLICY "Discard own notifications" ON public.notifications
    FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

-- Writes the notice to every recipient who has not switched `p_preference` off.
CREATE OR REPLACE FUNCTION public.notify_users(
    p_user_ids UUID[],
    p_type TEXT,
    p_data JSONB,
    p_preference TEXT DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    DELETE FROM public.notifications
    WHERE user_id = ANY (p_user_ids) AND created_at < now() - INTERVAL '90 days';

    INSERT INTO public.notifications (user_id, type, data)
    SELECT p.id, p_type, p_data
    FROM public.profiles AS p
    JOIN auth.users AS u ON u.id = p.id
    WHERE p.id = ANY (p_user_ids)
      AND (
          p_preference IS NULL
          OR COALESCE(u.raw_user_meta_data ->> p_preference, 'true') <> 'false'
      );
EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_users(%) failed: %', p_type, SQLERRM;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_ticket_created()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    PERFORM public.notify_users(
        ARRAY(
            SELECT id FROM public.profiles
            WHERE id <> NEW.user_id
              AND role IN (
                  'helper', 'staff', 'mod', 'moderator', 'developer', 'admin',
                  'killuwu', 'neroferno', 'owner'
              )
        ),
        'ticket_new',
        jsonb_build_object('ticket_id', NEW.id, 'title', NEW.subject)
    );
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_ticket_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF auth.uid() IS DISTINCT FROM NEW.user_id THEN
        PERFORM public.notify_users(
            ARRAY[NEW.user_id],
            'ticket_status',
            jsonb_build_object(
                'ticket_id', NEW.id, 'title', NEW.subject, 'status', NEW.status
            )
        );
    END IF;
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_ticket_reply()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    ticket RECORD;
BEGIN
    SELECT user_id, subject INTO ticket FROM public.tickets WHERE id = NEW.ticket_id;
    IF ticket.user_id <> NEW.user_id THEN
        PERFORM public.notify_users(
            ARRAY[ticket.user_id],
            'ticket_reply',
            jsonb_build_object('ticket_id', NEW.ticket_id, 'title', ticket.subject)
        );
    END IF;
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_suggestion_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    PERFORM public.notify_users(
        ARRAY[NEW.user_id],
        'suggestion_status',
        jsonb_build_object('title', left(NEW.message, 80), 'status', NEW.status)
    );
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_forum_reply()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    thread RECORD;
BEGIN
    SELECT user_id, title INTO thread FROM public.forum_threads WHERE id = NEW.thread_id;
    IF thread.user_id IS NOT NULL AND thread.user_id IS DISTINCT FROM NEW.user_id THEN
        PERFORM public.notify_users(
            ARRAY[thread.user_id],
            'forum_reply',
            jsonb_build_object(
                'thread_id', NEW.thread_id, 'title', thread.title, 'author', NEW.author_name
            ),
            'notify_mentions'
        );
    END IF;
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_profile_comment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF NEW.profile_id IS DISTINCT FROM NEW.author_id THEN
        PERFORM public.notify_users(
            ARRAY[NEW.profile_id],
            'profile_comment',
            jsonb_build_object(
                'username', (SELECT username FROM public.profiles WHERE id = NEW.profile_id),
                'author', (SELECT username FROM public.profiles WHERE id = NEW.author_id)
            ),
            'notify_mentions'
        );
    END IF;
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_news_published()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    -- Hiding a news item and publishing it again is not news.
    IF NOT EXISTS (
        SELECT 1 FROM public.notifications
        WHERE type = 'news' AND data ->> 'news_id' = NEW.id::text
    ) THEN
        PERFORM public.notify_users(
            ARRAY(SELECT id FROM public.profiles WHERE id IS DISTINCT FROM NEW.author_id),
            'news',
            jsonb_build_object(
                'news_id', NEW.id, 'slug', NEW.slug,
                'title', NEW.title, 'title_en', NEW.title_en
            ),
            'notify_events'
        );
    END IF;
    RETURN NULL;
END;
$$;

-- Without this, any visitor could call them through the REST API and send notices.
REVOKE ALL ON FUNCTION
    public.notify_users(UUID[], TEXT, JSONB, TEXT),
    public.notify_ticket_created(),
    public.notify_ticket_status(),
    public.notify_ticket_reply(),
    public.notify_suggestion_status(),
    public.notify_forum_reply(),
    public.notify_profile_comment(),
    public.notify_news_published()
FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS notify_ticket_created ON public.tickets;
CREATE TRIGGER notify_ticket_created AFTER INSERT ON public.tickets
    FOR EACH ROW EXECUTE FUNCTION public.notify_ticket_created();

DROP TRIGGER IF EXISTS notify_ticket_status ON public.tickets;
CREATE TRIGGER notify_ticket_status AFTER UPDATE OF status ON public.tickets
    FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION public.notify_ticket_status();

DROP TRIGGER IF EXISTS notify_ticket_reply ON public.ticket_messages;
CREATE TRIGGER notify_ticket_reply AFTER INSERT ON public.ticket_messages
    FOR EACH ROW EXECUTE FUNCTION public.notify_ticket_reply();

DROP TRIGGER IF EXISTS notify_suggestion_status ON public.suggestions;
CREATE TRIGGER notify_suggestion_status AFTER UPDATE OF status ON public.suggestions
    FOR EACH ROW WHEN (NEW.user_id IS NOT NULL AND OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION public.notify_suggestion_status();

DROP TRIGGER IF EXISTS notify_forum_reply ON public.forum_posts;
CREATE TRIGGER notify_forum_reply AFTER INSERT ON public.forum_posts
    FOR EACH ROW EXECUTE FUNCTION public.notify_forum_reply();

DROP TRIGGER IF EXISTS notify_profile_comment ON public.profile_comments;
CREATE TRIGGER notify_profile_comment AFTER INSERT ON public.profile_comments
    FOR EACH ROW EXECUTE FUNCTION public.notify_profile_comment();

DROP TRIGGER IF EXISTS notify_news_inserted ON public.news;
CREATE TRIGGER notify_news_inserted AFTER INSERT ON public.news
    FOR EACH ROW WHEN (NEW.status = 'Published')
    EXECUTE FUNCTION public.notify_news_published();

DROP TRIGGER IF EXISTS notify_news_published ON public.news;
CREATE TRIGGER notify_news_published AFTER UPDATE OF status ON public.news
    FOR EACH ROW WHEN (NEW.status = 'Published' AND OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION public.notify_news_published();

-- The bell receives new rows live; Realtime applies the read policy of each user.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public' AND tablename = 'notifications'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;
END $$;

COMMIT;

-- Undo (deletes every notice):
--   DROP TRIGGER notify_ticket_created ON public.tickets;
--   DROP TRIGGER notify_ticket_status ON public.tickets;
--   DROP TRIGGER notify_ticket_reply ON public.ticket_messages;
--   DROP TRIGGER notify_suggestion_status ON public.suggestions;
--   DROP TRIGGER notify_forum_reply ON public.forum_posts;
--   DROP TRIGGER notify_profile_comment ON public.profile_comments;
--   DROP TRIGGER notify_news_inserted ON public.news;
--   DROP TRIGGER notify_news_published ON public.news;
--   DROP FUNCTION public.notify_ticket_created(), public.notify_ticket_status(),
--     public.notify_ticket_reply(), public.notify_suggestion_status(),
--     public.notify_forum_reply(), public.notify_profile_comment(),
--     public.notify_news_published(), public.notify_users(uuid[], text, jsonb, text);
--   DROP TABLE public.notifications;
