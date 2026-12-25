import type { Request, Response } from 'express';
import type mysql from 'mysql2/promise';
import {
  MYSQL_MIGRATION,
  PG_MIGRATION,
  RoadmapMySql,
  RoadmapPostgres,
} from './roadmapDatabases.js';

/**
 * Runs the real services against both engines. Only the PostgREST transport is
 * replaced: every supabase-js call becomes one SQL statement run as service_role.
 */
type Row = Record<string, unknown>;

export interface PgResult {
  data: unknown;
  error: { code: string; message: string } | null;
}

/** Sees every PostgreSQL call as `rpc:<function>` or `<operation>:<table>`. */
type Interceptor = (operation: string, run: () => Promise<PgResult>) => Promise<PgResult>;

const passThrough: Interceptor = (_operation, run) => run();
export const lostReply: PgResult = { data: null, error: { code: '', message: 'reply lost' } };

const PRIMARY_KEYS: Record<string, string> = {
  monthly_roadmap_config: 'day',
  user_achievements: 'user_id, achievement_id',
  user_titles: 'user_id, title_id',
};

const literal = (value: unknown): string => {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return `'${String(value).replaceAll("'", "''")}'`;
};

const json = (value: unknown) => literal(JSON.stringify(value));

const toPgError = (error: unknown): PgResult => {
  const message = error instanceof Error ? error.message : String(error);
  const [, code = '', text = message] = /ERROR: {2}(\w{5}): (.*)/.exec(message) ?? [];
  return { data: null, error: { code, message: text } };
};

let pg: RoadmapPostgres;
let my: RoadmapMySql;

class PgQuery implements PromiseLike<PgResult> {
  private readonly conditions: string[] = [];
  private operation = 'select';
  private payload: Row[] = [];
  private mode: 'many' | 'single' | 'maybeSingle' = 'many';
  private returning = false;
  private suffix = '';

  constructor(private readonly table: string) {}

  select(): this {
    this.returning = true;
    return this;
  }
  insert(rows: Row | Row[]): this {
    return this.write('insert', rows);
  }
  upsert(rows: Row | Row[]): this {
    return this.write('upsert', rows);
  }
  update(row: Row): this {
    return this.write('update', row);
  }
  delete(): this {
    return this.write('delete', []);
  }
  eq(column: string, value: unknown): this {
    return this.where(`${column} = ${literal(value)}`);
  }
  is(column: string, value: null): this {
    return this.where(`${column} IS ${literal(value)}`);
  }
  gte(column: string, value: unknown): this {
    return this.where(`${column} >= ${literal(value)}`);
  }
  ilike(column: string, pattern: string): this {
    return this.where(`${column} ILIKE ${literal(pattern)}`);
  }
  order(column: string, { ascending = true } = {}): this {
    this.suffix += ` ORDER BY ${column} ${ascending ? 'ASC' : 'DESC'}`;
    return this;
  }
  limit(count: number): this {
    this.suffix += ` LIMIT ${count}`;
    return this;
  }
  single(): this {
    this.mode = 'single';
    return this;
  }
  maybeSingle(): this {
    this.mode = 'maybeSingle';
    return this;
  }

  then<A = PgResult, B = never>(
    resolve?: ((value: PgResult) => A | PromiseLike<A>) | null,
    reject?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return testSupabase
      .intercept(`${this.operation}:${this.table}`, () => this.execute())
      .then(resolve, reject);
  }

  private write(operation: string, rows: Row | Row[]): this {
    this.operation = operation;
    this.payload = Array.isArray(rows) ? rows : [rows];
    return this;
  }

  private where(condition: string): this {
    this.conditions.push(condition);
    return this;
  }

  private statement(): string {
    const target = `public.${this.table}`;
    const where = this.conditions.length ? ` WHERE ${this.conditions.join(' AND ')}` : '';
    const columns = Object.keys(this.payload[0] ?? {});
    const source = `FROM jsonb_populate_recordset(NULL::${target}, ${json(this.payload)})`;
    const insert = `INSERT INTO ${target} (${columns.join()}) SELECT ${columns.join()} ${source}`;
    switch (this.operation) {
      case 'insert':
        return `${insert} RETURNING *`;
      case 'upsert':
        return `${insert} ON CONFLICT (${PRIMARY_KEYS[this.table]}) DO UPDATE SET ${columns
          .map((column) => `${column} = excluded.${column}`)
          .join()} RETURNING *`;
      case 'update':
        return `UPDATE ${target} SET ${columns
          .map((column) => `${column} = (SELECT ${column} ${source})`)
          .join()}${where} RETURNING *`;
      case 'delete':
        return `DELETE FROM ${target}${where} RETURNING *`;
      default:
        return `SELECT * FROM ${target}${where}${this.suffix}`;
    }
  }

  private async execute(): Promise<PgResult> {
    try {
      const rows = await pg.json<Row[]>(
        `WITH t AS (${this.statement()}) SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]') FROM t`,
      );
      if (!this.returning) return { data: null, error: null };
      if (this.mode === 'many') return { data: rows, error: null };
      if (rows.length === 1) return { data: rows[0], error: null };
      if (rows.length === 0 && this.mode === 'maybeSingle') return { data: null, error: null };
      return { data: null, error: { code: 'PGRST116', message: 'not a single row' } };
    } catch (error) {
      return toPgError(error);
    }
  }
}

export const testSupabase = {
  intercept: passThrough,
  from: (table: string) => new PgQuery(table),
  rpc: (name: string, args: Row) =>
    testSupabase.intercept(`rpc:${name}`, async () => {
      const params = Object.entries(args).map(([key, value]) => `${key} => ${literal(value)}`);
      try {
        const sql = `SELECT to_jsonb(public.${name}(${params.join()}))`;
        return { data: await pg.json(sql), error: null };
      } catch (error) {
        return toPgError(error);
      }
    }),
};

type Commit = () => Promise<void>;

/** The pool the services import; `commit` lets a test break one commit. */
export const testPool = {
  commit: ((run) => run()) as (run: Commit) => Promise<void>,
  execute: (...args: Parameters<mysql.Pool['execute']>) => my.api.execute(...args),
  query: (sql: string, values?: unknown[]) => my.api.query(sql, values),
  getConnection: async () => {
    const conn = await my.api.getConnection();
    const commit = conn.commit.bind(conn);
    conn.commit = () => testPool.commit(commit);
    return conn;
  },
};

/** Applies `fault` to the next PostgreSQL call named `operation`, then steps aside. */
export function interceptOnce(
  operation: string,
  fault: (run: () => Promise<PgResult>) => Promise<PgResult>,
): void {
  testSupabase.intercept = (current, run) => {
    if (current !== operation) return run();
    testSupabase.intercept = passThrough;
    return fault(run);
  };
}

/** The next MySQL commit is applied, but the service never hears back. */
export function loseNextCommitReply(): void {
  testPool.commit = async (run) => {
    testPool.commit = (next) => next();
    await run();
    throw Object.assign(new Error('Connection lost'), { code: 'PROTOCOL_CONNECTION_LOST' });
  };
}

export function clearFaults(): void {
  testSupabase.intercept = passThrough;
  testPool.commit = (run) => run();
}

export async function startEngines() {
  [pg, my] = await Promise.all([RoadmapPostgres.start(), RoadmapMySql.start()]);
  await pg.applyPrerequisites();
  await pg.apply(PG_MIGRATION);
  await my.applyPrerequisites();
  await my.apply(MYSQL_MIGRATION);
  await my.createApiUser();
  return { pg, my };
}

export async function stopEngines(): Promise<void> {
  await Promise.all([pg?.stop(), my?.stop()]);
}

export interface ApiBody {
  success?: boolean;
  data?: Record<string, unknown>;
  error?: { code?: string };
}

/** Calls a controller as `userId` without the HTTP layer. */
export async function callAs(
  controller: (req: Request, res: Response) => Promise<unknown>,
  userId: string,
): Promise<{ status: number; body: ApiBody }> {
  const reply = { status: 200, body: {} as ApiBody };
  const res = {
    status: (code: number) => {
      reply.status = code;
      return res;
    },
    json: (body: ApiBody) => {
      reply.body = body;
      return res;
    },
  };
  const req = { user: { id: userId, role: 'user' }, query: {}, body: {}, headers: {} };
  await controller(req as unknown as Request, res as unknown as Response);
  return reply;
}
