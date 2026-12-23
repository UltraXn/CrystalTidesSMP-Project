import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchStaffPresence, statusOf, toStatusByNick } from '@/services/staffPresence';

const read = (body: unknown) => {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body)));
  return fetchStaffPresence(new AbortController().signal);
};

afterEach(() => vi.unstubAllGlobals());

describe('staff presence', () => {
  it.each([
    ['without a source', null],
    ['with nobody connected', []],
  ])('reads the answer %s', async (_case, members) => {
    await expect(read({ success: true, data: { members } })).resolves.toEqual({ members });
  });

  it.each([[[]], [{ success: true, data: {} }]])('refuses %j', async (body) => {
    await expect(read(body)).rejects.toThrow();
  });

  it('calls nobody offline when nothing measures it', () => {
    expect(statusOf(toStatusByNick({ members: null }), 'Nero')).toBeNull();
    expect(statusOf(toStatusByNick(), 'Nero')).toBeNull();
    expect(statusOf(toStatusByNick({ members: [] }), 'Nero')).toEqual({
      mc: 'offline',
      discord: 'offline',
    });
  });
});
