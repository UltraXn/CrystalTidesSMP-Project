import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import type { User } from '@supabase/supabase-js';
import app from '../../app.js';
import supabase from '../../config/supabaseClient.js';
import pool from '../../config/database.js';
import { FakeSupabase, FakeQuery } from '../helpers/fakeSupabase.js';
import { signInAs } from '../helpers/signInAs.js';

const USER_55_ID = '55555555-5555-4555-8555-555555555555';
const USER_MC_ID = '66666666-6666-4666-8666-666666666666';

const mockUser = (id: string, metadata: Record<string, unknown> = {}): User =>
  ({
    id,
    email: `${id}@test.dev`,
    user_metadata: metadata,
    app_metadata: {},
    created_at: '2026-01-01T00:00:00Z',
  }) as unknown as User;

describe('User Public Profile (Phase 2 - Fix 15: 50+ users & linked accounts)', () => {
  let db: FakeSupabase;

  beforeEach(() => {
    vi.restoreAllMocks();
    db = new FakeSupabase({
      profiles: [
        { id: USER_55_ID, username: 'PlayerFiftyFive', role: 'developer' },
        { id: USER_MC_ID, username: 'MCGamer', role: 'user' },
      ],
      karma_votes: [
        { user_id: USER_55_ID, voter_id: 'voter-1' },
        { user_id: USER_55_ID, voter_id: 'voter-2' },
        { user_id: USER_55_ID, voter_id: 'voter-3' },
      ],
    });

    vi.spyOn(supabase, 'from').mockImplementation(db.from as unknown as typeof supabase.from);
    vi.spyOn(supabase.auth.admin, 'getUserById').mockImplementation(async (id: string) => {
      if (id === USER_55_ID) {
        return {
          data: {
            user: mockUser(USER_55_ID, {
              username: 'PlayerFiftyFive',
              minecraft_nick: 'Player55InGame',
            }),
          },
          error: null,
        };
      }
      if (id === USER_MC_ID) {
        return {
          data: {
            user: mockUser(USER_MC_ID, {
              username: 'MCGamer',
              minecraft_nick: 'MCGamer_Pro',
            }),
          },
          error: null,
        };
      }
      return {
        data: { user: null },
        error: {
          name: 'AuthError',
          message: 'User not found',
          status: 404,
          code: 'user_not_found',
          __isAuthError: true,
        } as unknown as import('@supabase/supabase-js').AuthError,
      };
    });
  });

  it('resolves public profile for user 51+ via indexed profile lookup with 200 OK', async () => {
    const res = await request(app).get('/api/users/profile/PlayerFiftyFive');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(USER_55_ID);
    expect(res.body.data.role).toBe('developer');
    expect(res.body.data.reputation).toBe(3);
  });

  it('resolves public profile via linked Minecraft account lookup', async () => {
    vi.spyOn(pool, 'execute').mockImplementation(async (sql: unknown) => {
      const sqlStr = String(sql);
      if (sqlStr.includes('FROM linked_accounts WHERE minecraft_uuid')) {
        return [[{ web_user_id: USER_MC_ID }], []] as never;
      }
      return [[], []] as never;
    });

    const res = await request(app).get('/api/users/profile/uuid-of-mcgamer');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(USER_MC_ID);
    expect(res.body.data.username).toBe('MCGamer_Pro');
  });

  it('returns 404 when profile does not exist', async () => {
    const res = await request(app).get('/api/users/profile/NonExistentGhostUser');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('rejects invalid filters before querying and escapes literal underscores', async () => {
    const orSpy = vi.spyOn(FakeQuery.prototype, 'or');

    // 1. PostgREST filter injection attempt (contains comma and dot)
    const resInjection = await request(app).get('/api/users/profile/x,role.eq.admin');
    expect([400, 404]).toContain(resInjection.status);
    expect(resInjection.body.data).toBeUndefined();

    // 2. Wildcard % query
    const resWildcard = await request(app).get('/api/users/profile/%25');
    expect([400, 404]).toContain(resWildcard.status);
    expect(resWildcard.body.data).toBeUndefined();

    expect(orSpy).not.toHaveBeenCalled();

    // 3. Literal a_b when axb exists in database should not match axb
    db.setRows('profiles', [
      { id: 'user-axb-id', username: 'axb', role: 'user' },
      { id: USER_55_ID, username: 'PlayerFiftyFive', role: 'developer' },
    ]);
    const resUnderscore = await request(app).get('/api/users/profile/a_b');
    expect([400, 404]).toContain(resUnderscore.status);
    expect(resUnderscore.body.data).toBeUndefined();

    expect(orSpy).toHaveBeenCalledWith(expect.stringContaining('username.ilike.a\\_b'));
    expect(orSpy).not.toHaveBeenCalledWith(expect.stringContaining('ilike.a_b'));

    // 4. Normal user continues to resolve with 200 OK
    const resNormal = await request(app).get('/api/users/profile/PlayerFiftyFive');
    expect(resNormal.status).toBe(200);
    expect(resNormal.body.data.id).toBe(USER_55_ID);
  });

  it('does NOT resolve a user via user_metadata.minecraft_uuid when no linked_accounts entry exists', async () => {
    const SPOOFED_UUID = '77777777-7777-4777-8777-777777777777';
    const IMPOSTER_ID = '88888888-8888-4888-8888-888888888888';

    const listUsersSpy = vi.spyOn(supabase.auth.admin, 'listUsers').mockResolvedValue({
      data: {
        users: [
          mockUser(IMPOSTER_ID, {
            username: 'ImposterUser',
            minecraft_uuid: SPOOFED_UUID,
          }),
        ],
        aud: 'authenticated',
      },
      error: null,
    } as never);

    vi.spyOn(pool, 'execute').mockResolvedValue([[], []] as never);

    const res = await request(app).get(`/api/users/profile/${SPOOFED_UUID}`);

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(listUsersSpy).not.toHaveBeenCalled();
  });

  it('ignores the medals an account writes in its own metadata', async () => {
    db.setRows('profiles', [
      { id: USER_55_ID, username: 'PlayerFiftyFive', role: 'user', medals: [3] },
    ]);
    // What supabase.auth.updateUser({ data }) lets anybody do from the browser.
    vi.spyOn(supabase.auth.admin, 'getUserById').mockResolvedValue({
      data: { user: mockUser(USER_55_ID, { medals: [1, 2, 99] }) },
      error: null,
    });

    const res = await request(app).get('/api/users/profile/PlayerFiftyFive');

    expect(res.body.data.medals).toEqual([3]);
  });

  it('shows the medals granted from the panel, there and in the public profile', async () => {
    const saveMetadata = vi.spyOn(supabase.auth.admin, 'updateUserById');
    vi.spyOn(supabase.auth.admin, 'listUsers').mockResolvedValue({
      data: { users: [mockUser(USER_55_ID)], aud: 'authenticated' },
      error: null,
    } as unknown as Awaited<ReturnType<typeof supabase.auth.admin.listUsers>>);
    const { headers } = signInAs('admin', { db });

    const granted = await request(app)
      .patch(`/api/users/${USER_55_ID}/metadata`)
      .set(headers)
      .send({ metadata: { medals: [1, 2] } });
    const profile = await request(app).get('/api/users/profile/PlayerFiftyFive');
    const users = await request(app).get('/api/users').set(headers);

    expect(granted.status).toBe(200);
    expect(profile.body.data.medals).toEqual([1, 2]);
    expect(users.body.data[0].medals).toEqual([1, 2]);
    expect(saveMetadata).not.toHaveBeenCalled();
  });
});
