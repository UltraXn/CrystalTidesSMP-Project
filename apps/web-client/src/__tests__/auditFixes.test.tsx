import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, renderHook, act, waitFor, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { useForumThread } from '@/hooks/useForumThread';
import { useUnlinkAccount } from '@/hooks/useAccountData';
import PublicProfile from '@/pages/PublicProfile';
import { exchangeMicrosoftAuthCode, startMicrosoftSignIn } from '@/services/microsoftAuthWeb';
import { supabase } from '@/services/supabaseClient';

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'viewer-1' },
    profile: { id: 'viewer-1', role: 'user', username: 'Viewer' },
  }),
}));

vi.mock('@/hooks/useAdminAccess', () => ({
  useStaffPermission: () => true,
}));

vi.mock('@/components/User/SkinViewer', () => ({
  default: () => <div data-testid="skin-viewer" />,
}));

vi.mock('@/components/User/ProfileWall', () => ({
  default: () => <div data-testid="profile-wall" />,
}));

const createWrapper = (initialRoute: string, routePattern: string) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialRoute]}>
        <Routes>
          <Route path={routePattern} element={children} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('Audit regression fixes (web-client)', () => {
  beforeEach(() => {
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValue({
      data: { session: { access_token: 'tok-123' } },
      error: null,
    } as never);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('useForumThread sends exact mutation payloads and reflects edit, pin, lock, and last-comment delete', async () => {
    const calls: Array<{ url: string; method: string; auth: string | null; body: unknown }> = [];
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';
      const headers = new Headers(init?.headers);
      calls.push({
        url,
        method,
        auth: headers.get('Authorization'),
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });

      if (method === 'GET' && url.endsWith('/forum/thread/10')) {
        return Response.json({
          id: 10,
          title: 'Original Title',
          content: 'Original Content',
          pinned: false,
          locked: false,
          author_id: 'viewer-1',
          author_name: 'Viewer',
          created_at: '2026-12-20T00:00:00Z',
        });
      }
      if (method === 'GET' && url.endsWith('/forum/thread/10/posts')) {
        return Response.json([
          {
            id: 99,
            content: 'Only comment',
            author_id: 'viewer-1',
            author_name: 'Viewer',
            created_at: '2026-12-20T00:01:00Z',
          },
        ]);
      }
      return Response.json({ success: true });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useForumThread(), {
      wrapper: createWrapper('/forum/topic/10', '/forum/:type/:id'),
    });

    await waitFor(() => expect(result.current.thread?.title).toBe('Original Title'));
    expect(result.current.comments).toHaveLength(1);

    // 1. Edit thread
    act(() => {
      result.current.startEditThread();
      result.current.setEditThreadData({ title: 'Updated Title', content: 'Updated Body' });
    });
    await act(async () => {
      await result.current.handleUpdateThread();
    });
    expect(result.current.thread?.title).toBe('Updated Title');
    expect(result.current.thread?.content).toBe('Updated Body');

    // 2. Toggle pin
    await act(async () => {
      await result.current.togglePin();
    });
    expect(result.current.thread?.pinned).toBe(true);

    // 3. Toggle lock
    await act(async () => {
      await result.current.toggleLock();
    });
    expect(result.current.thread?.locked).toBe(true);

    // 4. Delete the only comment -> stays empty instead of resurrecting
    act(() => {
      result.current.handleDeletePost(99);
    });
    await act(async () => {
      await result.current.executeDelete();
    });
    expect(result.current.comments).toHaveLength(0);

    const mutations = calls.filter((c) => c.method !== 'GET');
    expect(mutations).toEqual([
      {
        url: expect.stringMatching(/\/forum\/thread\/10$/),
        method: 'PUT',
        auth: 'Bearer tok-123',
        body: { title: 'Updated Title', content: 'Updated Body' },
      },
      {
        url: expect.stringMatching(/\/forum\/thread\/10$/),
        method: 'PUT',
        auth: 'Bearer tok-123',
        body: { pinned: true },
      },
      {
        url: expect.stringMatching(/\/forum\/thread\/10$/),
        method: 'PUT',
        auth: 'Bearer tok-123',
        body: { locked: true },
      },
      {
        url: expect.stringMatching(/\/forum\/posts\/99$/),
        method: 'DELETE',
        auth: 'Bearer tok-123',
        body: null,
      },
    ]);
  });

  it('PublicProfile updates displayed reputation when backend returns standard sendSuccess envelope', async () => {
    const karmaCalls: Array<{ url: string; method: string; auth: string | null }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        const method = init?.method ?? 'GET';
        if (method === 'GET' && url.includes('/users/profile/Steve')) {
          return Response.json({
            success: true,
            data: {
              id: 'profile-steve',
              username: 'Steve',
              role: 'user',
              reputation: 10,
              public_stats: false,
              medals: [],
            },
          });
        }
        if (method === 'POST' && url.includes('/users/profile-steve/karma')) {
          const headers = new Headers(init?.headers);
          karmaCalls.push({ url, method, auth: headers.get('Authorization') });
          return Response.json({
            success: true,
            data: { newReputation: 11 },
            message: 'Karma dado exitosamente',
          });
        }
        return Response.json({ success: true, data: {} });
      }),
    );

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/u/Steve']}>
          <Routes>
            <Route path="/u/:username" element={<PublicProfile />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByText('10')).toBeInTheDocument());
    const user = userEvent.setup();
    const karmaBtn = screen.getByRole('button', { name: /karma/i });
    await user.click(karmaBtn);

    await waitFor(() => expect(screen.getByText('11')).toBeInTheDocument());
    expect(karmaCalls).toHaveLength(1);
    expect(karmaCalls[0].auth).toBe('Bearer tok-123');
  });

  it('useUnlinkAccount does not wipe Supabase metadata when backend unlink fails', async () => {
    const updateUserSpy = vi
      .spyOn(supabase.auth, 'updateUser')
      .mockResolvedValue({ data: { user: null }, error: null } as never);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Internal Server Error', { status: 500 })),
    );

    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useUnlinkAccount(), { wrapper });

    await expect(
      result.current.mutateAsync({ target: 'minecraft' }),
    ).rejects.toThrow('Failed to unlink Minecraft account');
    expect(updateUserSpy).not.toHaveBeenCalled();
  });

  it('exchangeMicrosoftAuthCode calls API and handles non-JSON 502 without SyntaxError, and fails fast without session', async () => {
    const fetchMock = vi.fn(
      async () => new Response('<html>502 Bad Gateway</html>', { status: 502 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(exchangeMicrosoftAuthCode('code-1', 'verifier-1')).rejects.toThrow(
      'Error al completar la autenticación con Microsoft',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Without session: never calls fetch
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValueOnce({
      data: { session: null },
      error: null,
    } as never);
    await expect(exchangeMicrosoftAuthCode('code-1', 'verifier-1')).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('startMicrosoftSignIn closes the popup if redirect or crypto.subtle.digest fails', async () => {
    const popup = {
      close: vi.fn(),
      location: {
        replace: vi.fn(() => {
          throw new Error('blocked');
        }),
      },
    };
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);

    await expect(startMicrosoftSignIn()).rejects.toThrow('blocked');
    expect(popup.close).toHaveBeenCalledTimes(1);

    // crypto.subtle.digest failure also closes popup
    const popup2 = { close: vi.fn(), location: { replace: vi.fn() } };
    vi.spyOn(window, 'open').mockReturnValue(popup2 as unknown as Window);
    vi.spyOn(crypto.subtle, 'digest').mockRejectedValueOnce(new Error('insecure context'));

    await expect(startMicrosoftSignIn()).rejects.toThrow('insecure context');
    expect(popup2.close).toHaveBeenCalledTimes(1);
    expect(popup2.location.replace).not.toHaveBeenCalled();
  });
});
