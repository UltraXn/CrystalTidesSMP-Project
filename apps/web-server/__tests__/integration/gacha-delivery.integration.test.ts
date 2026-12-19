import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { MySqlContainer, type StartedMySqlContainer } from '@testcontainers/mysql';
import type mysql from 'mysql2/promise';
import { changeBalance } from '../../services/gachaBalanceService.js';
import { enqueueBatch } from '../../services/commandService.js';

let container: StartedMySqlContainer;
let db: mysql.Pool;
vi.mock('../../config/database.js', () => ({
  default: { getConnection: () => db.getConnection() },
}));
vi.mock('../../config/supabaseClient.js', () => ({
  default: { from: () => ({ update: () => ({ eq: () => ({ error: null }) }) }) },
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
    'CREATE TABLE linked_accounts (web_user_id VARCHAR(64) PRIMARY KEY, gacha_balance INT NOT NULL) ENGINE=InnoDB',
  );
  await db.query('CREATE TABLE web_pending_commands (command VARCHAR(100) UNIQUE) ENGINE=InnoDB');
  await db.query("INSERT INTO linked_accounts VALUES ('demo', 10)");
  // Pulling and booting the MySQL image takes far longer than the default hook timeout.
}, 180_000);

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
