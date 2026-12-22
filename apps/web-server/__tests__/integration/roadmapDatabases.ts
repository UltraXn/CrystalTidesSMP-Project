import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { MySqlContainer } from '@testcontainers/mysql';
import mysql from 'mysql2/promise';
import { GenericContainer, Wait, type StartedTestContainer } from 'testcontainers';
import { mysqlTestKey } from './mysqlTestKey.js';

const DATABASE_DIR = new URL('../../../../database/', import.meta.url);
const PR37_MIGRATION = 'web-server/migrations/20261220_roadmap_streak_tables.sql';

export const PG_MIGRATION = 'web-server/migrations/20261221_roadmap_reward_delivery.sql';
export const MYSQL_MIGRATION = 'minecraft/migrations/20261221_roadmap_reward_delivery.sql';

const databaseFile = (path: string) => fileURLToPath(new URL(path, DATABASE_DIR));
const readSql = (path: string) => readFile(databaseFile(path), 'utf8');

export type PgRole = 'postgres' | 'anon' | 'authenticated' | 'service_role';

/** Every call is its own psql process, so parallel calls are parallel sessions. */
export class RoadmapPostgres {
  private constructor(private readonly container: StartedTestContainer) {}

  static async start(): Promise<RoadmapPostgres> {
    const container = await new GenericContainer('postgres:16-alpine')
      .withEnvironment({ POSTGRES_HOST_AUTH_METHOD: 'trust' })
      .withNetworkMode('none')
      .withWaitStrategy(Wait.forLogMessage(/database system is ready to accept connections/, 2))
      .start();
    return new RoadmapPostgres(container);
  }

  /** Runs statements as `role` and returns the unaligned output. */
  async run(sql: string, role: PgRole = 'service_role', database = 'postgres'): Promise<string> {
    const psql = ['psql', '-X', '-q', '-At', '-U', 'postgres', '-d', database];
    const result = await this.container.exec([
      ...psql,
      ...['-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose'],
      ...['-c', `SET ROLE ${role}`, '-c', sql],
    ]);
    if (result.exitCode !== 0) throw new Error(result.output);
    return result.stdout.trim();
  }

  async json<T>(sql: string, role?: PgRole, database?: string): Promise<T> {
    return JSON.parse(await this.run(sql, role, database)) as T;
  }

  /** Applies a file the way an operator would: psql reading it from disk. */
  async apply(path: string, database = 'postgres'): Promise<void> {
    const target = '/roadmap.sql';
    await this.container.copyContentToContainer([{ content: await readSql(path), target }]);
    const result = await this.container.exec([
      ...['psql', '-X', '-q', '-U', 'postgres', '-d', database],
      ...['-v', 'ON_ERROR_STOP=1', '-f', target],
    ]);
    if (result.exitCode !== 0) throw new Error(result.output);
  }

  /** Base objects plus #37, without the migration under test. */
  async applyPrerequisites(database = 'postgres'): Promise<void> {
    await this.apply('tests/roadmap_supabase_base.sql', database);
    await this.apply(
      'web-server/migrations/20261017_protect_profile_economy_columns.sql',
      database,
    );
    const merged = existsSync(databaseFile(PR37_MIGRATION));
    await this.apply(merged ? PR37_MIGRATION : 'tests/roadmap_pr37_schema.sql', database);
  }

  async stop(): Promise<void> {
    await this.container.stop();
  }
}

/** Least privilege the web server needs; every test runs with exactly this. */
const API_GRANTS = [
  'SELECT, UPDATE, INSERT, DELETE ON roadmap.linked_accounts',
  'SELECT, INSERT, UPDATE ON roadmap.gacha_roll_receipts',
  'SELECT, INSERT ON roadmap.roadmap_reward_deliveries',
  'SELECT, INSERT, UPDATE ON roadmap.roadmap_spin_balances',
  'SELECT, INSERT ON roadmap.roadmap_spin_redemptions',
  'SELECT, INSERT, UPDATE, DELETE ON roadmap.web_balance_handoffs',
  'SELECT, INSERT ON roadmap.web_pending_commands',
  'EXECUTE ON PROCEDURE roadmap.deliver_roadmap_claim',
  'EXECUTE ON PROCEDURE roadmap.redeem_roadmap_spins',
];

const ROOT_PASSWORD = 'synthetic';

/** MySQL by default. `ROADMAP_MYSQL_IMAGE=mariadb:11.4` runs the same suites on MariaDB. */
const MYSQL_IMAGE = process.env.ROADMAP_MYSQL_IMAGE ?? 'mysql:8.0';

// Not the default level on purpose: the services have to ask for the one they need.
const MYSQL_COMMAND = ['--transaction-isolation=READ-COMMITTED'];

async function startMySql(): Promise<{ container: StartedTestContainer; publicKey?: string }> {
  if (MYSQL_IMAGE.startsWith('mariadb')) {
    const container = await new GenericContainer(MYSQL_IMAGE)
      .withEnvironment({ MARIADB_ROOT_PASSWORD: ROOT_PASSWORD, MARIADB_DATABASE: 'roadmap' })
      .withCommand(MYSQL_COMMAND)
      .withExposedPorts(3306)
      .withWaitStrategy(Wait.forLogMessage(/port: 3306\s/))
      .start();
    return { container };
  }
  const container = await new MySqlContainer(MYSQL_IMAGE)
    .withDatabase('roadmap')
    .withRootPassword(ROOT_PASSWORD)
    .withCommand(MYSQL_COMMAND)
    .start();
  return { container, publicKey: await mysqlTestKey(container) };
}

export class RoadmapMySql {
  private constructor(
    private readonly container: StartedTestContainer,
    readonly admin: mysql.Pool,
    readonly api: mysql.Pool,
  ) {}

  static async start(): Promise<RoadmapMySql> {
    const { container, publicKey } = await startMySql();
    const connect = (user: string, password: string) =>
      mysql.createPool({
        serverPublicKey: publicKey,
        host: container.getHost(),
        port: container.getMappedPort(3306),
        user,
        password,
        database: 'roadmap',
        connectionLimit: 25,
      });
    const [admin, api] = [connect('root', ROOT_PASSWORD), connect('roadmap_api', 'synthetic')];
    return new RoadmapMySql(container, admin, api);
  }

  /** Applies a file the way an operator would: the mysql client reading it from disk. */
  async apply(path: string, database = 'roadmap'): Promise<void> {
    const target = '/roadmap.sql';
    await this.container.copyContentToContainer([{ content: await readSql(path), target }]);
    const client = '$(command -v mysql || command -v mariadb)';
    const command = ['sh', '-c', `${client} -uroot ${database} < ${target}`];
    const result = await this.container.exec(command, { env: { MYSQL_PWD: ROOT_PASSWORD } });
    if (result.exitCode !== 0) throw new Error(result.output);
  }

  /** Existing schema, without the migration under test. */
  async applyPrerequisites(database = 'roadmap'): Promise<void> {
    await this.apply('tests/roadmap_minecraft_base.sql', database);
    await this.apply(
      'minecraft/migrations/20261018_add_gacha_balance_to_linked_accounts.sql',
      database,
    );
    await this.apply('minecraft/migrations/20261218_gacha_roll_receipts.sql', database);
  }

  async createApiUser(): Promise<void> {
    await this.admin.query("CREATE USER 'roadmap_api'@'%' IDENTIFIED BY 'synthetic'");
    await this.regrantApi();
  }

  async regrantApi(): Promise<void> {
    for (const grant of API_GRANTS) await this.admin.query(`GRANT ${grant} TO 'roadmap_api'@'%'`);
  }

  async stop(): Promise<void> {
    await this.api.end();
    await this.admin.end();
    await this.container.stop();
  }
}
