import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import Navbar from '@/components/Layout/Navbar';
import { renderWithProviders } from '@/utils/test-utils';

vi.mock('framer-motion', () => {
  const Component = ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => (
    <div {...props}>{children}</div>
  );
  return {
    m: {
      img: Component,
      div: Component,
      button: Component,
    },
    motion: {
      img: Component,
      div: Component,
      button: Component,
    },
    AnimatePresence: ({ children }: React.PropsWithChildren<Record<string, unknown>>) => (
      <>{children}</>
    ),
  };
});

describe('Navbar', () => {
  it('renders logo, brand name, and desktop navigation routes', () => {
    renderWithProviders(<Navbar />);

    expect(screen.getByRole('link', { name: /crystaltides smp inicio/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /launcher/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /reglas/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /donadores/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /noticias/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /soporte/i })).toBeInTheDocument();
  });

  it('renders login link and no admin shortcut when unauthenticated', () => {
    renderWithProviders(<Navbar />);

    const loginBtn = screen.getByRole('link', { name: /ingresar|navbar\.login|login/i });
    expect(loginBtn).toBeInTheDocument();
    expect(loginBtn).toHaveAttribute('href', '/login');
    expect(screen.queryByRole('link', { name: /panel admin/i })).not.toBeInTheDocument();
  });

  it('renders admin shortcut shield button when authenticated user has staff privileges', () => {
    renderWithProviders(<Navbar />, {
      auth: {
        user: {
          id: 'admin-1',
          user_metadata: { username: 'UltraXn' },
        } as unknown as import('@supabase/supabase-js').User,
        profile: {
          id: 'admin-1',
          role: 'neroferno',
          username: 'UltraXn',
          avatar_url: null,
          medals: [],
          reputation: 100,
        },
      },
    });

    const adminShortcut = screen.getByRole('link', { name: /panel admin/i });
    expect(adminShortcut).toBeInTheDocument();
    expect(adminShortcut).toHaveAttribute('href', '/admin');
  });

  it('opens the "Más" menu with the links that do not fit and closes it with Escape', () => {
    renderWithProviders(<Navbar />);

    const trigger = screen.getByRole('button', { name: /^(más|navbar\.more)$/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(document.querySelectorAll('#navbar-more a')).toHaveLength(6);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.querySelector('#navbar-more')).toBeNull();
    expect(trigger).toHaveFocus();
  });
});
