import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { renderWithProviders } from '@/utils/test-utils';
import NotificationCenter from '@/components/UI/NotificationCenter';
import * as service from '@/services/notificationService';
import type { AppNotification } from '@/services/notificationService';

vi.mock('@/services/notificationService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/notificationService')>()),
  getNotifications: vi.fn(),
  markNotificationsRead: vi.fn(),
  discardNotification: vi.fn(),
  subscribeToNotifications: vi.fn(),
}));

const REPLY: AppNotification = {
  id: 1,
  type: 'ticket_reply',
  data: { ticket_id: 7, title: 'No puedo entrar' },
  read_at: null,
  created_at: new Date(Date.now() - 5 * 60_000).toISOString(),
};
const NEWS: AppNotification = {
  id: 2,
  type: 'news',
  data: { news_id: 3, slug: 'parche', title: 'Parche navideño' },
  read_at: new Date().toISOString(),
  created_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
};

/** Rows of the fake table: the changes of the component land here. */
let rows: AppNotification[];

const renderBell = () => renderWithProviders(<NotificationCenter userId="u1" initialOpen />);

describe('NotificationCenter', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('es');
  });

  beforeEach(() => {
    vi.clearAllMocks();
    rows = [REPLY, NEWS];
    vi.mocked(service.getNotifications).mockImplementation(async () => rows);
    vi.mocked(service.markNotificationsRead).mockImplementation(async (ids) => {
      rows = rows.map((n) => (ids.includes(n.id) ? { ...n, read_at: 'now' } : n));
    });
    vi.mocked(service.discardNotification).mockImplementation(async (id) => {
      rows = rows.filter((n) => n.id !== id);
    });
    vi.mocked(service.subscribeToNotifications).mockReturnValue(vi.fn());
  });

  it('shows the notices of the user, their link and how many are unread', async () => {
    renderBell();

    const reply = await screen.findByRole('link', { name: /No puedo entrar/ });
    expect(reply).toHaveAttribute('href', '/support/7');
    expect(reply).toHaveTextContent(/hace 5 minutos/);
    expect(screen.getByRole('link', { name: /Parche navideño/ })).toHaveAttribute(
      'href',
      '/news/parche',
    );
    expect(screen.getByRole('button', { name: /1 sin leer/ })).toHaveTextContent('1');
  });

  it('shows no badge and says so when there is nothing', async () => {
    rows = [];
    renderBell();

    expect(await screen.findByText('No tienes notificaciones nuevas.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Notificaciones' })).toHaveTextContent('');
  });

  it('says that the notices could not be loaded instead of showing none', async () => {
    vi.mocked(service.getNotifications).mockRejectedValue(new Error('down'));
    renderBell();

    expect(await screen.findByText(/No se pudieron cargar/)).toBeInTheDocument();
  });

  it('marks everything as read', async () => {
    renderBell();

    await userEvent.click(await screen.findByRole('button', { name: /Marcar todas/ }));

    expect(service.markNotificationsRead).toHaveBeenCalledWith([1]);
    await waitFor(() => expect(screen.queryByText('1')).not.toBeInTheDocument());
  });

  it('marks a notice as read when opening it and closes the panel', async () => {
    renderBell();

    await userEvent.click(await screen.findByRole('link', { name: /No puedo entrar/ }));

    expect(service.markNotificationsRead).toHaveBeenCalledWith([1]);
    expect(screen.getByRole('button', { name: /Notificaciones/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('discards a notice, and brings it back if the server refuses', async () => {
    renderBell();
    const discardFirst = async () => {
      const item = (await screen.findAllByRole('listitem'))[0];
      await userEvent.click(within(item).getByRole('button', { name: /Descartar/ }));
    };

    vi.mocked(service.discardNotification).mockRejectedValueOnce(new Error('down'));
    await discardFirst();
    await waitFor(() => expect(service.getNotifications).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('No puedo entrar')).toBeInTheDocument();

    await discardFirst();
    await waitFor(() => expect(screen.queryByText('No puedo entrar')).not.toBeInTheDocument());
  });

  it('adds the notices that arrive while the page is open', async () => {
    rows = [];
    renderBell();
    await screen.findByText('No tienes notificaciones nuevas.');

    rows = [REPLY];
    const [userId, onNew] = vi.mocked(service.subscribeToNotifications).mock.calls[0];
    act(() => onNew());

    expect(userId).toBe('u1');
    expect(await screen.findByText('No puedo entrar')).toBeInTheDocument();
  });

  it('closes with Escape and with a click outside', async () => {
    renderBell();
    const bell = screen.getByRole('button', { name: /^Notificaciones/ });

    await userEvent.keyboard('{Escape}');
    expect(bell).toHaveAttribute('aria-expanded', 'false');
    expect(bell).toHaveFocus();

    await userEvent.click(bell);
    await userEvent.click(document.body);
    expect(bell).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('getNotificationLink', () => {
  it.each([
    ['ticket_new', { ticket_id: 1 }, '/admin'],
    ['ticket_status', { ticket_id: 1 }, '/support/1'],
    ['suggestion_status', {}, '/suggestions'],
    ['forum_reply', { thread_id: 4 }, '/forum/thread/topic/4'],
    ['profile_comment', { username: 'a/b' }, '/u/a%2Fb'],
    ['news', { news_id: 3, slug: null }, '/news/3'],
  ] as const)('%s', (type, data, link) => {
    expect(service.getNotificationLink({ ...REPLY, type, data })).toBe(link);
  });
});
