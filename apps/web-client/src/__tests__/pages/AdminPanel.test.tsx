import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/utils/test-utils';
import type { AuthContextType } from '@/context/AuthContext';
import AdminPanel from '@/pages/AdminPanel';

const mockNavigate = vi.fn();
const mockChangeLanguage = vi.fn();
const mockUse2FAStatus = vi.fn();
const mockGetAdminToken = vi.fn();

vi.mock('react-router', async () => {
  const actual = await vi.importActual<typeof import('react-router')>('react-router');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) => fallback || key,
    i18n: {
      language: 'es',
      changeLanguage: mockChangeLanguage,
    },
  }),
}));

vi.mock('@/hooks/useAccountData', () => ({
  use2FAStatus: () => mockUse2FAStatus(),
}));

vi.mock('@/services/adminAuth', () => ({
  getAdminToken: () => mockGetAdminToken(),
}));

vi.mock('@/hooks/useScrollDirection', () => ({
  useScrollDirection: () => null,
}));

vi.mock('@/components/Admin/DashboardOverview', () => ({
  default: () => <div data-testid="dashboard-overview">Dashboard</div>,
}));
vi.mock('@/components/Admin/UsersManager', () => ({
  default: () => <div data-testid="users-manager">Users</div>,
}));
vi.mock('@/components/Admin/TicketsManager', () => ({
  default: () => <div data-testid="tickets-manager">Tickets</div>,
}));
vi.mock('@/components/Admin/AuditLog', () => ({
  default: () => <div data-testid="audit-log">Logs</div>,
}));
vi.mock('@/components/Admin/AdminNews', () => ({
  default: () => <div data-testid="admin-news">News</div>,
}));
vi.mock('@/components/Admin/SuggestionsManager', () => ({
  default: () => <div data-testid="suggestions-manager">Suggestions</div>,
}));
vi.mock('@/components/Admin/PollsManager', () => ({
  default: () => <div data-testid="polls-manager">Polls</div>,
}));
vi.mock('@/components/Admin/EventsManager', () => ({
  default: () => <div data-testid="events-manager">Events</div>,
}));
vi.mock('@/components/Admin/StaffHub/StaffWorkspace', () => ({
  default: () => <div data-testid="staff-workspace">StaffWorkspace</div>,
}));
vi.mock('@/components/Admin/SiteConfig', () => ({
  default: () => <div data-testid="site-config">SiteConfig</div>,
}));
vi.mock('@/components/Admin/DonationsManager', () => ({
  default: () => <div data-testid="donations-manager">Donations</div>,
}));
vi.mock('@/components/Admin/GamificationManager', () => ({
  default: () => <div data-testid="gamification-manager">Gamification</div>,
}));
vi.mock('@/components/Admin/StaffCardsManager', () => ({
  default: () => <div data-testid="staff-cards-manager">StaffCards</div>,
}));
vi.mock('@/components/Admin/AdminDocs', () => ({
  default: () => <div data-testid="admin-docs">AdminDocs</div>,
}));
vi.mock('@/components/Admin/WikiManager', () => ({
  default: () => <div data-testid="wiki-manager">WikiManager</div>,
}));
vi.mock('@/components/Admin/Config/LocationsManager', () => ({
  default: () => <div data-testid="locations-manager">Locations</div>,
}));
vi.mock('@/components/Admin/RoadmapAdminManager', () => ({
  default: () => <div data-testid="roadmap-manager">Roadmap</div>,
}));

vi.mock('@/components/Admin/Admin2FAModal', () => ({
  default: ({
    isOpen,
    onClose,
  }: {
    isOpen: boolean;
    onVerified: () => void;
    onClose: () => void;
  }) =>
    isOpen ? (
      <div role="dialog" aria-label="2FA Modal" data-testid="admin-2fa-modal">
        <button type="button" onClick={onClose}>
          Close 2FA
        </button>
      </div>
    ) : null,
}));

vi.mock('@/components/Admin/AdminMobileNavbar', () => ({
  default: ({
    sidebarOpen,
    setSidebarOpen,
  }: {
    activeTab: string;
    setActiveTab: (t: string) => void;
    sidebarOpen: boolean;
    setSidebarOpen: (o: boolean) => void;
  }) => (
    <button
      type="button"
      data-testid="mobile-menu-toggle"
      onClick={() => setSidebarOpen(!sidebarOpen)}
    >
      Toggle Drawer
    </button>
  ),
}));

describe('AdminPanel Page', () => {
  const adminUser = {
    id: 'admin-1',
    email: 'killu@crystaltides.net',
    user_metadata: {},
  } as unknown as AuthContextType['user'];

  const adminProfile = {
    id: 'admin-1',
    username: 'Killu',
    role: 'neroferno',
    full_name: 'Killu Admin',
  } as unknown as AuthContextType['profile'];

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1280,
    });
    mockUse2FAStatus.mockReturnValue({ data: { enabled: false } });
    mockGetAdminToken.mockReturnValue('valid-token');
  });

  it('renders loading view while auth state is loading', () => {
    renderWithProviders(<AdminPanel />, {
      auth: { loading: true, user: null, profile: null },
    });

    expect(screen.getByText('admin.loading_panel')).toBeInTheDocument();
  });

  it('renders access denied view for non-staff users and navigates home on click', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminPanel />, {
      auth: {
        loading: false,
        user: { email: 'player@crystaltides.net' } as unknown as AuthContextType['user'],
        profile: { id: 'user-1', username: 'Player', role: 'user' } as unknown as AuthContextType['profile'],
      },
    });

    expect(
      screen.getByRole('heading', { level: 1, name: 'admin.access_denied.title' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'admin.access_denied.back_home' }));
    expect(mockNavigate).toHaveBeenCalledWith('/');
  });

  it('renders single localized h1 header, active page nav, and ES/EN language switcher', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminPanel />, {
      auth: { loading: false, user: adminUser, profile: adminProfile },
    });

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent('Resumen General');
    expect(heading).not.toHaveTextContent('OVERVIEW');
    expect(screen.getByTestId('dashboard-overview')).toBeInTheDocument();

    const generalNav = screen.getByRole('button', { name: 'admin.tabs.general' });
    expect(generalNav).toHaveAttribute('aria-current', 'page');

    const esBtn = screen.getByRole('button', { name: 'Cambiar idioma a español' });
    const enBtn = screen.getByRole('button', { name: 'Cambiar idioma a inglés' });
    expect(esBtn).toHaveAttribute('aria-pressed', 'true');
    expect(enBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(enBtn);
    expect(mockChangeLanguage).toHaveBeenCalledWith('en');
  });

  it('shows super-admin tabs only to authorized roles and opens 2FA modal on button click', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminPanel />, {
      auth: { loading: false, user: adminUser, profile: adminProfile },
    });

    const settingsBtn = screen.getByRole('button', { name: 'admin.tabs.settings' });
    await user.click(settingsBtn);
    expect(screen.getByTestId('site-config')).toBeInTheDocument();

    const verify2faBtn = screen.getByRole('button', { name: 'Verificar 2FA' });
    await user.click(verify2faBtn);
    expect(screen.getByTestId('admin-2fa-modal')).toBeInTheDocument();
  });

  it('hides super-admin tabs for regular helper role', () => {
    renderWithProviders(<AdminPanel />, {
      auth: {
        loading: false,
        user: { email: 'helper@crystaltides.net' } as unknown as AuthContextType['user'],
        profile: {
          id: 'helper-1',
          username: 'Helper',
          role: 'helper',
        } as unknown as AuthContextType['profile'],
      },
    });

    expect(screen.queryByRole('button', { name: 'admin.tabs.settings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'admin.tabs.team' })).not.toBeInTheDocument();
  });

  it('toggles mobile drawer and closes on Escape key', async () => {
    const user = userEvent.setup();
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 375,
    });

    renderWithProviders(<AdminPanel />, {
      auth: { loading: false, user: adminUser, profile: adminProfile },
    });

    const aside = screen.getByLabelText('Navegación del panel');
    expect(aside).toHaveAttribute('aria-hidden', 'true');

    await user.click(screen.getByTestId('mobile-menu-toggle'));
    expect(aside).not.toHaveAttribute('aria-hidden');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(aside).toHaveAttribute('aria-hidden', 'true');
  });
});
