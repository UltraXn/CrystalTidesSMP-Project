import { z } from 'zod';
import { supabase } from './supabaseClient';

const MAX_NOTIFICATIONS = 30;

/** Types written by the triggers of 20261223_notifications.sql. */
export const NOTIFICATION_TYPES = [
  'ticket_new',
  'ticket_reply',
  'ticket_status',
  'suggestion_status',
  'forum_reply',
  'profile_comment',
  'news',
] as const;

const notificationSchema = z.object({
  id: z.number(),
  type: z.enum(NOTIFICATION_TYPES),
  data: z.object({
    ticket_id: z.number().optional(),
    thread_id: z.number().optional(),
    news_id: z.number().optional(),
    slug: z.string().nullish(),
    title: z.string().nullish(),
    title_en: z.string().nullish(),
    status: z.string().nullish(),
    author: z.string().nullish(),
    username: z.string().nullish(),
  }),
  read_at: z.string().nullable(),
  created_at: z.string(),
});

export type AppNotification = z.infer<typeof notificationSchema>;

/** The read policy of the table already limits the rows to the signed-in user. */
export async function getNotifications(signal: AbortSignal): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('id, type, data, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(MAX_NOTIFICATIONS)
    .abortSignal(signal);
  if (error) throw error;
  // A type newer than this build is skipped instead of hiding all the others.
  return (data ?? []).flatMap((row) => {
    const parsed = notificationSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}

export async function markNotificationsRead(ids: number[]): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .in('id', ids);
  if (error) throw error;
}

export async function discardNotification(id: number): Promise<void> {
  const { error } = await supabase.from('notifications').delete().eq('id', id);
  if (error) throw error;
}

/** Calls `onNew` for every notice the user receives while the page is open. */
export function subscribeToNotifications(userId: string, onNew: () => void): () => void {
  const channel = supabase
    .channel(`notifications:${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      onNew,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export function getNotificationLink({ type, data }: AppNotification): string {
  switch (type) {
    case 'ticket_new':
      return '/admin';
    case 'ticket_reply':
    case 'ticket_status':
      return `/support/${data.ticket_id}`;
    case 'suggestion_status':
      return '/suggestions';
    case 'forum_reply':
      return `/forum/thread/topic/${data.thread_id}`;
    case 'profile_comment':
      return data.username ? `/u/${encodeURIComponent(data.username)}` : '/account';
    case 'news':
      return `/news/${encodeURIComponent(data.slug || String(data.news_id))}`;
  }
}
