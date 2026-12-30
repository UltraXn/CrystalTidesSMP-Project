import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n';
import MapPage from '@/pages/Map';
import { renderWithProviders } from '@/utils/test-utils';

vi.mock('@/services/map/MapEngine', () => ({
  MapEngine: class {
    async bootstrap() {}
    dispose() {}
  },
}));

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('WebGL2RenderingContext', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('MapPage', () => {
  it('shows the players of the live status endpoint', async () => {
    fetchMock.mockImplementation(async (input) =>
      String(input).endsWith('/server/status/live')
        ? Response.json({ online: true, players: { online: 4, max: 100 } })
        : new Response(null, { status: 404 }),
    );
    renderWithProviders(<MapPage />);

    expect(await screen.findByText('Jugadores: 4/100')).toBeInTheDocument();
  });

  it('shows no player count while the server is offline', async () => {
    fetchMock.mockImplementation(async () =>
      Response.json({ online: false, players: { online: 0, max: 0 } }),
    );
    renderWithProviders(<MapPage />);

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByText(/Jugadores: /)).not.toBeInTheDocument();
  });
});
