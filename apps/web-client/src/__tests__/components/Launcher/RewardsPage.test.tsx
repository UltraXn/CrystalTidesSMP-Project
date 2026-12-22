import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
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

const LOAD_ERROR = 'No se pudo cargar el calendario de recompensas. Inténtalo de nuevo más tarde.';

interface ApiDay {
  day: number;
  reward_type: 'killucoins' | 'gacha_spin' | 'achievement';
  reward_value: number;
  multiplier: number;
  is_jackpot?: boolean;
}

/** The API publishes only these days, so every reward text on screen belongs to them. */
const publishDays = (...days: ApiDay[]) =>
  fetchMock.mockImplementation(() =>
    jsonResponse({
      success: true,
      data: days.map((day) => ({ title: `Día ${day.day}`, ...day })),
    }),
  );

// The page is only mounted inside the simulated launcher, which has a signed-in demo account.
const renderPreview = () =>
  renderWithProviders(
    <AuthProvider>
      <RewardsPage />
    </AuthProvider>,
  );

/** One GET for the calendar that carries nothing able to identify the visitor. */
function expectOneAnonymousCalendarRequest(calls: typeof fetchMock.mock.calls) {
  expect(calls.map(([url]) => String(url))).toEqual([CONFIG_URL]);
  const [, init] = calls[0];
  expect(init?.credentials).toBe('omit');
  expect(init?.method ?? 'GET').toBe('GET');
  expect(init?.body).toBeUndefined();
  const headers = new Headers(init?.headers);
  expect(['authorization', 'cookie', 'x-admin-token'].filter((h) => headers.has(h))).toEqual([]);
}

function expectNoRewardCards() {
  expect(screen.queryByText(/^DÍA \d+$/)).not.toBeInTheDocument();
}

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
    onlineManager.setOnline(true);
    await act(() => i18n.changeLanguage('es'));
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

    expect(screen.getByText('Semana 1: Inicio de Racha')).toBeInTheDocument();
    expect(screen.queryByText('DÍA 14')).not.toBeInTheDocument();
  });

  it('only requests the public calendar', async () => {
    renderPreview();
    await screen.findByText('DÍA 7');

    expectOneAnonymousCalendarRequest(fetchMock.mock.calls);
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

    // The server publishes days 1, 7, 14 and 30, and only those are shown.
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
  ])('reports an error instead of inventing rewards when %s', async (_case, respond) => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(respond);
    renderPreview();

    expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_ERROR);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expectNoRewardCards();

    await user.click(screen.getByRole('tab', { name: 'Semana 2 (Días 8-14)' }));

    expect(screen.getByRole('alert')).toHaveTextContent(LOAD_ERROR);
    expectNoRewardCards();
    expectNoPersonalStreak();
    expect(screen.getByRole('button', { name: 'Vista previa: canje desactivado' })).toBeDisabled();
  });

  it('reports the error when the browser is offline instead of loading forever', async () => {
    onlineManager.setOnline(false);
    renderPreview();

    expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_ERROR);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('announces that the calendar is loading', () => {
    fetchMock.mockImplementation(() => new Promise<Response>(() => undefined));
    renderPreview();

    expect(screen.getByRole('status')).toHaveTextContent('Cargando el calendario de recompensas…');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expectNoRewardCards();
  });

  it('says so when the published calendar has no days for the selected week', async () => {
    const user = userEvent.setup();
    renderPreview();
    await screen.findByText('DÍA 7');

    await user.click(screen.getByRole('tab', { name: 'Semana 3 (Días 15-21)' }));

    expect(
      screen.getByText('Todavía no hay recompensas publicadas para esta semana.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('asks for the calendar again after a failure instead of caching it', async () => {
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
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    unmount();

    renderWithProviders(page);

    expect(await screen.findByText('DÍA 7')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    { day: 3, count: 1, es: '1x Ficha de Bronce', en: '1x Bronze Token' },
    { day: 3, count: 2, es: '2x Fichas de Bronce', en: '2x Bronze Tokens' },
    { day: 10, count: 1, es: '1x Ficha de Plata', en: '1x Silver Token' },
    { day: 10, count: 3, es: '3x Fichas de Plata', en: '3x Silver Tokens' },
    { day: 17, count: 1, es: '1x Ficha Dorada', en: '1x Gold Token' },
    { day: 17, count: 2, es: '2x Fichas Doradas', en: '2x Gold Tokens' },
    { day: 24, count: 1, es: '1x Ficha Iridium', en: '1x Iridium Token' },
    { day: 29, count: 2, es: '2x Fichas Iridium', en: '2x Iridium Tokens' },
  ])('shows "$es" for the $count tokens of day $day', async ({ day, count, es, en }) => {
    publishDays({ day, reward_type: 'gacha_spin', reward_value: count, multiplier: 1 });
    renderPreview();

    expect(await screen.findByText(es)).toBeInTheDocument();

    await act(() => i18n.changeLanguage('en'));
    expect(screen.getByText(en)).toBeInTheDocument();
  });

  it.each([
    { day: 10, multiplier: 2 },
    { day: 17, multiplier: 5 },
    { day: 24, multiplier: 10 },
  ])('never multiplies tokens: day $day with x$multiplier', async ({ day, multiplier }) => {
    publishDays({ day, reward_type: 'gacha_spin', reward_value: 1, multiplier });
    renderPreview();

    expect(await screen.findByText(/^1x Ficha/)).toBeInTheDocument();
    expect(screen.queryByText(/MULTIPLICADOR$/)).not.toBeInTheDocument();
  });

  it('keeps showing the multiplier of a KilluCoins day', async () => {
    publishDays({ day: 8, reward_type: 'killucoins', reward_value: 200, multiplier: 2 });
    renderPreview();

    expect(await screen.findByText('+400 KC')).toBeInTheDocument();
    expect(screen.getByText('x2 MULTIPLICADOR')).toBeInTheDocument();
  });

  it.each([
    { day: 7, value: 175, multiplier: 1, kc: '+175 KC', badge: '🪙 COBRE', coin: 'cobre' },
    { day: 14, value: 350, multiplier: 2, kc: '+700 KC', badge: '🪙 PLATA', coin: 'plata' },
    { day: 21, value: 550, multiplier: 5, kc: '+2750 KC', badge: '🪙 ORO', coin: 'oro' },
    {
      day: 28,
      value: 750,
      multiplier: 10,
      kc: '+7500 KC',
      badge: '💎 ESMERALDA',
      coin: 'esmeralda',
    },
    {
      day: 29,
      value: 100,
      multiplier: 10,
      kc: '+1000 KC',
      badge: '💎 ESMERALDA',
      coin: 'esmeralda',
    },
  ])(
    'announces the KilluCoins of day $day instead of an item',
    async ({ day, value, multiplier, kc, badge, coin }) => {
      publishDays({ day, reward_type: 'killucoins', reward_value: value, multiplier });
      renderPreview();

      expect(await screen.findByText(kc)).toBeInTheDocument();
      expect(screen.getByText('KilluCoins')).toBeInTheDocument();
      expect(screen.getByText(badge)).toBeInTheDocument();
      expect(screen.getByRole('img', { name: 'KilluCoins' })).toHaveAttribute(
        'src',
        `/images/killucoins/coin_${coin}.webp`,
      );
    },
  );

  it('announces day 29 as a spin of two Iridium tokens', async () => {
    publishDays({ day: 29, reward_type: 'gacha_spin', reward_value: 2, multiplier: 10 });
    renderPreview();

    expect(await screen.findByText('Giro Gacha Mítico')).toBeInTheDocument();
    expect(screen.getByText('2x Fichas Iridium')).toBeInTheDocument();
  });

  it.each([
    ['es', esLocale.rewards_preview],
    ['en', enLocale.rewards_preview],
  ])('does not promise items that are never delivered (%s)', (_language, texts) => {
    expect(JSON.stringify(texts)).not.toMatch(
      /lingote|\bbloque|botín de|estrella del nether|ingot|block|(copper|iron|gold) loot|nether star/i,
    );
  });

  it('only promises multipliers for KilluCoins', () => {
    const es = esLocale.rewards_preview.weeks;
    const en = enLocale.rewards_preview.weeks;

    expect(es.all.desc).toContain('multiplicadores de KilluCoins y ganar Fichas de Gacha');
    expect(en.all.desc).toContain('KilluCoins multipliers and earn Gacha Tokens');
    expect(JSON.stringify([es, en])).not.toMatch(
      /todas las recompensas|recompensas quintuplicadas|all rewards|rewards multiplied/i,
    );
  });

  it.each([
    ['es', esLocale.rewards_preview],
    ['en', enLocale.rewards_preview],
  ])('leaves every multiplier figure to the calendar data (%s)', (_language, texts) => {
    expect(JSON.stringify(texts)).not.toMatch(/x\s?\d|\d\s?x/i);
  });

  it('only shows the multiplier an admin configured', async () => {
    const user = userEvent.setup();
    publishDays(
      { day: 14, reward_type: 'killucoins', reward_value: 350, multiplier: 3 },
      { day: 30, reward_type: 'achievement', reward_value: 100, multiplier: 4 },
    );
    const { container } = renderPreview();
    const figures = () => container.textContent?.match(/x\d+/gi);

    await user.click(screen.getByRole('tab', { name: 'Semana 2 (Días 8-14)' }));
    expect(await screen.findByText('+1050 KC')).toBeInTheDocument();
    expect(screen.getByText('🪙 PLATA')).toBeInTheDocument();
    expect(figures()).toEqual(['x3']);

    await user.click(screen.getByRole('tab', { name: 'Semana 4 (Días 22-30)' }));
    expect(screen.getByText('Logro Mítico + 400 KC base + bono de prestigio')).toBeInTheDocument();
    expect(figures() ?? []).toEqual([]);
  });

  it.each([
    { reward_value: 2500, es: '125.000', en: '125,000' },
    { reward_value: 750, es: '37.500', en: '37,500' },
  ])('works out the day 30 base from $reward_value KC', async ({ reward_value, es, en }) => {
    publishDays({ day: 30, reward_type: 'achievement', reward_value, multiplier: 50 });
    renderPreview();

    expect(await screen.findByText('Jackpot Iridium')).toBeInTheDocument();
    expect(
      screen.getByText(`Logro Mítico + ${es} KC base + bono de prestigio`),
    ).toBeInTheDocument();

    await act(() => i18n.changeLanguage('en'));
    expect(
      screen.getByText(`Mythic Achievement + ${en} base KC + prestige bonus`),
    ).toBeInTheDocument();
  });

  it('keeps the final prize for day 30 even if another day is flagged as jackpot', async () => {
    publishDays({
      day: 12,
      reward_type: 'killucoins',
      reward_value: 300,
      multiplier: 2,
      is_jackpot: true,
    });
    renderPreview();

    expect(await screen.findByText('+600 KC')).toBeInTheDocument();
    expect(screen.getByText('x2 MULTIPLICADOR')).toBeInTheDocument();
    expect(screen.queryByText('Jackpot Iridium')).not.toBeInTheDocument();
  });

  it('does not turn day 30 tokens into KilluCoins', async () => {
    publishDays({ day: 30, reward_type: 'gacha_spin', reward_value: 5, multiplier: 50 });
    renderPreview();

    expect(await screen.findByText('5x Fichas Iridium')).toBeInTheDocument();
    expect(screen.queryByText(/ KC/)).not.toBeInTheDocument();
  });

  it('stays public and claim-free when opened from the /about-redesign demo', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AboutRedesign />);

    await user.click(screen.getByRole('button', { name: 'Recompensas' }));
    await screen.findByText('DÍA 7');
    fireEvent.click(screen.getByRole('button', { name: 'Vista previa: canje desactivado' }));

    expectOneAnonymousCalendarRequest(
      fetchMock.mock.calls.filter(([url]) => String(url).includes('/roadmap/')),
    );
    expectNoPersonalStreak();
  });

  it('is fully translated to English', async () => {
    await i18n.changeLanguage('en');
    const { container } = renderPreview();

    expect(await screen.findByText('DAY 7')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Preview: claiming is disabled' })).toBeDisabled();
    expect(container.textContent).not.toMatch(/[áéíóúñ¡¿]|Semana|Giro|Recompensa/i);
  });

  it('translates the loading, empty and error messages', async () => {
    await i18n.changeLanguage('en');
    const user = userEvent.setup();
    const { unmount } = renderPreview();
    expect(screen.getByRole('status')).toHaveTextContent('Loading the rewards calendar…');
    await screen.findByText('DAY 7');
    await user.click(screen.getByRole('tab', { name: 'Week 3 (Days 15-21)' }));
    expect(
      screen.getByText('No rewards have been published for this week yet.'),
    ).toBeInTheDocument();
    unmount();

    fetchMock.mockRejectedValue(new Error('Offline'));
    renderPreview();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The rewards calendar could not be loaded. Please try again later.',
    );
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
