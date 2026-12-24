import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockQuery = vi.fn();

vi.mock('../config/database.js', () => ({
  default: { query: (...args: unknown[]) => mockQuery(...args) },
}));

import { clearBenchmarkCache, getPlayerStats } from '../services/playerStatsService.js';

const PLAYER = {
  uuid: '8667ba71-b85a-4004-af54-457a9734eed7',
  name: 'Steve',
  id: 7,
  registered: new Date('2026-01-01'),
};

let linkedAccountParams: unknown[][] = [];

/** Plan knows the player; `linkedAccounts` answers for the table of CrystalCore. */
const withLinkedAccounts = (linkedAccounts: () => unknown[]) =>
  mockQuery.mockImplementation(async (sql: string, params?: unknown[]) => {
    if (sql.includes('FROM plan_users WHERE name =')) return [[PLAYER]];
    if (sql.includes('FROM plan_kills WHERE killer_uuid')) return [[{ count: 3 }]];
    if (sql.includes('FROM linked_accounts')) {
      linkedAccountParams.push(params ?? []);
      return [linkedAccounts()];
    }
    return [[]];
  });

const NOT_MEASURED = {
  blocks_mined: null,
  blocks_placed: null,
  raw_blocks_mined: null,
  raw_blocks_placed: null,
};

describe('mined and placed blocks of a player', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    linkedAccountParams = [];
    clearBenchmarkCache();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('come from the account that CrystalCore stores', async () => {
    withLinkedAccounts(() => [{ blocks_mined: 1520, blocks_placed: 340 }]);

    expect(await getPlayerStats('Steve')).toMatchObject({
      blocks_mined: '1520',
      blocks_placed: '340',
      raw_blocks_mined: 1520,
      raw_blocks_placed: 340,
    });
  });

  it('keep a real zero, except for the placed ones: the plugin never saves that column', async () => {
    withLinkedAccounts(() => [{ blocks_mined: 0, blocks_placed: 0 }]);

    expect(await getPlayerStats('Steve')).toMatchObject({
      blocks_mined: '0',
      blocks_placed: null,
      raw_blocks_mined: 0,
      raw_blocks_placed: null,
    });
  });

  it.each([
    ['the player has no linked account', () => []],
    ['the old table has no such columns', () => [{ minecraft_uuid: PLAYER.uuid }]],
    ['the columns are empty', () => [{ blocks_mined: null, blocks_placed: null }]],
    [
      'the table does not exist',
      () => {
        throw new Error("Table 'linked_accounts' doesn't exist");
      },
    ],
  ])('are unknown when %s, and the rest of the stats survive', async (_case, linkedAccounts) => {
    withLinkedAccounts(linkedAccounts);

    expect(await getPlayerStats('Steve')).toMatchObject({
      ...NOT_MEASURED,
      username: 'Steve',
      kills: 3,
    });
    expect(linkedAccountParams).toEqual([[PLAYER.uuid]]);
  });
});
