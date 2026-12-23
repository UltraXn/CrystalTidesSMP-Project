import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import supabase from '../../config/supabaseClient.js';
import * as commandService from '../../services/commandService.js';
import * as r2Service from '../../services/r2Service.js';
import { signInAs } from '../helpers/signInAs.js';

type Headers = Record<string, string>;

const JAR = { filename: 'mod.jar', contentType: 'application/java-archive' };
const PNG = { filename: 'a.png', contentType: 'image/png' };
const ZIP_BYTES = Buffer.from('PK\u0003\u0004mod');
const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const MEGABYTE = 1024 * 1024;

const uploadMod = (headers: Headers, bytes = ZIP_BYTES, file = JAR) =>
  request(app).post('/api/admin/upload-mod').set(headers).attach('file', bytes, file);
const uploadImage = (headers: Headers, bucket: string, bytes = PNG_BYTES, file = PNG) =>
  request(app)
    .post('/api/uploads/image')
    .set(headers)
    .field('bucket', bucket)
    .attach('file', bytes, file);

let storeMod: ReturnType<typeof vi.spyOn>;
let queueCommand: ReturnType<typeof vi.spyOn>;
const storeImage = vi.fn();

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  storeMod = vi.spyOn(r2Service, 'uploadFile').mockResolvedValue('https://mods.test/a.jar');
  queueCommand = vi
    .spyOn(commandService, 'queueCommand')
    .mockResolvedValue({ success: true, id: 1 });
  storeImage.mockReset().mockResolvedValue({ error: null });
  vi.spyOn(supabase.storage, 'from').mockReturnValue({
    upload: storeImage,
    getPublicUrl: () => ({ data: { publicUrl: 'https://cdn.test/a.png' } }),
  } as unknown as ReturnType<typeof supabase.storage.from>);
});

describe('POST /api/admin/upload-mod', () => {
  // The file is invalid on purpose: a 400 would mean that somebody looked at it.
  it.each([
    ['a visitor', () => ({}), 401],
    ['a player', () => signInAs('user').headers, 403],
    ['a role without settings.write', () => signInAs('admin').headers, 403],
    ['a developer before the second factor', () => signInAs('developer').session, 403],
  ] as const)('refuses %s before reading the file', async (_who, signIn, status) => {
    const res = await uploadMod(signIn(), Buffer.from('x'), {
      filename: 'a.exe',
      contentType: 'application/x-msdownload',
    });

    expect(res.status).toBe(status);
    expect(storeMod).not.toHaveBeenCalled();
  });

  it.each([
    ['another extension', ZIP_BYTES, { ...JAR, filename: 'mod.jar.exe' }],
    ['another type', ZIP_BYTES, { ...JAR, contentType: 'text/html' }],
    ['a jar that is not a zip', Buffer.from('<html></html>'), JAR],
  ])('answers 400 to %s and stores nothing', async (_what, bytes, file) => {
    const res = await uploadMod(signInAs('developer').headers, bytes, file);

    expect(res.status).toBe(400);
    expect(storeMod).not.toHaveBeenCalled();
  });

  it('answers 413 above 50 MB and stores nothing', async () => {
    const tooLarge = Buffer.alloc(50 * MEGABYTE + 1, ZIP_BYTES);

    const res = await uploadMod(signInAs('developer').headers, tooLarge);

    expect(res.status).toBe(413);
    expect(storeMod).not.toHaveBeenCalled();
  });

  it('answers 400 to a second file and to another field', async () => {
    const { headers } = signInAs('developer');

    const two = await uploadMod(headers).attach('file', ZIP_BYTES, JAR);
    const other = await request(app)
      .post('/api/admin/upload-mod')
      .set(headers)
      .attach('other', ZIP_BYTES, JAR);

    expect([two.status, other.status]).toEqual([400, 400]);
    expect(storeMod).not.toHaveBeenCalled();
  });

  it('allows 20 per hour', async () => {
    const { headers } = signInAs('developer');
    const statuses: number[] = [];
    for (let upload = 0; upload < 21; upload++) statuses.push((await uploadMod(headers)).status);

    expect(statuses.slice(0, 20).every((status) => status === 200)).toBe(true);
    expect(statuses[20]).toBe(429);
  });
});

describe('POST /api/uploads/image', () => {
  it.each([
    ['another type', PNG_BYTES, { filename: 'a.svg', contentType: 'image/svg+xml' }, 400],
    ['a page that says it is a PNG', Buffer.from('<html></html>'), PNG, 400],
    ['more than 6 MB', Buffer.alloc(6 * MEGABYTE + 1, PNG_BYTES), PNG, 413],
  ])('refuses %s', async (_what, bytes, file, status) => {
    const res = await uploadImage(signInAs('user').headers, 'avatars', bytes, file);

    expect(res.status).toBe(status);
    expect(storeImage).not.toHaveBeenCalled();
  });

  it.each([
    ['JSON', Buffer.from('{"any":"document"}')],
    ['a 3D model', Buffer.from('glTF\u0002\u0000\u0000\u0000')],
    ['a 3D model, as the server spells it', Buffer.from('gTF2')],
  ])('does not let a player host %s as an image', async (_what, bytes) => {
    for (const bucket of ['avatars', 'forum-uploads']) {
      const res = await uploadImage(signInAs('user').headers, bucket, bytes);
      expect(res.status, bucket).toBe(400);
    }
    expect(storeImage).not.toHaveBeenCalled();
  });

  it('allows 30 per hour', async () => {
    const { headers } = signInAs('user');
    const statuses: number[] = [];
    for (let upload = 0; upload < 31; upload++) {
      statuses.push((await uploadImage(headers, 'avatars')).status);
    }

    expect(statuses.slice(0, 30).every((status) => status === 200)).toBe(true);
    expect(statuses[30]).toBe(429);
  });
});

describe('console commands', () => {
  const ban = (headers: Headers) =>
    request(app)
      .post('/api/tickets/ban')
      .set(headers)
      .send({ username: 'Griefer', reason: 'Rompe las casas ajenas' });
  const say = (headers: Headers) =>
    request(app).post('/api/bridge/queue').set(headers).send({ command: 'say hola' });

  it.each([
    ['the console', say, 'developer'],
    ['a ban', ban, 'moderator'],
  ])('%s waits for the second factor', async (_what, send, role) => {
    const res = await send(signInAs(role).session);

    expect(res.status).toBe(403);
    expect(queueCommand).not.toHaveBeenCalled();
  });

  // The IP changes: the budget belongs to the person.
  const sendMany = async (send: typeof say, headers: Headers, count: number) => {
    const statuses: number[] = [];
    for (let index = 0; index < count; index++) {
      const address = `203.0.113.${index}`;
      statuses.push((await send({ ...headers, 'X-Forwarded-For': address })).status);
    }
    return statuses;
  };

  it.each([
    ['the console', say, 'developer'],
    ['bans', ban, 'moderator'],
  ])('%s: 60 every 10 minutes', async (_what, send, role) => {
    const statuses = await sendMany(send, signInAs(role).headers, 61);

    expect(statuses.slice(0, 60).every((status) => status === 200)).toBe(true);
    expect(statuses[60]).toBe(429);
    expect(queueCommand).toHaveBeenCalledTimes(60);
  });

  it('the chat of the bot has no budget of its own to run out of', async () => {
    vi.stubEnv('BOT_API_KEY', 'test-bot-key-for-limits');
    const relay = (headers: Headers) =>
      request(app)
        .post('/api/bridge/queue')
        .set(headers)
        .send({ command: 'tellraw @a {"text":"hola"}' });

    const statuses = await sendMany(relay, { Authorization: 'Bearer test-bot-key-for-limits' }, 61);
    vi.unstubAllEnvs();

    expect(new Set(statuses)).toEqual(new Set([200]));
  });
});
