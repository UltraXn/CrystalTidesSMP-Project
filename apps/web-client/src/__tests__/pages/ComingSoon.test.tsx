import i18n from '@/i18n';
import type { User } from '@supabase/supabase-js';
import { act, render, screen } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/App';
import Account from '@/pages/Account';
import PublicProfile from '@/pages/PublicProfile';
import { TicketFooterActions } from '@/components/Admin/Tickets/TicketFooterActions';
import type { Ticket } from '@/components/Admin/Tickets/types';
import { renderWithProviders } from '@/utils/test-utils';

const features = vi.hoisted((): Record<string, boolean> => ({}));
/** All off, whatever the site has turned on by now. */
const turnOff = vi.hoisted(() => (names: string[]) => {
  for (const name of names) features[name] = false;
});
vi.mock('@/config/features', async (importOriginal) => {
  const { FEATURES } = await importOriginal<typeof import('@/config/features')>();
  turnOff(Object.keys(FEATURES));
  return { FEATURES: features };
});
vi.mock('@/components/Layout/RootLayout', () => ({ default: () => <Outlet /> }));
vi.mock('@/pages/Home', () => ({ default: () => null }));
vi.mock('@/pages/Gacha', () => ({ default: () => <p>real gacha</p> }));
vi.mock('@/pages/Rankings', () => ({ default: () => <p>real rankings</p> }));
vi.mock('@/pages/Verify', () => ({ default: () => <p>real verify</p> }));
vi.mock('@/components/User/SkinViewer', () => ({ default: () => null }));
vi.mock('@/components/User/ProfileWall', () => ({ default: () => null }));
vi.mock('@/components/Account/PlaystyleRadarFinal', () => ({ default: () => <p>radar</p> }));

const fetchMock = vi.fn<typeof fetch>();
const asked = () => fetchMock.mock.calls.map(([url]) => String(url));

const PLAYER = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'player@example.test',
  user_metadata: { minecraft_uuid: 'uuid-1', minecraft_nick: 'Steve' },
  app_metadata: {},
} as unknown as User;

const STATS = {
  username: 'Steve',
  rank: 'Default',
  playtime: '3h 0m',
  money: '10',
  member_since: '1/1/2026',
  kills: 1,
  mob_kills: 2,
  deaths: 3,
  blocks_mined: '4',
  blocks_placed: null,
};

beforeEach(() => {
  turnOff(Object.keys(features));
  fetchMock.mockReset().mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('/player-stats/')) return Response.json({ success: true, data: STATS });
    if (url.includes('/users/profile/')) {
      const data = { id: 'p1', username: 'Steve', role: 'user', public_stats: true };
      return Response.json({ success: true, data });
    }
    return Response.json({});
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await act(() => i18n.changeLanguage('es'));
});

describe('the pages of systems that are not ready', () => {
  // The router reads the switches when the app loads, so here they are all off.
  const visit = (path: string) =>
    act(async () => {
      window.history.pushState({}, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

  it.each([
    ['/gacha', 'Gacha de KilluCoins', 'KilluCoins gacha'],
    ['/rankings', 'Rankings globales', 'Global rankings'],
    ['/map', 'Mapa en tiempo real', 'Live world map'],
    ['/verify?token=ABC123', 'Vincular tu cuenta de Minecraft', 'Link your Minecraft account'],
    ['/about-redesign', 'Demo del launcher', 'Launcher demo'],
  ])('%s says so in both languages, and asks the API for nothing', async (path, es, en) => {
    render(<App />);
    await visit(path);

    expect(await screen.findByRole('heading', { level: 1, name: es })).toBeInTheDocument();
    expect(screen.getByText('Próximamente')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al Inicio' })).toHaveAttribute('href', '/');
    expect(document.title).toBe(`${es} | CrystalTides SMP`);

    await act(() => i18n.changeLanguage('en'));
    expect(screen.getByRole('heading', { level: 1, name: en })).toBeInTheDocument();
    expect(screen.getByText('Coming soon')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('the account of a linked player', () => {
  const open = (tab: string) =>
    renderWithProviders(<Account />, {
      auth: { user: PLAYER },
      initialEntries: [`/account?tab=${tab}`],
    });

  it.each(['overview', 'achievements'])('replaces the game stats in %s', async (tab) => {
    open(tab);

    expect(await screen.findByRole('region', { name: 'Estadísticas de juego' })).toHaveTextContent(
      'Próximamente',
    );
    expect(screen.queryByText(/prestigio/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(asked().filter((url) => url.includes('/player-stats/'))).toEqual([]);
  });

  it('shows the stats once they are ready, but not the prestige that saves nothing', async () => {
    features.playerStats = true;
    open('overview');

    expect(await screen.findByText('3h 0m')).toBeInTheDocument();
    expect(screen.getByText('Sin datos')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Prestigios' })).toHaveTextContent('Próximamente');
    expect(screen.queryByRole('region', { name: 'Estadísticas de juego' })).toBeNull();
    expect(screen.queryByRole('button', { name: /ascender|requisito/i })).toBeNull();
  });
});

describe('the public profile', () => {
  const open = () =>
    renderWithProviders(
      <Routes>
        <Route path="/u/:username" element={<PublicProfile />} />
      </Routes>,
      { initialEntries: ['/u/Steve'] },
    );

  it('keeps the profile and replaces only the game stats', async () => {
    open();

    expect(await screen.findByRole('region', { name: 'Estadísticas de juego' })).toBeVisible();
    expect(screen.getAllByText('Steve').length).toBeGreaterThan(0);
    expect(asked().filter((url) => url.includes('/player-stats/'))).toEqual([]);
  });

  it('asks for the stats once they are ready', async () => {
    features.playerStats = true;
    open();

    expect(await screen.findByText('radar')).toBeInTheDocument();
    expect(screen.queryByText('Próximamente')).not.toBeInTheDocument();
  });
});

describe('the actions of a ticket', () => {
  const open = () =>
    renderWithProviders(
      <TicketFooterActions
        ticket={{ id: 1, status: 'open' } as unknown as Ticket}
        newMessage=""
        setNewMessage={vi.fn()}
        sending={false}
        onSendMessage={vi.fn()}
        onAction={vi.fn()}
      />,
      { permissions: ['moderation.manage'] },
    );

  it('do not offer a ban that cannot reach the game', () => {
    open();

    expect(screen.queryByRole('button', { name: 'Banear usuario' })).not.toBeInTheDocument();
    expect(screen.getByText('Banear usuario')).toHaveTextContent('Próximamente');
    expect(screen.getByRole('button', { name: 'Marcar Resuelto' })).toBeEnabled();
  });

  it('offer it once it can', () => {
    features.gameBans = true;
    open();

    expect(screen.getByRole('button', { name: 'Banear usuario' })).toBeEnabled();
  });
});
