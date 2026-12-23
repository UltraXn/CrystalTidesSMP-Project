import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import type { Session, User } from '@supabase/supabase-js';
import { AuthProvider, useAuth } from '../../context/AuthContext';
import {
  useAdminDonations,
  useSiteSettings,
  useUpdateUserRole,
  useUsers,
} from '../../hooks/useAdminData';
import { hasAdminSession, rememberAdminSession } from '../../services/adminAuth';
import { ApiError } from '../../services/apiError';
import { createAppQueryClient } from '../../services/queryClient';

type AuthListener = (event: string, session: Session | null) => void;

const auth = vi.hoisted(() => ({
  session: null as unknown,
  listener: (() => {}) as (event: string, session: never) => void,
  role: 'admin',
  signOut: vi.fn(async () => ({ error: null })),
}));

vi.mock('../../services/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: auth.session } }),
      getUser: async () => ({
        data: { user: (auth.session as { user: unknown } | null)?.user ?? null },
      }),
      signOut: () => auth.signOut(),
      onAuthStateChange: (listener: typeof auth.listener) => {
        auth.listener = listener;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
    from: () => ({
      select: () => ({
        eq: (_column: string, id: string) => ({
          maybeSingle: async () => ({
            data: { id, role: auth.role, username: `profile-of-${id}` },
            error: null,
          }),
        }),
      }),
    }),
  },
}));

const sessionOf = (id: string, token = `token-${id}`) =>
  ({ access_token: token, user: { id } as User }) as Session;

const emit = async (event: string, session: Session | null) => {
  auth.session = session;
  await act(async () => {
    (auth.listener as unknown as AuthListener)(event, session);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

const userRow = (owner: string) => ({
  id: `row-${owner}`,
  email: `private-of-${owner}@example.test`,
  username: owner,
  role: 'user',
  medals: [],
  discord: null,
  twitch: null,
  created_at: '2026-01-01T00:00:00Z',
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const denial = (code: string, status = 403) =>
  json({ success: false, error: { code, message: code } }, status);

/** Answers by path; each test replaces the ones it needs. */
let routes: Record<string, (token: string) => Response | Promise<Response>>;
const calls: string[] = [];

function Panel() {
  const { user, profile } = useAuth();
  const users = useUsers('');
  const donations = useAdminDonations(1, 10, '');
  const settings = useSiteSettings();
  const role = useUpdateUserRole();
  const error = users.error instanceof ApiError ? users.error.code : 'none';
  return (
    <div>
      <p>user: {user?.id ?? 'nobody'}</p>
      <p>profile: {profile?.username ?? 'none'}</p>
      <p>users: {users.data?.map((row) => row.email).join() ?? 'empty'}</p>
      <p>donations: {donations.data?.owner ?? 'empty'}</p>
      <p>settings: {settings.data?.theme ?? 'empty'}</p>
      <p>error: {error}</p>
      <button type="button" onClick={() => role.mutate({ userId: 'x', role: 'helper' })}>
        change role
      </button>
    </div>
  );
}

let queryClient: QueryClient;
const cachedText = () =>
  JSON.stringify(
    queryClient
      .getQueryCache()
      .getAll()
      .map((query) => [query.queryKey, query.state.data]),
  );

async function openPanelAs(id: string) {
  auth.session = sessionOf(id);
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Panel />
      </AuthProvider>
    </QueryClientProvider>,
  );
  await screen.findByText(`user: ${id}`);
}

const refetchUsers = () =>
  act(async () => {
    await queryClient.refetchQueries({ queryKey: ['admin', 'users'] });
  });

beforeEach(() => {
  localStorage.clear();
  auth.session = null;
  auth.role = 'admin';
  auth.signOut.mockReset().mockResolvedValue({ error: null });
  calls.length = 0;
  queryClient = createAppQueryClient();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const ownerOf = (token: string) => token.replace('Bearer token-', '').replace('-renewed', '');
  routes = {
    '/users': (token) => json({ success: true, data: [userRow(ownerOf(token))] }),
    '/donations': (token) => json({ data: [], owner: ownerOf(token) }),
    '/settings': () => json({ theme: 'winter' }),
    '/users/x/role': () => denial('2FA_REQUIRED'),
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = new URL(url, 'http://localhost').pathname.replace(/^.*\/api/, '');
    calls.push(path);
    return routes[path]((init?.headers as Record<string, string>)?.Authorization ?? '');
  });
});

describe('cache of private data between accounts', () => {
  it('lateResponseAfterSignOutIsDiscarded', async () => {
    let answerA: (response: Response) => void = () => {};
    const usersOfB = routes['/users'];
    routes['/users'] = (token) =>
      token.endsWith('-a')
        ? new Promise<Response>((resolve) => {
            answerA = resolve;
          })
        : usersOfB(token);
    await openPanelAs('a');
    await waitFor(() => expect(calls).toContain('/users'));

    await emit('SIGNED_OUT', null);
    await emit('SIGNED_IN', sessionOf('b'));
    await screen.findByText('users: private-of-b@example.test');
    await act(async () => {
      answerA(json({ success: true, data: [userRow('a')] }));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    expect(screen.getByText('users: private-of-b@example.test')).toBeInTheDocument();
    expect(cachedText()).not.toContain('private-of-a');
  });

  it('shows nothing of A while the data of B loads, not even as a previous page', async () => {
    await openPanelAs('a');
    await screen.findByText('donations: a');
    await screen.findByText('users: private-of-a@example.test');
    routes['/donations'] = () => new Promise<Response>(() => {});
    routes['/users'] = () => new Promise<Response>(() => {});

    await emit('SIGNED_IN', sessionOf('b'));

    expect(screen.getByText('user: b')).toBeInTheDocument();
    expect(screen.getByText('users: empty')).toBeInTheDocument();
    expect(screen.getByText('donations: empty')).toBeInTheDocument();
    expect(cachedText()).not.toContain('private-of-a');
    expect(await screen.findByText('profile: profile-of-b')).toBeInTheDocument();
  });

  it('keeps the cache when the same user focuses the tab or gets a new token', async () => {
    await openPanelAs('a');
    await screen.findByText('users: private-of-a@example.test');
    const before = calls.filter((path) => path === '/users').length;

    await emit('SIGNED_IN', sessionOf('a'));
    await emit('TOKEN_REFRESHED', sessionOf('a', 'token-a-renewed'));

    expect(screen.getByText('users: private-of-a@example.test')).toBeInTheDocument();
    expect(calls.filter((path) => path === '/users')).toHaveLength(before);
  });

  it('sends no private request without a session', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Panel />
        </AuthProvider>
      </QueryClientProvider>,
    );
    await screen.findByText('settings: winter');

    expect(calls).toEqual(['/settings']);
  });
});

describe('signing out', () => {
  function SignOut() {
    const { logout } = useAuth();
    return (
      <button type="button" onClick={() => void logout()}>
        sign out
      </button>
    );
  }
  const signOutAs = async (role: string) => {
    auth.role = role;
    auth.session = sessionOf('a');
    routes['/auth/2fa/logout'] = () => json({ success: true, data: null });
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SignOut />
        </AuthProvider>
      </QueryClientProvider>,
    );
    const button = await screen.findByText('sign out');
    await act(async () => button.click());
    await waitFor(() => expect(auth.signOut).toHaveBeenCalledOnce());
  };

  it('removes the cookie of the second factor before the session closes', async () => {
    auth.signOut.mockImplementation(async () => {
      calls.push('supabase sign out');
      return { error: null };
    });

    await signOutAs('helper');

    expect(calls).toEqual(['/auth/2fa/logout', 'supabase sign out']);
  });

  it('also removes it for someone who verified and then lost the role, even after a reload', async () => {
    rememberAdminSession();

    await signOutAs('user');

    expect(calls).toEqual(['/auth/2fa/logout']);
    expect(hasAdminSession()).toBe(false);
  });

  it('sends nothing else for a player', async () => {
    await signOutAs('user');

    expect(calls).toEqual([]);
  });
});

describe('losing access while the panel is open', () => {
  const openLoadedPanel = async () => {
    await openPanelAs('a');
    await screen.findByText('users: private-of-a@example.test');
    await screen.findByText('donations: a');
    await screen.findByText('settings: winter');
    calls.length = 0;
  };

  it.each([
    ['401', () => denial('AUTH_ERROR', 401), 'AUTH_ERROR'],
    ['2FA_REQUIRED', () => denial('2FA_REQUIRED'), '2FA_REQUIRED'],
    [
      'the role check',
      () => json({ error: 'Insufficent permissions' }, 403),
      'INSUFFICIENT_PERMISSIONS',
    ],
  ])('empties the panel after %s, once and without refetching', async (_case, response, code) => {
    await openLoadedPanel();
    routes['/users'] = response;

    await refetchUsers();

    await screen.findByText(`error: ${code}`);
    expect(screen.getByText('users: empty')).toBeInTheDocument();
    expect(screen.getByText('donations: empty')).toBeInTheDocument();
    expect(screen.getByText('settings: winter')).toBeInTheDocument();
    expect(calls).toEqual(['/users']);
  });

  it('also empties it when an action finds the second factor expired', async () => {
    await openLoadedPanel();

    await act(async () => screen.getByText('change role').click());
    await screen.findByText('users: empty');
    expect(calls).toEqual(['/users/x/role']);
  });

  it('discards what was still loading when the access was lost', async () => {
    await openLoadedPanel();
    let answerLate: (response: Response) => void = () => {};
    routes['/donations'] = () =>
      new Promise<Response>((resolve) => {
        answerLate = resolve;
      });
    routes['/users'] = () => denial('2FA_REQUIRED');

    void queryClient.refetchQueries({ queryKey: ['admin', 'donations'] });
    await waitFor(() => expect(calls).toContain('/donations'));
    await refetchUsers();
    await act(async () => {
      answerLate(json({ data: [], owner: 'late-donations' }));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    expect(screen.getByText('donations: empty')).toBeInTheDocument();
    expect(cachedText()).not.toContain('late-donations');
  });

  it.each([
    ['503', () => denial('AUTH_UNEXPECTED', 503)],
    ['no network', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['a refusal by rank', () => denial('FORBIDDEN')],
  ])('keeps everything after %s', async (_case, response) => {
    await openLoadedPanel();
    queryClient.setDefaultOptions({ queries: { retry: false } });
    routes['/users'] = response;

    await refetchUsers();

    expect(screen.getByText('users: private-of-a@example.test')).toBeInTheDocument();
    expect(screen.getByText('donations: a')).toBeInTheDocument();
  });

  it('does not treat a section the role never had as a loss', async () => {
    routes['/users'] = () => json({ error: 'Insufficent permissions' }, 403);
    await openPanelAs('a');

    await screen.findByText('error: INSUFFICIENT_PERMISSIONS');
    expect(await screen.findByText('donations: a')).toBeInTheDocument();
  });
});
