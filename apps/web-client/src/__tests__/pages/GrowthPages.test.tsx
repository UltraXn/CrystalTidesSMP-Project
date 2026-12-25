import '@/i18n';
import { Routes, Route } from 'react-router';
import NewsArticle from '@/pages/NewsArticle';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/utils/test-utils';
import HowToPlayModal from '@/components/Hero/HowToPlayModal';
import Vote from '@/pages/Vote';
import Rankings from '@/pages/Rankings';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('HowToPlayModal', () => {
  it('renders Java 1.21+ instructions and copies IP', () => {
    const writeText = vi.fn();
    Object.assign(navigator, { clipboard: { writeText } });
    const onClose = vi.fn();

    renderWithProviders(
      <HowToPlayModal isOpen onClose={onClose} serverIp="mc.crystaltidessmp.net" />,
    );

    expect(screen.getByText(/mc\.crystaltidessmp\.net/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /discord/i })).toHaveAttribute(
      'href',
      'https://discord.com/invite/TDmwYNnvyT',
    );

    fireEvent.click(screen.getByRole('button', { name: /copiar ip/i }));
    expect(writeText).toHaveBeenCalledWith('mc.crystaltidessmp.net');
  });
});

describe('Vote page', () => {
  it('renders voting portals and Java 1.21+ server IP', () => {
    renderWithProviders(<Vote />);

    const externalLinks = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('target') === '_blank');
    expect(externalLinks).toHaveLength(1);
    expect(externalLinks[0]).toHaveAttribute(
      'href',
      'https://namemc.com/server/mc.crystaltidessmp.net',
    );
    expect(screen.getByText('mc.crystaltidessmp.net')).toBeInTheDocument();
  });
});

describe('Rankings page', () => {
  it('renders category tabs and player entries from leaderboard API', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          category: 'playtime',
          limit: 25,
          entries: [
            { rank: 1, username: 'Nero', uuid: 'u1', value: 36000000, formattedValue: '10h 0m' },
          ],
        },
      }),
    } as Response);

    renderWithProviders(<Rankings />);

    expect(await screen.findAllByText('Nero')).toHaveLength(2);
    expect(screen.getAllByText('10h 0m').length).toBeGreaterThan(0);

    fetchMock.mockRestore();
  });
});

it('keeps a failed leaderboard distinct from an empty one and retries', async () => {
  vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ success: true, data: { entries: [] } }));
  renderWithProviders(<Rankings />);
  expect(await screen.findByRole('alert')).toHaveTextContent(/no se pudo cargar/i);
  fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));
  expect(await screen.findByText(/aún no hay estadísticas/i)).toBeInTheDocument();
});

it.each([404, 503])(
  'handles article HTTP %i without confusing absence and outages',
  async (status) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, { status }));
    renderWithProviders(
      <Routes>
        <Route path="/news/:slug" element={<NewsArticle />} />
      </Routes>,
      { initialEntries: ['/news/article'] },
    );
    const heading = status === 404 ? /noticia no encontrada/i : /no se pudo cargar la noticia/i;
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      status === 404 ? 'noindex, nofollow' : 'index, follow',
    );
  },
);
