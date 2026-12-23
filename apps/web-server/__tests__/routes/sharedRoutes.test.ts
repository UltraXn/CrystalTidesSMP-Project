import { describe, it, expect, vi, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import request from 'supertest';
import app from '../../app.js';
import pool from '../../config/database.js';
import supabase from '../../config/supabaseClient.js';
import * as gachaService from '../../services/gachaService.js';
import * as playerStatsService from '../../services/playerStatsService.js';
import * as ticketService from '../../services/ticketService.js';
import * as userService from '../../services/userService.js';
import { signInAs } from '../helpers/signInAs.js';

/** Routes that belong to a person and reach further with a permission. */

const STRANGER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

const codeOf = (res: request.Response): unknown => res.body?.error?.code;
type Session = ReturnType<typeof signInAs>;

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('content of other people', () => {
  interface Target {
    name: string;
    table: string;
    ownerColumn: string;
    send: (headers: Record<string, string>) => request.Test;
    changed: (session: Session) => boolean;
  }
  const isGone = (table: string) => (session: Session) => session.db.rows(table).length === 0;
  const hasNewContent = (table: string) => (session: Session) =>
    session.db.rows(table)[0]?.content === 'moderated';

  const targets: Target[] = [
    {
      name: 'editing a forum thread',
      table: 'forum_threads',
      ownerColumn: 'user_id',
      send: (headers) =>
        request(app).put('/api/forum/thread/7').set(headers).send({ content: 'moderated' }),
      changed: hasNewContent('forum_threads'),
    },
    {
      name: 'deleting a forum thread',
      table: 'forum_threads',
      ownerColumn: 'user_id',
      send: (headers) => request(app).delete('/api/forum/thread/7').set(headers),
      changed: isGone('forum_threads'),
    },
    {
      name: 'editing a forum post',
      table: 'forum_posts',
      ownerColumn: 'user_id',
      send: (headers) =>
        request(app).put('/api/forum/posts/7').set(headers).send({ content: 'moderated' }),
      changed: hasNewContent('forum_posts'),
    },
    {
      name: 'deleting a forum post',
      table: 'forum_posts',
      ownerColumn: 'user_id',
      send: (headers) => request(app).delete('/api/forum/posts/7').set(headers),
      changed: isGone('forum_posts'),
    },
    {
      name: 'deleting a news comment',
      table: 'comments',
      ownerColumn: 'user_id',
      send: (headers) => request(app).delete('/api/news/comments/7').set(headers),
      changed: isGone('comments'),
    },
    {
      name: 'deleting a profile comment',
      table: 'profile_comments',
      ownerColumn: 'author_id',
      send: (headers) => request(app).delete('/api/profiles/comments/7').set(headers),
      changed: isGone('profile_comments'),
    },
  ];

  describe.each(targets)('$name', ({ table, ownerColumn, send, changed }) => {
    // Some services compare the id as text and others as a number.
    const idOf = () => (table === 'comments' || table === 'forum_threads' ? '7' : 7);
    const seed = (session: Session, authorId: string) =>
      session.db.rows(table).push({
        id: idOf(),
        [ownerColumn]: authorId,
        profile_id: STRANGER_ID,
        content: 'original',
      });

    it('is allowed to its author, without a second factor', async () => {
      const session = signInAs('user', { enrolled: false });
      seed(session, session.userId);

      expect((await send(session.session)).status).toBe(200);
      expect(changed(session)).toBe(true);
    });

    it.each(['mod', 'moderator', 'admin', 'owner', 'killuwu'])(
      'is allowed to the %s role once verified',
      async (role) => {
        const session = signInAs(role);
        seed(session, STRANGER_ID);

        expect((await send(session.headers)).status).toBe(200);
        expect(changed(session)).toBe(true);
      },
    );

    it('asks a moderator for the second factor', async () => {
      const session = signInAs('moderator');
      seed(session, STRANGER_ID);

      const res = await send(session.session);

      expect(res.status).toBe(403);
      expect(codeOf(res)).toBe('2FA_REQUIRED');
      expect(changed(session)).toBe(false);
    });

    it.each(['user', 'founder', 'helper', 'staff', 'developer'])(
      'is refused to the %s role, even verified',
      async (role) => {
        const session = signInAs(role);
        seed(session, STRANGER_ID);

        expect((await send(session.headers)).status).toBe(403);
        expect(changed(session)).toBe(false);
      },
    );

    it('is refused right after losing the role', async () => {
      const session = signInAs('moderator');
      seed(session, STRANGER_ID);
      await request(app).get('/api/events/my-registrations').set(session.headers);
      Object.assign(session.db.rows('profiles')[0], { role: 'user' });

      expect((await send(session.headers)).status).toBe(403);
      expect(changed(session)).toBe(false);
    });
  });
});

describe('tickets of other people', () => {
  const givenTicketOf = (userId: string) => {
    vi.spyOn(ticketService, 'getTicketById').mockResolvedValue({
      id: 9,
      user_id: userId,
      subject: 'Ayuda',
    } as never);
    return {
      read: vi.spyOn(ticketService, 'getTicketMessages').mockResolvedValue([] as never),
      update: vi.spyOn(ticketService, 'updateTicketStatus').mockResolvedValue({} as never),
      write: vi.spyOn(ticketService, 'addTicketMessage').mockResolvedValue({} as never),
    };
  };
  const requests = {
    read: (headers: Record<string, string>) =>
      request(app).get('/api/tickets/9/messages').set(headers),
    update: (headers: Record<string, string>) =>
      request(app).patch('/api/tickets/9/status').set(headers).send({ status: 'closed' }),
    write: (headers: Record<string, string>) =>
      request(app).post('/api/tickets/9/messages').set(headers).send({ message: 'Hola' }),
  };
  const actions = ['read', 'update', 'write'] as const;

  it.each(actions)('%s: its author does not need a second factor', async (action) => {
    const { session, userId } = signInAs('user', { enrolled: false });
    const calls = givenTicketOf(userId);

    expect((await requests[action](session)).status).toBe(200);
    expect(calls[action]).toHaveBeenCalledOnce();
  });

  it.each(actions)('%s: refused to another player', async (action) => {
    const { headers } = signInAs('user');
    const calls = givenTicketOf(STRANGER_ID);

    expect((await requests[action](headers)).status).toBe(403);
    expect(calls[action]).not.toHaveBeenCalled();
  });

  it.each(actions)('%s: support needs the second factor', async (action) => {
    const { headers, session } = signInAs('helper');
    const calls = givenTicketOf(STRANGER_ID);

    const res = await requests[action](session);
    expect(res.status).toBe(403);
    expect(codeOf(res)).toBe('2FA_REQUIRED');
    expect(calls[action]).not.toHaveBeenCalled();

    expect((await requests[action](headers)).status).toBe(200);
    expect(calls[action]).toHaveBeenCalledOnce();
  });

  it('only signs a message as staff when support was verified', async () => {
    const helper = signInAs('helper');
    const calls = givenTicketOf(helper.userId);

    await requests.write(helper.session);
    await requests.write(helper.headers);

    const isStaff = calls.write.mock.calls.map(([, , , staff]) => staff);
    expect(isStaff).toEqual([false, true]);
  });
});

describe('site settings', () => {
  const settings = [
    { key: 'theme', value: 'winter' },
    { key: 'internal_note', value: 'private' },
    { key: 'admin_docs', value: '[]' },
  ];
  const seeded = (role: string) => {
    const session = signInAs(role);
    session.db.rows('site_settings').push(...settings);
    return session;
  };
  const list = (headers: Record<string, string> = {}) =>
    request(app).get('/api/settings').set(headers);
  const read = (key: string, headers: Record<string, string> = {}) =>
    request(app).get(`/api/settings/${key}`).set(headers);

  it('shows everybody the public ones only', async () => {
    seeded('user');

    expect((await list()).body).toEqual({ theme: 'winter' });
    expect((await read('theme')).body.value).toBe('winter');
    expect((await read('internal_note')).status).toBe(403);
  });

  it.each(['owner', 'killuwu', 'neroferno', 'developer'])(
    'shows all of them to the %s role once verified',
    async (role) => {
      const { headers } = seeded(role);

      expect(Object.keys((await list(headers)).body)).toHaveLength(settings.length);
      expect((await read('internal_note', headers)).status).toBe(200);
    },
  );

  it('does not show the private ones before the second factor', async () => {
    const { session } = seeded('owner');

    expect((await list(session)).body).toEqual({ theme: 'winter' });
    const res = await read('internal_note', session);
    expect(res.status).toBe(403);
    expect(codeOf(res)).toBe('2FA_REQUIRED');
  });

  it('does not show the private ones to a role without settings.write', async () => {
    const { headers } = seeded('admin');

    expect((await list(headers)).body).toEqual({ theme: 'winter' });
    expect((await read('internal_note', headers)).status).toBe(403);
  });

  it('does not tell which private ones exist', async () => {
    seeded('user');
    const existing = await read('internal_note');
    const missing = await read('never_created');

    expect(missing.status).toBe(existing.status);
    expect(missing.text).toBe(existing.text);

    const { headers, session } = seeded('owner');
    expect(codeOf(await read('never_created', session))).toBe('2FA_REQUIRED');
    const verified = await read('never_created', headers);
    expect([verified.status, verified.body]).toEqual([200, null]);
  });

  it('lets the whole staff read the panel documentation, and nobody else', async () => {
    const helper = seeded('helper');
    expect((await read('admin_docs', helper.headers)).status).toBe(200);
    expect(codeOf(await read('admin_docs', helper.session))).toBe('2FA_REQUIRED');

    const { headers } = seeded('founder');
    expect((await read('admin_docs', headers)).status).toBe(403);
  });
});

describe('gacha of other people', () => {
  const REQUEST_ID = crypto.randomUUID();
  const roll = (headers: Record<string, string>, body: object = {}) =>
    request(app)
      .post('/api/gacha/roll')
      .set(headers)
      .send({ requestId: REQUEST_ID, tierId: 'bronze', ...body });
  const spyRoll = () => vi.spyOn(gachaService, 'rollGacha').mockResolvedValue({} as never);

  it.each(['history', 'status'])('%s needs rewards.manage and the second factor', async (view) => {
    vi.spyOn(gachaService, 'getHistory').mockResolvedValue([] as never);
    vi.spyOn(gachaService, 'getGachaStatus').mockResolvedValue({} as never);
    const read = (headers: Record<string, string>, id = STRANGER_ID) =>
      request(app).get(`/api/gacha/${view}/${id}`).set(headers);

    const admin = signInAs('admin');
    expect((await read(admin.headers)).status).toBe(200);
    expect(codeOf(await read(admin.session))).toBe('2FA_REQUIRED');

    const developer = signInAs('developer');
    expect((await read(developer.headers)).status).toBe(403);
    expect((await read(developer.session, developer.userId)).status).toBe(200);
  });

  it('charges the staff like any player when they just play', async () => {
    const { headers, userId } = signInAs('owner');
    const rollGacha = spyRoll();

    expect((await roll(headers, { userId })).status).toBe(200);

    const [, targetId, , , isAdmin] = rollGacha.mock.calls[0];
    expect(targetId).toBe(userId);
    expect(isAdmin).toBe(false);
  });

  it.each([true, false])(
    'lets the staff play without a second factor (enrolled: %s)',
    async (enrolled) => {
      const { session, userId } = signInAs('admin', { enrolled });
      const rollGacha = spyRoll();

      expect((await roll(session)).status).toBe(200);
      expect((await roll(session, { userId })).status).toBe(200);
      expect(rollGacha.mock.calls.map((call) => [call[1], call[4]])).toEqual([
        [userId, false],
        [userId, false],
      ]);
    },
  );

  it.each([{ userId: STRANGER_ID }, { testResult: 'win' }, { forceDeduction: false }])(
    'a test roll with %j needs rewards.manage and the second factor',
    async (overrides) => {
      const rollGacha = spyRoll();

      const { headers, session } = signInAs('admin');
      const refused = await roll(session, overrides);
      expect(refused.status).toBe(403);
      expect(codeOf(refused)).toBe('2FA_REQUIRED');
      expect(rollGacha).not.toHaveBeenCalled();

      expect((await roll(headers, overrides)).status).toBe(200);
      expect(rollGacha.mock.calls[0][4]).toBe(true);
    },
  );

  it('ignores the test options of anyone else, as before', async () => {
    const { headers, userId } = signInAs('user');
    const rollGacha = spyRoll();

    await roll(headers, { userId: STRANGER_ID, testResult: 'win', forceDeduction: false });

    const [, targetId, , , isAdmin, testResult] = rollGacha.mock.calls[0];
    expect([targetId, isAdmin, testResult]).toEqual([userId, false, undefined]);
  });
});

describe('POST /api/minecraft/link/init for another account', () => {
  const init = (headers: Record<string, string>) =>
    request(app).post('/api/minecraft/link/init').set(headers).send({ userId: STRANGER_ID });
  const spyInsert = () =>
    vi.spyOn(pool, 'execute').mockResolvedValue([{ affectedRows: 1 }, []] as never);
  const linkedId = (execute: ReturnType<typeof spyInsert>) =>
    (execute.mock.calls[0][1] as unknown[])[2];

  it.each(['mod', 'moderator', 'admin', 'owner', 'neroferno'])(
    'the %s role may do it once verified',
    async (role) => {
      const { headers } = signInAs(role);
      const execute = spyInsert();

      expect((await init(headers)).status).toBe(200);
      expect(linkedId(execute)).toBe(STRANGER_ID);
    },
  );

  it.each(['user', 'helper', 'staff', 'developer'])(
    'the %s role only gets a code for itself',
    async (role) => {
      const { headers, userId } = signInAs(role);
      const execute = spyInsert();

      expect((await init(headers)).status).toBe(200);
      expect(linkedId(execute)).toBe(userId);
    },
  );

  it('asks a moderator for the second factor instead of linking the wrong account', async () => {
    const { session } = signInAs('moderator');
    const execute = spyInsert();

    expect(codeOf(await init(session))).toBe('2FA_REQUIRED');
    expect(execute).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    'lets a moderator link their own account without a second factor (enrolled: %s)',
    async (enrolled) => {
      const { session, userId } = signInAs('moderator', { enrolled });
      const execute = spyInsert();
      const initOwn = (body: object) =>
        request(app).post('/api/minecraft/link/init').set(session).send(body);

      expect((await initOwn({})).status).toBe(200);
      expect((await initOwn({ userId })).status).toBe(200);
      expect(execute.mock.calls.map((call) => (call[1] as unknown[])[2])).toEqual([userId, userId]);
    },
  );
});

describe('POST /api/uploads/image', () => {
  const upload = (headers: Record<string, string>, bucket: string) =>
    request(app)
      .post('/api/uploads/image')
      .set(headers)
      .field('bucket', bucket)
      .attach('file', PNG, { filename: 'a.png', contentType: 'image/png' });
  const spyStorage = () => {
    const store = vi.fn().mockResolvedValue({ error: null });
    vi.spyOn(supabase.storage, 'from').mockReturnValue({
      upload: store,
      getPublicUrl: () => ({ data: { publicUrl: 'https://cdn.test/a.png' } }),
    } as never);
    return store;
  };

  it.each(['avatars', 'forum-uploads'])(
    '%s accepts any player without a second factor',
    async (bucket) => {
      const { session } = signInAs('user', { enrolled: false });
      const store = spyStorage();

      expect((await upload(session, bucket)).status).toBe(200);
      expect(store).toHaveBeenCalledOnce();
    },
  );

  it.each([
    ['content', 'admin', true],
    ['content', 'developer', true],
    ['content', 'moderator', false],
    ['admin-assets', 'admin', true],
    ['admin-assets', 'developer', true],
    ['admin-assets', 'helper', false],
    ['medals', 'developer', true],
    ['medals', 'owner', true],
    ['medals', 'admin', false],
    ['medals', 'user', false],
  ])('%s for the verified %s role: %s', async (bucket, role, isAllowed) => {
    const { headers } = signInAs(role);
    const store = spyStorage();

    expect((await upload(headers, bucket)).status).toBe(isAllowed ? 200 : 403);
    expect(store).toHaveBeenCalledTimes(isAllowed ? 1 : 0);
  });

  it('does not store site content before the second factor', async () => {
    const { session } = signInAs('owner');
    const store = spyStorage();

    expect(codeOf(await upload(session, 'content'))).toBe('2FA_REQUIRED');
    expect(store).not.toHaveBeenCalled();
  });
});

describe('GET /api/users/profile/:username/full', () => {
  const walletFor = async (headers: Record<string, string>) => {
    vi.spyOn(userService, 'getPublicProfile').mockResolvedValue({
      id: STRANGER_ID,
      username: 'Target',
    } as never);
    vi.spyOn(userService, 'getLinkedMinecraftUuid').mockResolvedValue('mc-uuid');
    vi.spyOn(playerStatsService, 'getMoney').mockResolvedValue(500 as never);
    vi.spyOn(playerStatsService, 'getPlayerStats').mockResolvedValue(null as never);
    const res = await request(app).get('/api/users/profile/Target/full').set(headers);
    expect(res.status).toBe(200);
    return res.body.data.wallet;
  };

  it.each([
    ['admin', true],
    ['developer', true],
    ['owner', true],
    ['moderator', false],
    ['helper', false],
    ['user', false],
  ])('shows the wallet to the verified %s role: %s', async (role, isVisible) => {
    expect(await walletFor(signInAs(role).headers)).toEqual(isVisible ? { coins: 500 } : undefined);
  });

  it('hides the wallet before the second factor and from anonymous visitors', async () => {
    expect(await walletFor(signInAs('admin').session)).toBeUndefined();
    expect(await walletFor({})).toBeUndefined();
  });

  it('shows their own wallet to anyone', async () => {
    const { session } = signInAs('user', { id: STRANGER_ID, enrolled: false });

    expect(await walletFor(session)).toEqual({ coins: 500 });
  });
});
