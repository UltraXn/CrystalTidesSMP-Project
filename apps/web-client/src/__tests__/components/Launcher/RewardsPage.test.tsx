import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RewardsPage } from '@/components/Launcher/RewardsPage';
import { AuthProvider } from '@/components/Launcher/mockLauncherState';
import AboutRedesign from '@/pages/AboutRedesign';
import { renderWithProviders } from '@/utils/test-utils';
import i18n from '@/i18n';
import esLocale from '@/locales/es/global.json';
import enLocale from '@/locales/en/global.json';

const CONFIG_URL = `${import.meta.env.VITE_API_URL || '/api'}/roadmap/config`;

const MOCK_CONFIG = [
  {
    day: 1,
    title: 'Día 1',
    reward_type: 'killucoins' as const,
    reward_value: 25,
    multiplier: 1,
  },
  {
    day: 7,
    title: 'Día 7: Cofre de Cobre',
    reward_type: 'killucoins' as const,
    reward_value: 175,
    multiplier: 1,
  },
  {
    day: 14,
    title: 'Día 14: Cofre de Plata',
    reward_type: 'killucoins' as const,
    reward_value: 350,
    multiplier: 2,
  },
  {
    day: 30,
    title: 'Día 30: 👑 JACKPOT IRIDIUM X50',
    reward_type: 'achievement' as const,
    reward_value: 750,
    multiplier: 50,
    is_jackpot: true,
  },
];

type FetchInput = string | URL | Request;

const fetchMock = vi.fn<(url: FetchInput, init?: RequestInit) => Promise<Response>>();

const jsonResponse = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

// The page is only mounted inside the simulated launcher, which has a signed-in demo account.
const renderPreview = () =>
  renderWithProviders(
    <AuthProvider>
      <RewardsPage />
    </AuthProvider>,
  );

function expectNoPersonalStreak() {
  expect(screen.queryByText(/Racha: Día/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Escudos:/)).not.toBeInTheDocument();
  expect(screen.queryByText('¡RECLAMAR HOY!')).not.toBeInTheDocument();
  expect(screen.queryByText('RECLAMADO')).not.toBeInTheDocument();
}

describe('Launcher/RewardsPage Component', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation((url) =>
      String(url).endsWith('/roadmap/config')
        ? jsonResponse({ success: true, data: MOCK_CONFIG })
        : jsonResponse({ success: false }, 401),
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await i18n.changeLanguage('es');
  });

  it('renders the header and the public calendar', async () => {
    renderPreview();

    expect(screen.getByText('Recompensas Diarias & Roadmap Mensual')).toBeInTheDocument();
    expect(await screen.findByText('DÍA 7')).toBeInTheDocument();
    expect(screen.getByText('DÍA 30')).toBeInTheDocument();
  });

  it('renders week filter tabs and responds to tab switching', async () => {
    const user = userEvent.setup();
    renderPreview();

    expect(screen.getByText('Todo el Mes (30 Días)')).toBeInTheDocument();
    expect(screen.getByText('Semana 1 (Días 1-7)')).toBeInTheDocument();
    expect(screen.getByText('Semana 2 (Días 8-14)')).toBeInTheDocument();
    await screen.findByText('DÍA 14');

    await user.click(screen.getByText('Semana 1 (Días 1-7)'));

    expect(screen.getByText(/Inicio de Racha & Botín de Cobre/)).toBeInTheDocument();
    expect(screen.queryByText('DÍA 14')).not.toBeInTheDocument();
  });

  it('only requests the public calendar', async () => {
    renderPreview();
    await screen.findByText('DÍA 7');

    // No second argument: neither a session header nor a body travels with the request.
    expect(fetchMock.mock.calls).toEqual([[CONFIG_URL]]);
  });

  it('never sends a POST, whatever is clicked', async () => {
    renderPreview();
    await screen.findByText('DÍA 7');

    expect(screen.getByRole('button', { name: 'Vista previa: canje desactivado' })).toBeDisabled();
    for (const control of [...screen.getAllByRole('button'), ...screen.getAllByRole('tab')]) {
      fireEvent.click(control);
    }

    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0);
    expect(screen.queryByText(/reclamada con éxito/)).not.toBeInTheDocument();
  });

  it('keeps the server calendar without inventing a streak when there is no session', async () => {
    renderPreview();

    // Server config has days 1, 7, 14 and 30; the offline fallback has all 30.
    expect(await screen.findByText('DÍA 7')).toBeInTheDocument();
    expect(screen.queryByText('DÍA 2')).not.toBeInTheDocument();
    expectNoPersonalStreak();
  });

  it.each([
    ['the request fails', () => Promise.reject(new Error('Offline'))],
    ['the API answers with an error', () => jsonResponse({ success: false }, 500)],
    [
      'the calendar breaks the contract',
      () => jsonResponse({ success: true, data: [{ day: 'uno', reward_type: 'unknown' }] }),
    ],
  ])('falls back to the preview days when %s', async (_case, respond) => {
    fetchMock.mockImplementation(respond);
    renderPreview();

    await waitFor(() => {
      expect(screen.getByText('DÍA 2')).toBeInTheDocument();
    });
    expect(screen.getByText('Calendario Mensual Completo (30 Días)')).toBeInTheDocument();
    expectNoPersonalStreak();
    expect(screen.getByRole('button', { name: 'Vista previa: canje desactivado' })).toBeDisabled();
  });

  it('asks for the calendar again after a failure instead of caching the preview days', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } },
    });
    const page = (
      <QueryClientProvider client={client}>
        <RewardsPage />
      </QueryClientProvider>
    );
    fetchMock.mockRejectedValueOnce(new Error('Offline'));
    const { unmount } = renderWithProviders(page);
    expect(await screen.findByText('DÍA 2')).toBeInTheDocument();
    unmount();

    renderWithProviders(page);

    await waitFor(() => {
      expect(screen.getByText('DÍA 7')).toBeInTheDocument();
      expect(screen.queryByText('DÍA 2')).not.toBeInTheDocument();
    });
  });

  it('stays public and claim-free when opened from the /about-redesign demo', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AboutRedesign />);

    await user.click(screen.getByRole('button', { name: 'Recompensas' }));
    await screen.findByText('DÍA 7');
    fireEvent.click(screen.getByRole('button', { name: 'Vista previa: canje desactivado' }));

    const roadmapCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes('/roadmap/'));
    expect(roadmapCalls).toEqual([[CONFIG_URL]]);
    expectNoPersonalStreak();
  });

  it('is fully translated to English', async () => {
    await i18n.changeLanguage('en');
    const { container } = renderPreview();

    expect(await screen.findByText('DAY 7')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Preview: claiming is disabled' })).toBeDisabled();
    expect(container.textContent).not.toMatch(/[áéíóúñ¡¿]|Semana|Giro|Recompensa/i);
  });

  it('has the same keys and interpolations in both locales', () => {
    const shape = (node: unknown, path = ''): string[] =>
      typeof node === 'string'
        ? [`${path} ${(node.match(/\{\{\w+\}\}/g) ?? []).sort().join(',')}`]
        : Object.entries(node as Record<string, unknown>).flatMap(([key, value]) =>
            shape(value, `${path}.${key}`),
          );

    expect(shape(esLocale.rewards_preview).sort()).toEqual(shape(enLocale.rewards_preview).sort());
  });
});
