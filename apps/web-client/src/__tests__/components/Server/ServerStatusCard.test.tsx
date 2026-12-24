import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import ServerStatusCard, { ServerStatusData } from '@/components/Server/ServerStatusCard';
import { renderWithProviders } from '@/utils/test-utils';

vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));

vi.mock('framer-motion', () => {
  const Component = ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => (
    <div {...props}>{children}</div>
  );
  return {
    m: {
      div: Component,
    },
    motion: {
      div: Component,
    },
    AnimatePresence: ({ children }: React.PropsWithChildren<Record<string, unknown>>) => (
      <>{children}</>
    ),
  };
});

const mockOnlineStatus: ServerStatusData = {
  online: true,
  motd: 'Bienvenido a CrystalTides SMP',
  version: '1.21.1',
  players: {
    online: 42,
    max: 100,
    sample: [{ name: 'Steve', id: '1' }],
  },
  icon: '/images/server_icon.png',
};

const mockOfflineStatus: ServerStatusData = {
  online: false,
  motd: 'Servidor en mantenimiento',
  version: '1.21.1',
  players: {
    online: 0,
    max: 0,
    sample: [],
  },
  icon: '',
};

const writeTextMock = vi.fn().mockResolvedValue(undefined);

describe('ServerStatusCard', () => {
  beforeEach(() => {
    writeTextMock.mockClear();
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: writeTextMock,
      },
      writable: true,
      configurable: true,
    });
  });

  it('renders online server statistics with players, version, and motd', () => {
    renderWithProviders(
      <ServerStatusCard status={mockOnlineStatus} serverIp="mc.crystaltidessmp.net" />,
    );

    expect(screen.getByText('mc.crystaltidessmp.net')).toBeInTheDocument();
    expect(screen.getByText('Bienvenido a CrystalTides SMP')).toBeInTheDocument();
    expect(screen.getByText(/42/)).toBeInTheDocument();
    expect(screen.getByText(/100/)).toBeInTheDocument();
    expect(screen.getByText(/1.21.1/)).toBeInTheDocument();
  });

  it('renders offline indicator when server is offline or null', () => {
    renderWithProviders(<ServerStatusCard status={mockOfflineStatus} />);

    expect(screen.getByText('Servidor en mantenimiento')).toBeInTheDocument();
    expect(screen.getByText(/status\.offline|offline|desconectado/i)).toBeInTheDocument();
  });

  it('does not show the raw answer of a server that did not reply', () => {
    renderWithProviders(
      <ServerStatusCard
        status={{ ...mockOfflineStatus, motd: 'Server Unreachable', version: 'Unknown' }}
      />,
    );

    expect(screen.queryByText('Server Unreachable')).not.toBeInTheDocument();
    expect(screen.queryByText('Unknown')).not.toBeInTheDocument();
  });

  it('copies the server IP to clipboard on click', () => {
    renderWithProviders(
      <ServerStatusCard status={mockOnlineStatus} serverIp="mc.crystaltides.net" />,
    );

    const copyBtn = screen.getByRole('button', { name: /common\.copy|copiar|copy/i });
    fireEvent.click(copyBtn);

    expect(writeTextMock).toHaveBeenCalledWith('mc.crystaltides.net');
    expect(copyBtn).toHaveAccessibleName(/copied|copiado/i);
  });
});
