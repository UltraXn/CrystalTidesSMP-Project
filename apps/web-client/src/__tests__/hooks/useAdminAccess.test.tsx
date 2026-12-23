import { beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import { useStaffPermission } from '@/hooks/useAdminAccess';
import { renderHookWithProviders } from '@/utils/test-utils';
import type { AuthContextType } from '@/context/AuthContext';

vi.mock('@/services/supabaseClient', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { access_token: 'token' } } }) },
  },
}));

const fetchMock = vi.fn<typeof fetch>();
const authAs = (role: string) =>
  ({ user: { id: 'a' }, profile: { role } }) as unknown as Partial<AuthContextType>;
const answer = (permissions: string[]) =>
  new Response(
    JSON.stringify({
      success: true,
      data: { role: 'mod', permissions, mfaVerified: true, expiresAt: '2100-01-01T00:00:00Z' },
    }),
  );

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('useStaffPermission, on a public page', () => {
  it.each(['user', 'donor', 'founder', 'killu'])('never asks anything for a %s', async (role) => {
    const { result } = renderHookWithProviders(() => useStaffPermission('moderation.manage'), {
      auth: authAs(role),
    });
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(result.current).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('allows what the server grants, and only that', async () => {
    fetchMock.mockImplementation(async () => answer(['panel.access', 'moderation.manage']));
    const { result } = renderHookWithProviders(
      () => [useStaffPermission('moderation.manage'), useStaffPermission('settings.write')],
      { auth: authAs('moderator') },
    );

    await waitFor(() => expect(result.current).toEqual([true, false]));
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('allows nothing before the second factor', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ success: false, error: { code: '2FA_REQUIRED', message: 'x' } }),
        { status: 403 },
      ),
    );
    const { result } = renderHookWithProviders(() => useStaffPermission('moderation.manage'), {
      auth: authAs('owner'),
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    expect(result.current).toBe(false);
  });
});
