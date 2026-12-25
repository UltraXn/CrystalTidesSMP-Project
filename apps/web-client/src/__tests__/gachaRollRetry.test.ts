import { afterEach, expect, it, vi } from 'vitest';
import { postRollRequest } from '../pages/Gacha/gachaGameUtils';

afterEach(() => {
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

it('keeps the request ID after an ambiguous response and replaces it after success', async () => {
  const reply = () => Response.json({ success: true, data: { results: [] } });
  const fetchMock = vi
    .fn()
    .mockRejectedValueOnce(new Error('first response lost'))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockImplementation(async () => reply());
  vi.stubGlobal('fetch', fetchMock);
  const userId = '60000000-0000-4000-8000-000000000001';
  const roll = () =>
    postRollRequest(
      userId,
      'bronze',
      1,
      { testForceResult: 'random', forceDeduction: false },
      false,
    );

  await expect(roll()).rejects.toThrow();
  await expect(roll()).resolves.toMatchObject({ success: true });
  await expect(roll()).resolves.toMatchObject({ success: true });
  const requestIds = fetchMock.mock.calls.map(([, request]) => JSON.parse(request.body).requestId);
  expect(requestIds.slice(0, 3)).toEqual(Array(3).fill(requestIds[0]));
  expect(requestIds[3]).not.toBe(requestIds[0]);
});

it.each([
  ['INSUFFICIENT_BALANCE', 400, false],
  ['ROLL_IN_PROGRESS', 409, true],
  ['TIER_LOCKED', 403, false],
  ['GACHA_REQUEST_CONFLICT', 409, false],
] as const)(
  'reads nested error %s and handles the pending request',
  async (code, status, keepPending) => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ success: false, error: { code } }, { status }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      postRollRequest(
        'player',
        'bronze',
        1,
        { testForceResult: 'random', forceDeduction: false },
        false,
      ),
    ).rejects.toThrow(code);
    expect(sessionStorage.length).toBe(keepPending ? 1 : 0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  },
);
