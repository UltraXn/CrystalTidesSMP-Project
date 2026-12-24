import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Lightbulb,
  LifeBuoy,
  MessageSquare,
  Newspaper,
  X,
  type LucideIcon,
} from 'lucide-react';
import { m, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useNotifications } from '../../hooks/useNotifications';
import { getNotificationLink, type AppNotification } from '../../services/notificationService';
import { formatRelativeTime } from '../../utils/date';

const ICONS: Record<AppNotification['type'], LucideIcon> = {
  ticket_new: LifeBuoy,
  ticket_reply: LifeBuoy,
  ticket_status: LifeBuoy,
  suggestion_status: Lightbulb,
  forum_reply: MessageSquare,
  profile_comment: MessageSquare,
  news: Newspaper,
};

const STATUS_KEYS: Partial<Record<AppNotification['type'], string>> = {
  ticket_status: 'admin.tickets.status',
  suggestion_status: 'notifications.suggestion_status',
};

interface NotificationItemProps {
  notification: AppNotification;
  onOpen: () => void;
  onDiscard: () => void;
}

function NotificationItem({ notification, onOpen, onDiscard }: Readonly<NotificationItemProps>) {
  const { t, i18n } = useTranslation();
  const { type, data, read_at, created_at } = notification;
  const Icon = ICONS[type];
  const statusKey = STATUS_KEYS[type];
  const isEnglish = i18n.language?.startsWith('en');

  return (
    <li className={`relative flex ${read_at ? '' : 'bg-(--accent)/8'}`}>
      <Link
        to={getNotificationLink(notification)}
        onClick={onOpen}
        className="focus-visible:outline-(--accent) flex min-w-0 flex-1 gap-3 py-4 pl-4 transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        <Icon
          aria-hidden="true"
          className={`mt-0.5 size-5 shrink-0 ${read_at ? 'text-gray-400' : 'text-(--accent)'}`}
        />
        <span className="min-w-0">
          <span className="block text-sm font-bold text-white">
            {t(`notifications.types.${type}`, {
              author: data.author || t('notifications.someone'),
              status: statusKey ? t(`${statusKey}.${data.status}`, data.status ?? '') : '',
            })}
            {!read_at && <span className="sr-only"> ({t('notifications.unread')})</span>}
          </span>
          {data.title && (
            <span className="mt-0.5 line-clamp-2 text-sm text-gray-300">
              {(isEnglish && data.title_en) || data.title}
            </span>
          )}
          <time dateTime={created_at} className="mt-1 block text-xs text-gray-400">
            {formatRelativeTime(created_at, i18n.language)}
          </time>
        </span>
      </Link>
      <button
        type="button"
        onClick={onDiscard}
        aria-label={t('admin.notifications.dismiss')}
        className="focus-visible:outline-(--accent) flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-gray-400 transition-colors hover:text-white focus-visible:outline-2"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </li>
  );
}

interface NotificationCenterProps {
  userId: string;
  initialOpen?: boolean;
}

export default function NotificationCenter({
  userId,
  initialOpen = false,
}: Readonly<NotificationCenterProps>) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(initialOpen);
  const { notifications, isError, markRead, discard } = useNotifications(userId);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClickOutside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const unreadIds = notifications.filter((n) => !n.read_at).map((n) => n.id);

  return (
    <div ref={containerRef} className="sm:relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={
          unreadIds.length > 0
            ? t('notifications.label_unread', { count: unreadIds.length })
            : t('admin.notifications.label')
        }
        aria-expanded={isOpen}
        className="hover:text-(--accent) focus-visible:outline-(--accent) relative flex size-11 cursor-pointer items-center justify-center rounded-xl text-white transition-colors focus-visible:outline-2"
      >
        <Bell aria-hidden="true" />
        {unreadIds.length > 0 && (
          <span
            aria-hidden="true"
            className="bg-(--accent) absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums text-black"
          >
            {unreadIds.length > 9 ? '9+' : unreadIds.length}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <m.section
            aria-label={t('admin.notifications.title')}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2 }}
            className="bg-(--bg) absolute right-0 top-full z-50 mt-3 overflow-hidden rounded-3xl border border-white/15 text-left shadow-2xl max-sm:left-0 sm:w-96"
          >
            <div className="flex min-h-14 items-center justify-between gap-4 border-b border-white/10 pl-4 pr-2">
              <h3 className="text-base font-bold text-white">{t('admin.notifications.title')}</h3>
              {unreadIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => markRead(unreadIds)}
                  className="text-(--accent) focus-visible:outline-(--accent) min-h-11 cursor-pointer rounded-xl px-2 text-sm font-semibold hover:underline focus-visible:outline-2"
                >
                  {t('admin.notifications.mark_all_read')}
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-gray-300">
                {t(isError ? 'notifications.load_error' : 'admin.notifications.empty')}
              </p>
            ) : (
              <ul className="max-h-[min(26rem,60svh)] divide-y divide-white/10 overflow-y-auto overscroll-contain">
                {notifications.map((notification) => (
                  <NotificationItem
                    key={notification.id}
                    notification={notification}
                    onOpen={() => {
                      if (!notification.read_at) markRead([notification.id]);
                      setIsOpen(false);
                    }}
                    onDiscard={() => discard(notification.id)}
                  />
                ))}
              </ul>
            )}
          </m.section>
        )}
      </AnimatePresence>
    </div>
  );
}
