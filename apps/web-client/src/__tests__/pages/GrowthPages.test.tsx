import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/utils/test-utils';
import HowToPlayModal from '@/components/Hero/HowToPlayModal';
import Vote from '@/pages/Vote';
import Rankings from '@/pages/Rankings';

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

    expect(screen.getByText('Minecraft-MP')).toBeInTheDocument();
    expect(screen.getByText('PlanetMinecraft')).toBeInTheDocument();
    expect(screen.getByText('NameMC')).toBeInTheDocument();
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
