import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { MySqlContainer, type StartedMySqlContainer } from '@testcontainers/mysql';
import type mysql from 'mysql2/promise';
import { changeBalance } from '../../services/gachaBalanceService.js';
import { enqueueBatch } from '../../services/commandService.js';
import { rollGacha } from '../../services/gachaService.js';

let container: StartedMySqlContainer;
let db: mysql.Pool;
vi.mock('../../config/database.js', () => ({
  default: { getConnection: () => db.getConnection() },
}));
vi.mock('../../config/supabaseClient.js', () => ({
  default: {
    from: () => ({
      update: () => ({ eq: () => ({ error: null }) }),
      insert: () => ({ error: null }),
      select: () => ({
        eq: () => ({
          eq: () => ({ maybeSingle: () => ({ data: { claimed_at: new Date().toISOString() } }) }),
        }),
      }),
    }),
  },
}));
vi.mock('../../services/websocketService.js', () => ({ sendToAll: vi.fn() }));

beforeAll(async () => {
  container = await new MySqlContainer('mysql:8.0').withDatabase('gacha_test').start();
  // Get the public key from the trusted container, not over the DB connection.
  const key = await container.exec(['cat', '/var/lib/mysql/public_key.pem']);
  expect(key.exitCode).toBe(0);
  vi.stubEnv('MC_DB_HOST', container.getHost());
  vi.stubEnv('MC_DB_PORT', String(container.getPort()));
  vi.stubEnv('MC_DB_USER', container.getUsername());
  vi.stubEnv('MC_DB_PASSWORD', container.getUserPassword());
  vi.stubEnv('MC_DB_NAME', container.getDatabase());
  vi.stubEnv('MC_DB_SERVER_PUBLIC_KEY', key.output.replaceAll('\n', '\\n'));
  vi.stubEnv('MOCK_DATABASE', 'false');
  try {
    const actual = await vi.importActual<typeof import('../../config/database.js')>(
      '../../config/database.js',
    );
    db = actual.default;
  } finally {
    vi.unstubAllEnvs();
  }
  await db.query(
    'CREATE TABLE linked_accounts (web_user_id VARCHAR(64) PRIMARY KEY, gacha_balance INT NOT NULL, minecraft_uuid CHAR(36), unlocked_tiers TEXT) ENGINE=InnoDB',
  );
  await db.query('CREATE TABLE web_pending_commands (command VARCHAR(512) UNIQUE) ENGINE=InnoDB');
  await db.query(
    await readFile(
      new URL(
        '../../../../database/minecraft/migrations/20261218_gacha_roll_receipts.sql',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  await db.query(
    await readFile(
      new URL(
        '../../../../database/minecraft/migrations/20261218_gacha_reward_delivery.sql',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  // Pulling and booting the MySQL image takes far longer than the default hook timeout.
}, 180_000);

beforeEach(async () => {
  await db.query('DELETE FROM gacha_roll_receipts');
  await db.query('DELETE FROM gacha_reward_delivery');
  await db.query('DELETE FROM web_pending_commands');
  await db.query('DELETE FROM linked_accounts');
  await db.query("INSERT INTO linked_accounts (web_user_id, gacha_balance) VALUES ('demo', 10)");
});

it('replays the same result without charging or enqueueing again', async () => {
  const user = '60000000-0000-4000-8000-000000000001';
  const minecraftId = '60000000-0000-4000-8000-000000000003';
  const receipt = { actorId: user, requestId: '60000000-0000-4000-8000-000000000002' };
  await db.execute(
    'INSERT INTO linked_accounts (web_user_id, gacha_balance, minecraft_uuid) VALUES (?, 1000, ?)',
    [user, minecraftId],
  );
  const settled = await Promise.allSettled([
    rollGacha(receipt, user, 'bronze', 1, true, 'win', true),
    rollGacha(receipt, user, 'bronze', 1, true, 'win', true),
  ]);
  const fulfilled = settled.filter(
    (outcome): outcome is PromiseFulfilledResult<Awaited<ReturnType<typeof rollGacha>>> =>
      outcome.status === 'fulfilled',
  );
  expect(fulfilled.length).toBeGreaterThanOrEqual(1);
  for (const outcome of settled) {
    if (outcome.status === 'rejected') {
      expect((outcome.reason as Error).message).toBe('ROLL_IN_PROGRESS');
    }
  }
  const result = fulfilled[0].value;
  const replay = await rollGacha(receipt, user, 'bronze', 1, true, 'win', true);
  expect(replay).toEqual(result);
  expect(result.newBalance).toBeLessThan(1000);
  await expect(rollGacha(receipt, user, 'bronze', 2, true, 'win', true)).rejects.toThrow(
    'GACHA_REQUEST_CONFLICT',
  );
  expect(
    (
      await db.execute('SELECT gacha_balance FROM linked_accounts WHERE web_user_id = ?', [user])
    )[0],
  ).toEqual([{ gacha_balance: result.newBalance }]);
  expect(
    (
      await db.execute('SELECT payload FROM gacha_reward_delivery WHERE payload LIKE ?', [
        `%${minecraftId}%`,
      ])
    )[0],
  ).toHaveLength(1);
  expect((await db.query('SELECT * FROM web_pending_commands'))[0]).toEqual([]);
});

afterAll(async () => {
  await db?.end();
  await container?.stop();
}, 60_000);

it('rolls back the entire batch and serializes competing charges', async () => {
  const charge = (commands: string[]) =>
    changeBalance('demo', -7, (conn) => enqueueBatch(conn, commands));
  await expect(charge(['duplicate', 'duplicate'])).rejects.toMatchObject({ code: 'ER_DUP_ENTRY' });
  expect((await db.query('SELECT * FROM web_pending_commands'))[0]).toEqual([]);
  const results = await Promise.allSettled([charge(['a', 'b']), charge(['c', 'd'])]);
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  expect((await db.query('SELECT gacha_balance FROM linked_accounts'))[0]).toEqual([
    { gacha_balance: 3 },
  ]);
  expect((await db.query('SELECT * FROM web_pending_commands'))[0]).toHaveLength(2);
});
