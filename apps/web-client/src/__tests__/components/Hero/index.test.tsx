import '@/i18n';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import Hero from '@/components/Hero/index';
import { API_URL } from '@/utils/apiConfig';
import { renderWithProviders } from '@/utils/test-utils';

vi.mock('@/components/Hero/Carousel', () => ({
  default: () => <div data-testid="mock-hero-carousel" />,
}));

vi.mock('@/components/Hero/Particles', () => ({
  default: () => <div data-testid="mock-hero-particles" />,
}));

describe('Hero (index)', () => {
  const mockWriteText = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    mockWriteText.mockClear();
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: mockWriteText,
      },
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('renders brand title, server ip, launcher link and online players status', () => {
    renderWithProviders(<Hero mockIsOnline={true} mockPlayerCount={42} mockSlides={[]} />);

    expect(screen.getByRole('heading', { name: /CrystalTides\s*SMP/ })).toBeInTheDocument();
    expect(screen.getByText('mc.crystaltidessmp.net')).toBeInTheDocument();
    expect(screen.getByText(/42 Jugadores Online/i)).toBeInTheDocument();

    const launcherLink = screen.getByRole('link', { name: /launcher oficial/i });
    expect(launcherLink).toHaveAttribute('href', '/launcher');
  });

  it('asks the API for the live status and shows its players', async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      Response.json({
        online: true,
        motd: '',
        version: '',
        players: { online: 7, max: 50, sample: [] },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    renderWithProviders(<Hero mockSlides={[]} />);

    expect(await screen.findByText(/7 Jugadores Online/i)).toBeInTheDocument();
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      `${API_URL}/server/status/live`,
    ]);
  });

  it('copies server IP to clipboard on copy button click', () => {
    renderWithProviders(<Hero mockIsOnline={true} mockPlayerCount={10} mockSlides={[]} />);

    const copyBtn = screen.getByRole('button', { name: /copiar ip/i });
    fireEvent.click(copyBtn);

    expect(mockWriteText).toHaveBeenCalledWith('mc.crystaltidessmp.net');
  });

  it('shows an error instead of success when the clipboard is unavailable', async () => {
    mockWriteText.mockRejectedValueOnce(new Error('Permission denied'));
    renderWithProviders(<Hero mockIsOnline mockPlayerCount={10} mockSlides={[]} />);
    fireEvent.click(screen.getByRole('button', { name: /copiar ip/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/no se pudo copiar/i);
    expect(screen.getByRole('button', { name: /copiar ip/i })).toBeInTheDocument();
  });

  it('renders offline status correctly when mockIsOnline is false', () => {
    renderWithProviders(<Hero mockIsOnline={false} mockPlayerCount={0} mockSlides={[]} />);

    expect(screen.getByText(/desconectado/i)).toBeInTheDocument();
  });

  it('opens the instructions from the main button', async () => {
    renderWithProviders(<Hero mockIsOnline mockPlayerCount={5} mockSlides={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cómo jugar' }));
    expect(await screen.findByText('Cómo unirte a CrystalTides SMP')).toBeInTheDocument();
  });

  it('renders external and internal navigation links', () => {
    renderWithProviders(<Hero mockIsOnline={true} mockPlayerCount={5} mockSlides={[]} />);

    const kofiLink = screen.getByRole('link', { name: /ko-fi/i });
    expect(kofiLink).toHaveAttribute('href', 'https://ko-fi.com/ultraxn');

    expect(screen.getByRole('link', { name: 'Discord' })).toHaveAttribute(
      'href',
      'https://discord.com/invite/TDmwYNnvyT',
    );
  });
});
