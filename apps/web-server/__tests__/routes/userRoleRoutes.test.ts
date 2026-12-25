import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import type { User } from '@supabase/supabase-js';
import app from '../../app.js';
import supabase from '../../config/supabaseClient.js';
import { roleChangeDenial } from '../../services/authorizationService.js';
import { FakeSupabase } from '../helpers/fakeSupabase.js';
import { signInAs } from '../helpers/signInAs.js';

const OWNER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TARGET_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const CO_OWNER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

let db: FakeSupabase;
let headers: Record<string, string>;

const authUser = (id: string, userMetadata: Record<string, unknown> = {}) =>
  ({
    id,
    email: `${id}@test.dev`,
    phone: '+56 9 0000 0000',
    user_metadata: userMetadata,
    app_metadata: { provider: 'discord' },
    identities: [{ id: 'discord-1', provider: 'discord' }],
    created_at: '2026-01-01T00:00:00Z',
  }) as unknown as User;

// The target wrote a top role, inflated reputation and a fake rank into user_metadata.
const SELF_PROMOTED_METADATA = { username: 'Target', role: 'neroferno', reputation: 9999 };

const patchRole = (id: string, role: string) =>
  request(app).patch(`/api/users/${id}/role`).set(headers).send({ role });
const roleOf = (id: string) => db.rows('profiles').find((p) => p.id === id)?.role;
const auditOf = (action: string) => db.rows('system_logs').filter((row) => row.action === action);

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  ({ db, headers } = signInAs('owner', { id: OWNER_ID, username: 'Owner' }));
  db.rows('profiles').push(
    { id: TARGET_ID, username: 'Target', role: 'user' },
    { id: CO_OWNER_ID, username: 'CoOwner', role: 'killuwu' },
  );
  vi.spyOn(supabase.auth.admin, 'getUserById').mockImplementation(async (id: string) => ({
    // Supabase answers with the canonical id, however it was asked for.
    data: { user: authUser(id.toLowerCase(), id === TARGET_ID ? SELF_PROMOTED_METADATA : {}) },
    error: null,
  }));
  vi.spyOn(supabase.auth.admin, 'updateUserById').mockImplementation(async (id: string) => ({
    data: { user: authUser(id) },
    error: null,
  }));
});

describe('PATCH /api/users/:id/role', () => {
  it('writes profiles.role even if the target claims a higher role in user_metadata', async () => {
    const res = await patchRole(TARGET_ID, 'helper');

    expect(res.status).toBe(200);
    expect(roleOf(TARGET_ID)).toBe('helper');
    expect(supabase.auth.admin.updateUserById).toHaveBeenCalledWith(TARGET_ID, {
      user_metadata: { role: 'helper' },
      app_metadata: { role: 'helper' },
    });
  });

  it('answers with the new role only, never with the account', async () => {
    const res = await patchRole(TARGET_ID, 'helper');

    expect(res.body.data).toEqual({ id: TARGET_ID, role: 'helper' });
    expect(res.text).not.toMatch(/@test\.dev|discord|phone|user_metadata/);
  });

  it('audits who changed what, from which role and to which', async () => {
    const res = await patchRole(TARGET_ID, 'helper');

    await vi.waitFor(() => expect(auditOf('UPDATE_ROLE')).toHaveLength(1));
    const [entry] = auditOf('UPDATE_ROLE');
    expect(entry).toMatchObject({ user_id: OWNER_ID, username: 'Owner' });
    expect(entry.details).toContain(`${TARGET_ID} role from user to helper`);
    expect(entry.details).toContain(res.headers['x-request-id']);
  });

  it.each([OWNER_ID, OWNER_ID.toUpperCase()])(
    'does not let anybody change their own role (%s)',
    async (ownId) => {
      const res = await patchRole(ownId, 'admin');

      expect(res.status).toBe(403);
      expect(roleOf(OWNER_ID)).toBe('owner');
      expect(supabase.auth.admin.updateUserById).not.toHaveBeenCalled();
    },
  );

  it('lets an owner act on an equivalent one, because another owner remains', async () => {
    const res = await patchRole(CO_OWNER_ID, 'user');

    expect(res.status).toBe(200);
    expect(roleOf(CO_OWNER_ID)).toBe('user');
  });

  it('explains the refusal of the database to lose the last owner', async () => {
    const from = db.from;
    vi.spyOn(supabase, 'from').mockImplementation(((table: string) => {
      const query = from(table);
      if (table !== 'profiles') return query;
      return Object.assign(query, {
        update: () => ({
          eq: () => ({
            select: async () => ({ data: null, error: { code: 'CT001', message: 'last owner' } }),
          }),
        }),
      });
    }) as unknown as typeof supabase.from);

    const res = await patchRole(CO_OWNER_ID, 'user');

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LAST_OWNER');
    expect(supabase.auth.admin.updateUserById).not.toHaveBeenCalled();
  });

  it.each(['superadmin', 'killu', 'service'])(
    'rejects the %s role, which does not exist',
    async (role) => {
      const res = await patchRole(TARGET_ID, role);

      expect(res.status).toBe(400);
      expect(roleOf(TARGET_ID)).toBe('user');
    },
  );

  it('rejects an id that is not a UUID before looking it up', async () => {
    const res = await patchRole('not-a-uuid', 'helper');

    expect(res.status).toBe(400);
    expect(supabase.auth.admin.getUserById).not.toHaveBeenCalled();
  });
});

describe('hierarchy of a role change', () => {
  const admin = { id: 'admin', role: 'admin' };

  it.each([
    ['an equal', admin, { id: 'x', role: 'admin' }, 'user'],
    ['somebody above', admin, { id: 'x', role: 'killuwu' }, 'user'],
    ['a new role above their own', admin, { id: 'x', role: 'user' }, 'owner'],
    ['themselves', { id: 'x', role: 'owner' }, { id: 'x', role: 'owner' }, 'admin'],
    ['anybody, without a known role', { id: 'y', role: 'boss' }, { id: 'x', role: 'user' }, 'user'],
  ])('refuses to touch %s', (_who, actor, target, newRole) => {
    expect(roleChangeDenial(actor, target, newRole)).toEqual(expect.any(String));
  });

  it('accepts somebody below, up to their own level', () => {
    expect(roleChangeDenial(admin, { id: 'x', role: 'moderator' }, 'helper')).toBeNull();
    expect(roleChangeDenial(admin, { id: 'x', role: 'user' }, 'admin')).toBeNull();
  });

  it('treats the owner roles as equals', () => {
    for (const role of ['owner', 'neroferno', 'killuwu']) {
      expect(roleChangeDenial({ id: 'y', role }, { id: 'x', role: 'owner' }, 'user')).toBeNull();
      expect(roleChangeDenial({ id: 'y', role: 'owner' }, { id: 'x', role }, role)).toBeNull();
    }
  });
});

describe('PATCH /api/users/:id/metadata', () => {
  it('answers with what was saved, never with the account', async () => {
    const res = await request(app)
      .patch(`/api/users/${TARGET_ID}/metadata`)
      .set(headers)
      .send({ metadata: { medals: [1], achievements: ['first'], role: 'owner' } });

    expect(res.status).toBe(200);
    const user_metadata = { medals: [1], achievements: ['first'] };
    expect(res.body.data).toEqual({ id: TARGET_ID, user_metadata });
    // Medals are public: they go to the column their owner cannot write.
    expect(db.rows('profiles').find(({ id }) => id === TARGET_ID)?.medals).toEqual([1]);
    expect(supabase.auth.admin.updateUserById).toHaveBeenCalledWith(TARGET_ID, {
      user_metadata: { achievements: ['first'] },
    });
  });
});

describe('GET /api/users', () => {
  it('searches even if somebody stored a name that is not text', async () => {
    vi.spyOn(supabase.auth.admin, 'listUsers').mockResolvedValue({
      data: {
        users: [
          authUser(TARGET_ID, { username: { nested: true }, full_name: 7 }),
          authUser(CO_OWNER_ID, { username: 'Steve' }),
        ],
        aud: 'authenticated',
      },
      error: null,
    } as unknown as Awaited<ReturnType<typeof supabase.auth.admin.listUsers>>);

    const res = await request(app).get('/api/users').query({ search: 'steve' }).set(headers);

    expect(res.status).toBe(200);
    expect(res.body.data.map(({ id }: { id: string }) => id)).toEqual([CO_OWNER_ID]);
  });
});

describe('GET /api/users/profile/:username', () => {
  it('reports role and reputation from trusted sources, not from user_metadata', async () => {
    vi.spyOn(supabase.auth.admin, 'listUsers').mockResolvedValue({
      data: { users: [authUser(TARGET_ID, SELF_PROMOTED_METADATA)], aud: 'authenticated' },
      error: null,
    } as unknown as Awaited<ReturnType<typeof supabase.auth.admin.listUsers>>);
    db.rows('karma_votes').push(
      { user_id: TARGET_ID, voter_id: 'voter-1' },
      { user_id: TARGET_ID, voter_id: 'voter-2' },
    );

    const res = await request(app).get('/api/users/profile/Target');

    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('user');
    expect(res.body.data.reputation).toBe(2);
  });
});
