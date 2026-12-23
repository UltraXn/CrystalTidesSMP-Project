import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import pool from '../../config/database.js';
import supabase from '../../config/supabaseClient.js';
import { supabase as aiSupabase } from '../../services/ragService.js';
import { FakeSupabase } from '../helpers/fakeSupabase.js';
import { listApiRoutes } from '../helpers/routeInventory.js';
import { signInAs } from '../helpers/signInAs.js';

const INTERNAL = 'connect ECONNREFUSED db-internal.example:3306';
const ID = '11111111-1111-4111-8111-111111111111';

/** What signing in reads: everything else is down. */
const SIGN_IN_TABLES = new Set(['profiles', 'user_totp_secrets', 'system_logs']);

class BrokenSupabase extends FakeSupabase {
  constructor() {
    super();
    const open = this.from;
    this.from = (table) => {
      if (SIGN_IN_TABLES.has(table)) return open(table);
      throw new Error(INTERNAL);
    };
  }
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const down = () => Promise.reject(new Error(INTERNAL));
  vi.spyOn(pool, 'query').mockImplementation(down);
  vi.spyOn(pool, 'execute').mockImplementation(down);
  vi.spyOn(pool, 'getConnection').mockImplementation(down);
  const broken = () => {
    throw new Error(INTERNAL);
  };
  vi.spyOn(supabase, 'rpc').mockImplementation(broken);
  vi.spyOn(aiSupabase, 'from').mockImplementation(broken);
  vi.spyOn(aiSupabase, 'rpc').mockImplementation(broken);
  vi.spyOn(supabase.auth.admin, 'getUserById').mockImplementation(down);
  vi.spyOn(supabase.auth.admin, 'listUsers').mockImplementation(down);
  vi.stubGlobal('fetch', down);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const readRoutes = (await listApiRoutes()).filter(({ method }) =>
  ['get', 'delete'].includes(method),
);

describe('with the databases down, no answer says why', () => {
  it.each(readRoutes.map(({ method, path }) => `${method.toUpperCase()} ${path}`))(
    '%s',
    async (route) => {
      const [method, path] = route.split(' ') as ['GET' | 'DELETE', string];
      const { headers, userId } = signInAs('owner', { db: new BrokenSupabase() });
      const url = path.replace(':userId', userId).replace(/:\w+/g, ID);

      const res = await request(app)[method === 'GET' ? 'get' : 'delete'](url).set(headers);

      expect(res.text).not.toContain('ECONNREFUSED');
      expect(res.text).not.toContain('db-internal');
    },
  );
});
