import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/utils/test-utils';
import { PlayerStatsWidget } from '@/components/Launcher/PlayerStatsWidget';
import { API_URL } from '@/utils/apiConfig';
import '@/i18n';

const fullStats = {
  username: 'Steve',
  rank: 'Aventurero',
  rank_image: 'user.png',
  playtime: '142h 30m',
  weekly_playtime: '8h 45m',
  kills: 154,
  weekly_kills: 18,
  mob_kills: 1420,
  deaths: 23,
  weekly_deaths: 3,
  money: '1,250 KC',
  weekly_kc_earned: '+350 KC',
  gacha_spins_weekly: 4,
  blocks_mined: 38900,
  blocks_placed: 45210,
  member_since: '14 de Febrero, 2026',
};

const zeroStats = {
  username: 'Zero',
  rank: 'Aventurero',
  rank_image: 'user.png',
  playtime: '0h 0m',
  weekly_playtime: '0h 0m',
  kills: 0,
  weekly_kills: 0,
  mob_kills: 0,
  deaths: 0,
  weekly_deaths: 0,
  money: '0 KC',
  weekly_kc_earned: '0 KC',
  gacha_spins_weekly: 0,
  blocks_mined: 0,
  blocks_placed: 0,
  streak_days: 0,
  member_since: '14 de Febrero, 2026',
};

const mockFetchOk = (data: typeof fullStats) =>
  vi.fn().mockImplementation(() =>
    Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ success: true, data }),
    }),
  );

describe('PlayerStatsWidget Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetchOk(fullStats);
  });

  it('returns null when username is null or undefined', () => {
    const { container } = renderWithProviders(<PlayerStatsWidget username={null} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders player profile header, rank, and username', async () => {
    renderWithProviders(<PlayerStatsWidget username="Steve" />);

    await waitFor(() => {
      expect(screen.getByText('Steve')).toBeInTheDocument();
      expect(screen.getByText(/Aventurero/i)).toBeInTheDocument();
      expect(screen.getByText('154 Kills')).toBeInTheDocument();
    });
    expect(global.fetch).toHaveBeenCalledWith(`${API_URL}/player-stats/Steve`);
  });

  it('renders the 5 pentagon radar axes (Constructor, Luchador, Mercader, Constancia, Explorador)', async () => {
    renderWithProviders(<PlayerStatsWidget username="Steve" />);

    await waitFor(() => {
      expect(screen.getByText(/Radar de Estilo de Juego/i)).toBeInTheDocument();
      expect(screen.getAllByText('Constructor').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Luchador').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Mercader').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Constancia').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Explorador').length).toBeGreaterThan(0);
    });
  });

  it('renders zero stats as zero without inventing fallback numbers', async () => {
    global.fetch = mockFetchOk(zeroStats);

    renderWithProviders(<PlayerStatsWidget username="Zero" />);

    await waitFor(() => {
      expect(screen.getByText('0 Kills')).toBeInTheDocument();
    });
    expect(screen.getByText('0.0k')).toBeInTheDocument();
    expect(screen.getByText('0 días')).toBeInTheDocument();
    expect(screen.getByText('0.0h')).toBeInTheDocument();
    expect(screen.queryByText(/63\.6k/)).not.toBeInTheDocument();
    expect(screen.queryByText(/12\.4k KC/)).not.toBeInTheDocument();
    expect(screen.queryByText('154 Kills')).not.toBeInTheDocument();
  });

  it('shows no numbers while the stats are loading', () => {
    global.fetch = vi.fn().mockReturnValue(new Promise(() => {}));

    renderWithProviders(<PlayerStatsWidget username="Steve" />);

    expect(screen.getByRole('status')).toHaveTextContent('Cargando...');
    expect(screen.queryByText('0 Kills')).not.toBeInTheDocument();
  });

  it('shows a translated unavailable state instead of fabricated stats if API fetch fails', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('Network Error'));

    renderWithProviders(<PlayerStatsWidget username="Alex" />);

    await waitFor(() => {
      expect(screen.getByText(/Estadísticas no disponibles/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/No se pudieron cargar tus estadísticas/i)).toBeInTheDocument();
    expect(screen.queryByText(/Radar de Estilo de Juego/i)).not.toBeInTheDocument();
    expect(screen.queryByText('154 Kills')).not.toBeInTheDocument();
    expect(screen.queryByText(/63\.6k/)).not.toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(`${API_URL}/player-stats/Alex`);
  });
});
