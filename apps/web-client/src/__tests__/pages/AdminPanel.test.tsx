import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { PERMISSIONS, type Permission } from '@crystaltides/shared';
import type { User } from '@supabase/supabase-js';
import '@/i18n';
import { AuthContext, type AuthContextType } from '@/context/AuthContext';
import AdminPanel from '@/pages/AdminPanel';
import { createAppQueryClient } from '@/services/queryClient';
import { defaultMockAuth } from '@/utils/test-utils';

/** The whole panel against a fake API: what matters is what it asks for, and when. */

vi.mock('@/services/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { access_token: 'session-token' } } }),
    },
  },
}));

const MINUTE = 60_000;
const HELPER: Permission[] = ['panel.access', 'tickets.manage'];
/** The only requests allowed before the access is granted. */
const BEFORE_ACCESS = /^\/(?:admin\/access|auth\/2fa\/)/;
const PRIVATE = /^\/(?:users|logs|donations|tickets|server\/resources|staff|events)/;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const denial = (code: string, status = 403) =>
  json({ success: false, error: { code, message: code } }, status);
const granted = (role: string, permissions: readonly Permission[], minutes = 15) =>
  json({
    success: true,
    data: {
      role,
      permissions,
      mfaVerified: true,
      expiresAt: new Date(Date.now() + minutes * MINUTE).toISOString(),
    },
  });

type Answer = (init?: RequestInit) => Response | Promise<Response>;
let routes: Record<string, Answer>;
let calls: { path: string; credentials?: RequestCredentials }[];
const paths = () => calls.map(({ path }) => path);
let queryClient: QueryClient;

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1280 });
  calls = [];
  queryClient = createAppQueryClient();
  routes = {
    '/admin/access': () => granted('owner', PERMISSIONS),
    '/tickets/stats': () => json({ success: true, data: { open: 7, urgent: 2 } }),
    '/donations/stats': () =>
      json({ currentMonth: '41.50', percentChange: 5, count: 3, currency: 'USD' }),
    '/server/resources': () => json({ success: true, data: { cpu: null, memory: null } }),
    '/server/status/live': () => json({ online: true, players: { online: 3, max: 50 } }),
    '/server/staff': () => json({ success: true, data: { members: null } }),
    '/users': () => json({ success: true, data: [] }),
    '/settings': () => json({}),
    '/auth/2fa/status': () => json({ success: true, data: { enabled: false } }),
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = new URL(url, 'http://localhost').pathname.replace(/^.*\/api/, '');
    calls.push({ path, credentials: init?.credentials });
    return (routes[path] ?? (() => json({ error: `no route for ${path}` }, 404)))(init);
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const person = (id: string) => ({ id, email: `${id}@example.test`, user_metadata: {} }) as User;
const authOf = (auth: Partial<AuthContextType>): AuthContextType => ({
  ...defaultMockAuth,
  ...auth,
});

function Site({ auth }: Readonly<{ auth: AuthContextType }>) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route path="/admin" element={<AdminPanel />} />
            <Route path="/login" element={<p>login page</p>} />
            <Route path="/" element={<p>home page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>
  );
}

/** The profile of the browser says owner on purpose: only the server decides. */
const signedIn = (id = 'a', extra: Partial<AuthContextType> = {}) =>
  authOf({
    user: person(id),
    profile: { id, role: 'owner', username: `name-of-${id}`, avatar_url: null },
    ...extra,
  });
const openPanel = (auth: AuthContextType = signedIn()) => render(<Site auth={auth} />);

const navigation = () => screen.queryByLabelText('Navegación del panel');
const tab = (name: string) => within(navigation()!).queryByRole('button', { name });
const expectClosed = () => {
  expect(navigation()).not.toBeInTheDocument();
  expect(screen.queryByText('Tickets Pendientes')).not.toBeInTheDocument();
};

describe('before the access is granted', () => {
  it('waits for the session without asking for anything', () => {
    openPanel(authOf({ loading: true }));

    expect(screen.getByText('Cargando panel...')).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it('sends a visitor to sign in without asking for anything', async () => {
    openPanel(authOf({}));

    expect(await screen.findByText('login page')).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it('only asks for the access while it is being checked', async () => {
    routes['/admin/access'] = () => new Promise<Response>(() => {});
    openPanel();

    await waitFor(() => expect(paths()).toEqual(['/admin/access']));
    expectClosed();
  });

  it('refuses an account without permission, whatever its profile says', async () => {
    routes['/admin/access'] = () => denial('INSUFFICIENT_PERMISSIONS');
    openPanel();

    await userEvent.click(await screen.findByRole('button', { name: 'Volver al Inicio' }));

    expect(paths()).toEqual(['/admin/access']);
    expect(screen.getByText('home page')).toBeInTheDocument();
  });

  it('shows only the enrolment to whoever has no second factor', async () => {
    routes['/admin/access'] = () => denial('2FA_ENROLLMENT_REQUIRED');
    openPanel();

    expect(await screen.findByRole('button', { name: 'Configurar 2FA' })).toBeInTheDocument();
    expectClosed();
    expect(screen.queryByLabelText('Código de autenticación 2FA')).not.toBeInTheDocument();
    expect(paths().filter((path) => !BEFORE_ACCESS.test(path))).toEqual([]);
  });

  it('shows only the verification, and opens after the right code', async () => {
    let verified = false;
    routes['/admin/access'] = () =>
      verified ? granted('owner', PERMISSIONS) : denial('2FA_REQUIRED');
    routes['/auth/2fa/verify'] = () => {
      verified = true;
      return json({ success: true, data: { adminToken: 'not-kept-anywhere' } });
    };
    openPanel();

    const input = await screen.findByRole('textbox', { name: 'Código de autenticación 2FA' });
    expectClosed();
    expect(paths()).toEqual(['/admin/access']);

    await userEvent.type(input, '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Verificar Acceso' }));

    expect(await screen.findByText('Tickets Pendientes')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(paths().slice(0, 3)).toEqual(['/admin/access', '/auth/2fa/verify', '/admin/access']);
    expect(paths().filter((path) => path === '/admin/access')).toHaveLength(2);
  });

  it('stays closed after a wrong code', async () => {
    routes['/admin/access'] = () => denial('2FA_REQUIRED');
    routes['/auth/2fa/verify'] = () => denial('INVALID_TOKEN', 400);
    openPanel();

    await userEvent.type(
      await screen.findByRole('textbox', { name: 'Código de autenticación 2FA' }),
      '000000',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Verificar Acceso' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Código incorrecto');
    expectClosed();
    expect(paths().filter((path) => !BEFORE_ACCESS.test(path))).toEqual([]);
  });

  it('stays closed without network, and opens on a retry that works', async () => {
    routes['/admin/access'] = () => denial('AUTH_UNEXPECTED', 503);
    queryClient.setDefaultOptions({ queries: { retry: false } });
    openPanel();

    const retry = await screen.findByRole('button', { name: 'Reintentar' });
    expectClosed();
    expect(paths()).toEqual(['/admin/access']);

    routes['/admin/access'] = () => granted('owner', PERMISSIONS);
    await userEvent.click(retry);
    expect(await screen.findByText('Tickets Pendientes')).toBeInTheDocument();
  });

  it('offers to sign in again when the server no longer knows the session', async () => {
    const logout = vi.fn(async () => {});
    routes['/admin/access'] = () => denial('AUTH_ERROR', 401);
    openPanel(signedIn('a', { logout }));

    await userEvent.click(await screen.findByRole('button', { name: 'Iniciar sesión' }));

    expect(logout).toHaveBeenCalledOnce();
    expect(paths()).toEqual(['/admin/access']);
  });
});

describe('once it is granted', () => {
  it('opens at once after a reload, because the cookie travels with the question', async () => {
    openPanel();

    expect(await screen.findByText('Tickets Pendientes')).toBeInTheDocument();
    expect(calls[0]).toEqual({ path: '/admin/access', credentials: 'include' });
    expect(calls.filter(({ path }) => PRIVATE.test(path))).not.toHaveLength(0);
    for (const { path, credentials } of calls.filter((call) => PRIVATE.test(call.path))) {
      expect(credentials, path).toBe('include');
    }
  });

  it('shows an owner every tab', async () => {
    openPanel();
    await screen.findByText('Tickets Pendientes');

    for (const name of ['Config', 'Logs', 'Usuarios', 'Donaciones', 'Equipo', 'Tickets']) {
      expect(tab(name), name).toBeInTheDocument();
    }
    expect(await screen.findByText('Ingresos del Mes')).toBeInTheDocument();
  });

  it('shows a helper only its tabs, and never asks for the rest', async () => {
    routes['/admin/access'] = () => granted('helper', HELPER);
    openPanel();
    await screen.findByText('Tickets Pendientes');

    for (const name of ['General', 'Documentación', 'Staff Hub', 'Tickets']) {
      expect(tab(name), name).toBeInTheDocument();
    }
    for (const name of ['Config', 'Logs', 'Usuarios', 'Donaciones', 'Noticias', 'Equipo']) {
      expect(tab(name), name).not.toBeInTheDocument();
    }
    expect(screen.queryByText('Ingresos del Mes')).not.toBeInTheDocument();
    expect(paths().filter((path) => /^\/(?:donations|users|logs)/.test(path))).toEqual([]);
  });

  it('shares the allowed tabs with the mobile menu', async () => {
    window.innerWidth = 375;
    routes['/admin/access'] = () => granted('helper', HELPER);
    openPanel();

    const mobile = await screen.findByLabelText('Navegación móvil del panel de administración');
    expect(within(mobile).getByRole('button', { name: 'General' })).toBeInTheDocument();
    expect(within(mobile).queryByRole('button', { name: 'Config' })).not.toBeInTheDocument();
  });

  it('opens and closes the mobile drawer', async () => {
    window.innerWidth = 375;
    openPanel();
    const drawer = await screen.findByLabelText('Navegación del panel');
    expect(drawer).toHaveAttribute('aria-hidden', 'true');

    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú lateral' }));
    expect(drawer).not.toHaveAttribute('aria-hidden');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(drawer).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('losing the access while the panel is open', () => {
  const cachedText = () =>
    JSON.stringify(
      queryClient
        .getQueryCache()
        .getAll()
        .map((query) => query.state.data),
    );

  it('closes when the 15 minutes end, and forgets what it had loaded', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    openPanel();
    await screen.findByText('Tickets Pendientes');
    await waitFor(() => expect(cachedText()).toContain('"urgent":2'));

    routes['/admin/access'] = () => denial('2FA_REQUIRED');
    await act(() => vi.advanceTimersByTimeAsync(15 * MINUTE + 5_000));

    expect(
      await screen.findByRole('textbox', { name: 'Código de autenticación 2FA' }),
    ).toBeInTheDocument();
    expectClosed();
    expect(cachedText()).not.toContain('"urgent":2');
    calls = [];
    await act(() => vi.advanceTimersByTimeAsync(2 * MINUTE));
    expect(paths().filter((path) => PRIVATE.test(path))).toEqual([]);
  });

  it('closes, with a retry, if the end of the 15 minutes finds no network', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    queryClient.setDefaultOptions({ queries: { retry: false } });
    openPanel();
    await screen.findByText('Tickets Pendientes');

    routes['/admin/access'] = () => Promise.reject(new TypeError('Failed to fetch'));
    await act(() => vi.advanceTimersByTimeAsync(15 * MINUTE + 5_000));

    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expectClosed();
    expect(cachedText()).not.toContain('"urgent":2');
  });

  it('does not lock anybody out because of a wrong clock', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // The clock of this computer is 20 minutes ahead: the access looks expired already.
    routes['/admin/access'] = () => granted('owner', PERMISSIONS, -5);
    openPanel();

    expect(await screen.findByText('Tickets Pendientes')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(3 * MINUTE));
    expect(navigation()).toBeInTheDocument();
    expect(paths().filter((path) => path === '/admin/access').length).toBeLessThanOrEqual(5);
  });

  it('closes as soon as any private request finds the second factor expired', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    openPanel();
    await screen.findByText('Tickets Pendientes');

    routes['/tickets/stats'] = () => denial('2FA_REQUIRED');
    routes['/admin/access'] = () => denial('2FA_REQUIRED');
    await act(() => vi.advanceTimersByTimeAsync(31_000));

    expect(
      await screen.findByRole('textbox', { name: 'Código de autenticación 2FA' }),
    ).toBeInTheDocument();
    expectClosed();
  });

  it('asks again who it is when a section it could read is refused', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    openPanel();
    await screen.findByText('Ingresos del Mes');

    routes['/donations/stats'] = () => denial('INSUFFICIENT_PERMISSIONS');
    routes['/admin/access'] = () => granted('helper', HELPER);
    await act(() => vi.advanceTimersByTimeAsync(61_000));

    await waitFor(() => expect(tab('Usuarios')).not.toBeInTheDocument());
    expect(tab('Tickets')).toBeInTheDocument();
    expect(screen.queryByText('Ingresos del Mes')).not.toBeInTheDocument();
  });

  it('hides the panel of A while the access of B is checked', async () => {
    const view = openPanel(signedIn('a'));
    await screen.findByText('Tickets Pendientes');

    routes['/admin/access'] = () => new Promise<Response>(() => {});
    view.rerender(<Site auth={signedIn('b')} />);

    expectClosed();
    await waitFor(() => expect(paths().filter((path) => path === '/admin/access')).toHaveLength(2));
    expectClosed();
  });

  it('hides it when the session closes', async () => {
    const view = openPanel();
    await screen.findByText('Tickets Pendientes');

    view.rerender(<Site auth={authOf({})} />);

    expect(await screen.findByText('login page')).toBeInTheDocument();
    expectClosed();
  });
});
