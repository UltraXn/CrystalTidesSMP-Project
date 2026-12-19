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
