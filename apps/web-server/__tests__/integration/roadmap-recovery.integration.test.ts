import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  MYSQL_MIGRATION,
  PG_MIGRATION,
  RoadmapMySql,
  RoadmapPostgres,
} from './roadmapDatabases.js';
import {
  completeSql,
  createPgUser,
  deliver,
  inTransaction,
  linkAccount,
  openSql,
  readClaim,
  readLinkedBalance,
  readProfileBalance,
  readSpins,
  type Claim,
  type Reward,
} from './roadmapContract.js';

/**
 * Drives both real migrations in the documented order. The driver is test code:
 * it proves the SQL contract can be resumed at every step, not that the API does it.
 */
let pg: RoadmapPostgres;
let my: RoadmapMySql;

beforeAll(async () => {
  [pg, my] = await Promise.all([RoadmapPostgres.start(), RoadmapMySql.start()]);
  await pg.applyPrerequisites();
  await pg.apply(PG_MIGRATION);
  await my.applyPrerequisites();
  await my.apply(MYSQL_MIGRATION);
  await my.createApiUser();
}, 180_000);

afterAll(async () => {
  await Promise.all([pg?.stop(), my?.stop()]);
}, 60_000);

const open = (user: string, reward: Reward) => pg.json<Claim>(openSql(user, 1, 1, reward));
const deliverStep = (claim: Claim) => inTransaction(my.api, (conn) => deliver(conn, claim));

async function resume(deliveryId: string): Promise<Claim> {
  const claim = await readClaim(pg, deliveryId);
  if (claim.status === 'completed') return claim;
  const { destination, balance_after: balance } = await deliverStep(claim);
  return pg.json<Claim>(completeSql(claim, destination, balance));
}

const COINS: Reward = { type: 'killucoins', coins: 25 };

it('settles a linked claim interrupted after MySQL committed, even if the user unlinks', async () => {
  const user = await createPgUser(pg, 100);
  await linkAccount(my.admin, user, 100);
  const claim = await open(user, COINS);
  await deliverStep(claim);
  await my.api.query('DELETE FROM linked_accounts WHERE web_user_id = ?', [user]);

  const settled = await resume(claim.delivery_id);
  expect(settled).toMatchObject({
    status: 'completed',
    destination: 'linked',
    balance_after: 125,
  });
  expect(await resume(claim.delivery_id)).toEqual(settled);
  // Paid in MySQL only: the profile must not receive a second credit.
  expect(await readProfileBalance(pg, user)).toBe(100);
});

it('settles an unlinked claim in the profile even if the user links meanwhile', async () => {
  const user = await createPgUser(pg, 100);
  const claim = await open(user, COINS);
  await deliverStep(claim);
  await linkAccount(my.admin, user, 0);

  expect(await resume(claim.delivery_id)).toMatchObject({
    destination: 'profile',
    balance_after: 125,
  });
  expect(await readProfileBalance(pg, user)).toBe(125);
  expect(await readLinkedBalance(my.api, user)).toBe(0);
});

it('pays once when many workers resume while the link appears', async () => {
  for (let round = 0; round < 5; round += 1) {
    const user = await createPgUser(pg, 0);
    const claim = await open(user, COINS);
    const [workers] = await Promise.all([
      Promise.all(Array.from({ length: 6 }, () => resume(claim.delivery_id))),
      linkAccount(my.admin, user, 0),
    ]);
    expect(new Set(workers.map((result) => result.destination)).size).toBe(1);
    const total =
      (await readProfileBalance(pg, user)) + Number(await readLinkedBalance(my.api, user));
    expect(total).toBe(25);
  }
});

it('delivers spins once and leaves a zero reward out of MySQL', async () => {
  const user = await createPgUser(pg, 0);
  const claim = await open(user, { type: 'gacha_spin', tier: 'bronze', spins: 1 });
  await deliverStep(claim);
  await Promise.all(Array.from({ length: 6 }, () => resume(claim.delivery_id)));
  expect(await resume(claim.delivery_id)).toMatchObject({
    destination: 'tokens',
    balance_after: null,
  });
  expect(await readSpins(my.api, user)).toEqual({ bronze: 1 });

  const idle = await createPgUser(pg, 9);
  const zero = await open(idle, { type: 'killucoins', coins: 0 });
  expect(await resume(zero.delivery_id)).toMatchObject({
    destination: 'none',
    status: 'completed',
  });
  const [rows] = await my.admin.query(
    'SELECT 1 FROM roadmap_reward_deliveries WHERE web_user_id = ?',
    [idle],
  );
  expect(rows).toEqual([]);
  expect(await readProfileBalance(pg, idle)).toBe(9);
});

it('leaves the claim pending and listed while MySQL is unavailable', async () => {
  const user = await createPgUser(pg, 0);
  await linkAccount(my.admin, user, 0);
  const claim = await open(user, COINS);
  await my.admin.query('RENAME TABLE linked_accounts TO linked_accounts_away');
  try {
    await expect(resume(claim.delivery_id)).rejects.toThrow('linked_accounts');
  } finally {
    await my.admin.query('RENAME TABLE linked_accounts_away TO linked_accounts');
  }
  await pg.run(
    `SELECT public.fail_roadmap_claim('${user}', '${claim.delivery_id}', 'ER_NO_SUCH_TABLE')`,
  );
  const pending = await pg.json<string[]>(
    `SELECT jsonb_agg(delivery_id) FROM public.roadmap_reward_claims WHERE status = 'pending'`,
  );
  expect(pending).toEqual([claim.delivery_id]);

  expect(await resume(claim.delivery_id)).toMatchObject({ destination: 'linked', attempts: 1 });
  expect(await readLinkedBalance(my.api, user)).toBe(25);
  expect(await readProfileBalance(pg, user)).toBe(0);
});
