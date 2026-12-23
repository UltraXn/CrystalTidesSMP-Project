import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchStaffPresence } from '@/services/staffPresence';

const read = (body: unknown) => {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body)));
  return fetchStaffPresence(new AbortController().signal);
};

afterEach(() => vi.unstubAllGlobals());

describe('fetchStaffPresence', () => {
  it.each([
    ['the contract without a source', { success: true, data: { members: null } }, null],
    ['the contract with nobody connected', { success: true, data: { members: [] } }, []],
    ['the fixed list of an older API', [], null],
  ])('reads %s', async (_case, body, members) => {
    await expect(read(body)).resolves.toEqual({ members });
  });

  it('refuses any other list', async () => {
    await expect(read(['error'])).rejects.toThrow();
  });
});
