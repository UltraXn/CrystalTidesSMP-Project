import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  discardNotification,
  getNotifications,
  markNotificationsRead,
  subscribeToNotifications,
  type AppNotification,
} from '../services/notificationService';

type Change = (list: AppNotification[]) => AppNotification[];

/** Notices of the signed-in user, live. The changes show at once and go back if they fail. */
export function useNotifications(userId: string) {
  const queryClient = useQueryClient();
  const queryKey = ['notifications', userId];

  const { data: notifications = [], isError } = useQuery({
    queryKey,
    queryFn: ({ signal }) => getNotifications(signal),
    staleTime: 60_000,
    retry: false,
  });

  useEffect(
    () =>
      subscribeToNotifications(userId, () => {
        void queryClient.invalidateQueries({ queryKey: ['notifications', userId] });
      }),
    [queryClient, userId],
  );

  const { mutate } = useMutation({
    mutationFn: ({ save }: { save: () => Promise<void>; change: Change }) => save(),
    onMutate: async ({ change }) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<AppNotification[]>(queryKey, (list) => change(list ?? []));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const markRead = (ids: number[]) => {
    if (ids.length === 0) return;
    const now = new Date().toISOString();
    mutate({
      save: () => markNotificationsRead(ids),
      change: (list) => list.map((n) => (ids.includes(n.id) ? { ...n, read_at: now } : n)),
    });
  };

  const discard = (id: number) =>
    mutate({
      save: () => discardNotification(id),
      change: (list) => list.filter((n) => n.id !== id),
    });

  return { notifications, isError, markRead, discard };
}
