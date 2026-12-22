import type { ComponentType } from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const OFFICIAL_ADDRESS = 'mc.crystaltidessmp.net';

const fetchMock = vi.fn<typeof fetch>();

const LIVE = {
  online: true,
  motd: 'Temporada de otoño',
  version: 'Paper 1.21.1',
  players: { online: 0, max: 80, sample: [] },
  icon: null,
  latency: 31,
};

/** Loads the site as a build for that environment would. */
async function openPage(load: () => Promise<{ default: ComponentType }>, language = 'es') {
  const { default: i18n } = await import('@/i18n');
  const { renderWithProviders } = await import('@/utils/test-utils');
  const { default: Page } = await load();
  await i18n.changeLanguage(language);
  return renderWithProviders(<Page />);
}

const openStatus = (language?: string) => openPage(() => import('@/pages/Status'), language);
const openVote = (language?: string) => openPage(() => import('@/pages/Vote'), language);

const metaDescription = () =>
  document.querySelector('meta[name="description"]')?.getAttribute('content');

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => Response.json(LIVE));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe.each([
  ['the official one', {}, OFFICIAL_ADDRESS, '1.21+', '/api'],
  [
    'another one',
    {
      VITE_SERVER_ADDRESS: 'staging.example.net',
      VITE_SERVER_VERSION: '26.1',
      VITE_API_URL: 'https://api.staging.example.net/api',
    },
    'staging.example.net',
    '26.1',
    'https://api.staging.example.net/api',
  ],
])('in an environment that is %s', (_name, env, address, version, api) => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_URL', '');
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  });

  it.each(['es', 'en'])('Status shows its address, version and API (%s)', async (language) => {
    await openStatus(language);

    expect(
      await screen.findByRole('heading', { name: (name) => name.includes(address) }),
    ).toBeInTheDocument();
    expect(screen.getByText(`Java Edition ${version}`)).toBeInTheDocument();
    expect(metaDescription()).toContain(address);
    expect(metaDescription()).toContain(version);
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${api}/server/status/live`);
  });

  it.each(['es', 'en'])('Vote shows its address and version (%s)', async (language) => {
    await openVote(language);

    expect(screen.getByText(address)).toBeInTheDocument();
    expect(screen.getByText(`Java Edition ${version}`)).toBeInTheDocument();
  });

  it('Vote links only to the verified listing of the official server', async () => {
    await openVote();

    const portals = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('target') === '_blank');
    expect(portals.map((link) => link.getAttribute('href'))).toEqual([
      `https://namemc.com/server/${OFFICIAL_ADDRESS}`,
    ]);
  });

  it('the home page gives the same address', async () => {
    const { container } = await openPage(() => import('@/components/Home/FaqSection'));

    expect(container).toHaveTextContent(address);
    expect(container).toHaveTextContent(`Minecraft Java ${version}`);
  });
});

describe('Status', () => {
  const OFFLINE = 'Servidor No Disponible';

  it('reads zero players as a real measurement', async () => {
    await openStatus();

    expect(await screen.findByText('OPERATIVO')).toBeInTheDocument();
    expect(screen.getByText('No hay jugadores en línea.')).toBeInTheDocument();
    expect(screen.getByText('Versión: Paper 1.21.1')).toBeInTheDocument();
  });

  it('says the server is down when the API confirms it', async () => {
    fetchMock.mockImplementation(async () =>
      Response.json({
        online: false,
        motd: 'Server Unreachable',
        version: 'Unknown',
        players: { online: 0, max: 0, sample: [] },
        error: 'timeout',
      }),
    );
    await openStatus();

    expect(await screen.findByText(OFFLINE)).toBeInTheDocument();
    expect(screen.getByText('OFFLINE')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['an outage', () => new Response(null, { status: 503 })],
    ['an answer that is not JSON', () => new Response('<html></html>')],
    ['an answer without the state', () => Response.json({})],
  ])('does not call the server down after %s, and recovers', async (_case, failure) => {
    fetchMock.mockImplementation(async () => failure());
    await openStatus();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo consultar el estado en tiempo real.',
    );
    expect(screen.getByText('SIN DATOS')).toBeInTheDocument();
    expect(screen.queryByText('OFFLINE')).not.toBeInTheDocument();
    expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument();
    expect(screen.queryByText(/Versión: \d/)).not.toBeInTheDocument();

    fetchMock.mockImplementation(async () => Response.json(LIVE));
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('OPERATIVO')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });
});
