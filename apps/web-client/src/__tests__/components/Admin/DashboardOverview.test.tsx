import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { onlineManager } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import type { Permission } from '@crystaltides/shared';
import '@/i18n';
import DashboardOverview from '@/components/Admin/DashboardOverview';
import { renderWithProviders } from '@/utils/test-utils';

/** The home of the panel against a fake API, with the bodies the server sends. */

vi.mock('@/services/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { access_token: 'session-token' } } }),
    },
  },
}));

vi.mock('@/components/UI/MinecraftAvatar', () => ({
  default: ({ alt }: { alt: string }) => <span data-testid="avatar" data-alt={alt} />,
}));

const HELPER: Permission[] = ['panel.access', 'tickets.manage'];
const OWNER: Permission[] = [...HELPER, 'donations.manage', 'audit.read'];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const ok = (data: unknown) => json({ success: true, data, meta: { requestId: 'request-1' } });
const failure = () =>
  json(
    { success: false, error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } },
    500,
  );

const live = (online: number, max = 80) =>
  json({
    online: true,
    motd: 'CrystalTides SMP',
    version: '1.21.1',
    players: { online, max, sample: [] },
    latency: 35,
  });
const unreachable = () =>
  json({
    online: false,
    motd: 'Server Unreachable',
    version: 'Unknown',
    players: { online: 0, max: 0, sample: [] },
  });
/** What /server/resources answered before it had a contract, whatever the server was doing. */
const fixedOffline = () =>
  json({
    status: 'offline',
    memory: { current: 0, limit: 0 },
    cpu: 0,
    disk: 0,
    online: 0,
    total_players: 0,
    new_players: 0,
    total_playtime_hours: 0,
    message: 'Servicio de monitoreo (Pterodactyl/MySQL) discontinuado.',
  });
const member = (username: string, extra: Record<string, unknown> = {}) => ({
  username,
  avatar: username,
  role: 'moderator',
  login_time: null,
  mc_status: 'offline',
  discord_status: 'online',
  ...extra,
});
const donations = (extra: Record<string, unknown> = {}) =>
  json({ currentMonth: '1250.00', percentChange: 15, count: 9, currency: 'USD', ...extra });

let routes: Record<string, () => Response | Promise<Response>>;
let requested: string[];

beforeEach(() => {
  requested = [];
  routes = {
    '/server/status/live': () => live(12),
    '/server/resources': () => ok({ cpu: null, memory: null }),
    '/server/staff': () => ok({ members: null }),
    '/tickets/stats': () => ok({ open: 4, urgent: 1 }),
    '/donations/stats': () => donations(),
  };
  vi.stubGlobal('fetch', async (url: string) => {
    const path = new URL(url, 'http://localhost').pathname.replace(/^.*\/api/, '');
    requested.push(path);
    return (routes[path] ?? (() => json({ error: `no route for ${path}` }, 404)))();
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const user = { id: 'a', email: 'a@example.test', user_metadata: {} } as unknown as User;
const openDashboard = async (permissions: readonly Permission[] = OWNER) => {
  const view = renderWithProviders(<DashboardOverview />, { auth: { user }, permissions });
  await screen.findByText('Estado del Servidor');
  return view;
};

/** The text of a card, found by its title. */
const card = (title: string) => screen.getByRole('heading', { name: title }).parentElement!;
const SERVER = 'Estado del Servidor';
const PLAYERS = 'Jugadores Simultáneos';
const TICKETS = 'Tickets Pendientes';
const REVENUE = 'Ingresos del Mes';
const resource = (label: string) => screen.getByText(label).parentElement!;
const CPU = 'Carga CPU';
const RAM = 'Uso RAM';

describe('connectivity and players', () => {
  it('shows the server connected and its resources unmeasured, although the old API said offline', async () => {
    routes['/server/resources'] = fixedOffline;
    await openDashboard();

    expect(card(SERVER)).toHaveTextContent('EN LÍNEA');
    expect(card(PLAYERS)).toHaveTextContent('12');
    expect(card(PLAYERS)).toHaveTextContent('Capacidad: 80');
    expect(resource(CPU)).toHaveTextContent('No disponible');
    expect(resource(RAM)).toHaveTextContent('No disponible');
  });

  it('reads zero players as a value', async () => {
    routes['/server/status/live'] = () => live(0);
    await openDashboard();

    expect(card(SERVER)).toHaveTextContent('EN LÍNEA');
    expect(card(PLAYERS)).toHaveTextContent(/^Jugadores Simultáneos0Capacidad: 80$/);
  });

  it('has no player count while the server does not answer the probe', async () => {
    routes['/server/status/live'] = unreachable;
    await openDashboard();

    expect(card(SERVER)).toHaveTextContent('OFFLINE');
    expect(card(PLAYERS)).toHaveTextContent('No disponible');
    expect(card(PLAYERS)).not.toHaveTextContent(/\d/);
  });

  it('does not call the server offline because the API failed', async () => {
    routes['/server/status/live'] = failure;
    routes['/server/resources'] = fixedOffline;
    await openDashboard();

    expect(card(SERVER)).toHaveTextContent('No se pudo cargar');
    expect(card(SERVER)).not.toHaveTextContent('OFFLINE');
    expect(card(PLAYERS)).toHaveTextContent('No se pudo cargar');
    expect(card(PLAYERS)).not.toHaveTextContent(/\d/);
    // The rest has its own sources.
    expect(card(TICKETS)).toHaveTextContent('4');
  });
});

describe('resources', () => {
  it('invents neither a value nor a capacity for what nobody measures', async () => {
    const { container } = await openDashboard();

    expect(resource(CPU)).toHaveTextContent('No disponible');
    expect(resource(RAM)).toHaveTextContent('No disponible');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText('Actualizado ahora')).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent('24576');
    // The lack of a source is not a failure: there is nothing to retry.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows each measurement on its own, and zero as zero', async () => {
    routes['/server/resources'] = () => ok({ cpu: 0, memory: null });
    await openDashboard();

    expect(resource(CPU)).toHaveTextContent('0%');
    expect(screen.getByRole('progressbar', { name: CPU })).toHaveAttribute('aria-valuenow', '0');
    expect(resource(RAM)).toHaveTextContent('No disponible');
    expect(screen.getByText('Actualizado ahora')).toBeInTheDocument();
  });

  it('shows the memory with its real limit', async () => {
    routes['/server/resources'] = () => ok({ cpu: 45, memory: { current: 8192, limit: 16384 } });
    await openDashboard();

    expect(resource(CPU)).toHaveTextContent('45%');
    expect(resource(RAM)).toHaveTextContent('8192 / 16384 MB');
    expect(screen.getByRole('progressbar', { name: RAM })).toHaveAttribute('aria-valuenow', '50');
  });

  it('tells a failure from the lack of a source', async () => {
    routes['/server/resources'] = failure;
    await openDashboard();

    expect(resource(CPU)).toHaveTextContent('No se pudo cargar');
    expect(resource(RAM)).toHaveTextContent('No se pudo cargar');
  });
});

describe('staff presence', () => {
  const NOBODY = 'No hay staff conectado';
  const NO_SOURCE = 'La presencia del equipo no está disponible: ninguna fuente la mide.';
  const FAILED = 'No se pudo cargar la presencia del equipo.';

  it.each([
    ['nobody measures it', () => ok({ members: null }), NO_SOURCE],
    ['an API without the contract sends its fixed list', () => json([]), NO_SOURCE],
    ['the list is really empty', () => ok({ members: [] }), NOBODY],
    [
      'everybody on the list is away',
      () => ok({ members: [member('Ausente', { discord_status: 'offline' })] }),
      NOBODY,
    ],
    ['the request fails', failure, FAILED],
  ])('says so when %s', async (_case, answer, expected) => {
    routes['/server/staff'] = answer;
    await openDashboard();

    expect(screen.getByText(expected)).toBeInTheDocument();
    for (const other of [NOBODY, NO_SOURCE, FAILED].filter((text) => text !== expected)) {
      expect(screen.queryByText(other)).not.toBeInTheDocument();
    }
  });

  it('lists who is connected, and only the team', async () => {
    routes['/server/staff'] = () =>
      ok({ members: [member('Moderadora'), member('Visitante', { role: 'user' })] });
    await openDashboard();

    expect(screen.getByText('Moderadora')).toBeInTheDocument();
    expect(screen.queryByText('Visitante')).not.toBeInTheDocument();
  });

  it('does not depend on the game server', async () => {
    routes['/server/status/live'] = unreachable;
    routes['/server/staff'] = () => ok({ members: [member('Moderadora')] });
    await openDashboard();

    expect(screen.getByText('Moderadora')).toBeInTheDocument();
  });
});

describe('tickets and donations', () => {
  it('shows the figures of each source', async () => {
    await openDashboard();

    expect(card(TICKETS)).toHaveTextContent('4');
    expect(card(TICKETS)).toHaveTextContent('1 de Alta Prioridad');
    expect(card(REVENUE)).toHaveTextContent('$1,250.00');
    expect(card(REVENUE)).toHaveTextContent('+15% vs mes ant.');
  });

  it('shows zero as a value', async () => {
    routes['/tickets/stats'] = () => ok({ open: 0, urgent: 0 });
    routes['/donations/stats'] = () => donations({ currentMonth: '0.00', percentChange: -100 });
    await openDashboard();

    expect(card(TICKETS)).toHaveTextContent(/^Tickets Pendientes00 de Alta Prioridad$/);
    expect(card(REVENUE)).toHaveTextContent('$0.00');
    expect(card(REVENUE)).toHaveTextContent('-100% vs mes ant.');
  });

  it('does not compare with a month without income, nor with an empty register', async () => {
    routes['/donations/stats'] = () => donations({ currentMonth: '10.00', percentChange: null });
    const { unmount } = await openDashboard();
    expect(card(REVENUE)).toHaveTextContent('$10.00');
    expect(card(REVENUE)).toHaveTextContent('Sin ingresos el mes anterior');
    expect(card(REVENUE)).not.toHaveTextContent('%');
    unmount();

    routes['/donations/stats'] = () =>
      donations({ currentMonth: '0.00', percentChange: null, count: 0 });
    await openDashboard();
    expect(card(REVENUE)).toHaveTextContent('$0.00');
    expect(card(REVENUE)).toHaveTextContent('Sin donaciones registradas');
  });

  it.each([
    ['a failure', failure],
    ['no network', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['a body without the figures', () => ok({})],
    ['a count the database did not give', () => ok({ open: null, urgent: null })],
  ])('never shows %s as zero tickets', async (_case, answer) => {
    routes['/tickets/stats'] = answer;
    const { container } = await openDashboard();

    expect(card(TICKETS)).toHaveTextContent('No se pudo cargar');
    expect(card(TICKETS)).not.toHaveTextContent(/\d/);
    expect(container).not.toHaveTextContent(/NaN|undefined/);
  });
});

describe('loading and retrying', () => {
  it('waits for the first answer of every source', async () => {
    let answer = (_response: Response) => {};
    routes['/tickets/stats'] = () => new Promise<Response>((resolve) => (answer = resolve));
    const { container } = renderWithProviders(<DashboardOverview />, {
      auth: { user },
      permissions: OWNER,
    });

    await waitFor(() => expect(requested).toContain('/tickets/stats'));
    expect(container.querySelector('.premium-loader-container')).toBeInTheDocument();
    expect(screen.queryByText(TICKETS)).not.toBeInTheDocument();

    answer(ok({ open: 4, urgent: 1 }));
    expect(await screen.findByText(TICKETS)).toBeInTheDocument();
  });

  it('retries only what failed', async () => {
    routes['/tickets/stats'] = failure;
    routes['/server/staff'] = failure;
    await openDashboard();
    expect(screen.getByRole('alert')).toHaveTextContent('Algunos datos no se pudieron cargar.');

    routes['/tickets/stats'] = () => ok({ open: 0, urgent: 0 });
    routes['/server/staff'] = () => ok({ members: [] });
    requested = [];
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => expect(card(TICKETS)).toHaveTextContent('0 de Alta Prioridad'));
    expect(await screen.findByText('No hay staff conectado')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(requested.sort()).toEqual(['/server/staff', '/tickets/stats']);
  });

  it('asks for everything again when it was opened without a connection', async () => {
    onlineManager.setOnline(false);
    try {
      await openDashboard();
      expect(requested).toEqual([]);
      expect(screen.getByRole('alert')).toBeInTheDocument();
    } finally {
      // Without the event, so that only the button can ask again.
      act(() => onlineManager.setOnline(true));
    }
    requested = [];
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => expect(requested).toContain('/server/staff'));
  });

  it.each([
    ['/server/resources', { status: 'error', message: 'upstream timeout' }],
    ['/server/staff', ['error']],
  ])('does not take a broken answer of %s for a lack of source', async (path, body) => {
    routes[path] = () => json(body);
    await openDashboard();

    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('keeps the rest of the panel while a source that failed is asked again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    routes['/server/status/live'] = failure;
    const { container } = await openDashboard();
    const alert = screen.getByRole('alert');

    // The next poll never ends.
    routes['/server/status/live'] = () => new Promise<Response>(() => {});
    requested = [];
    await act(() => vi.advanceTimersByTimeAsync(11_000));

    expect(requested).toContain('/server/status/live');
    expect(container.querySelector('.premium-loader-container')).not.toBeInTheDocument();
    expect(card(SERVER)).toHaveTextContent('No se pudo cargar');
    expect(card(TICKETS)).toHaveTextContent('4');
    expect(screen.getByRole('alert')).toBe(alert);
  });

  it('stops showing a reading once its source fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openDashboard();
    expect(card(PLAYERS)).toHaveTextContent('12');

    routes['/server/status/live'] = failure;
    await act(() => vi.advanceTimersByTimeAsync(11_000));

    await waitFor(() => expect(card(PLAYERS)).toHaveTextContent('No se pudo cargar'));
    expect(card(PLAYERS)).not.toHaveTextContent('12');
  });
});

describe('what each role asks for', () => {
  const COMMON = ['/server/resources', '/server/staff', '/server/status/live', '/tickets/stats'];
  const asked = () => [...new Set(requested)].sort();

  it('asks for the donations when the role manages them', async () => {
    await openDashboard(OWNER);

    expect(asked()).toEqual(['/donations/stats', ...COMMON]);
  });

  it('never asks for donations or the audit as a helper, not even when polling or retrying', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    routes['/tickets/stats'] = failure;
    await openDashboard(HELPER);
    expect(screen.queryByText(REVENUE)).not.toBeInTheDocument();

    const typing = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await typing.click(screen.getByRole('button', { name: 'Reintentar' }));
    await act(() => vi.advanceTimersByTimeAsync(121_000));

    expect(requested.filter((path) => path === '/server/staff').length).toBeGreaterThan(1);
    expect(asked()).toEqual(COMMON);
  });
});
