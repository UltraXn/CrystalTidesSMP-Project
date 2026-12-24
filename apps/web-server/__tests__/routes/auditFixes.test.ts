import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import app from '../../app.js';
import supabase from '../../config/supabaseClient.js';
import pool from '../../config/database.js';
import * as commandService from '../../services/commandService.js';
import * as logService from '../../services/logService.js';
import { rollGacha } from '../../services/gachaService.js';
import { authorizeCommand } from '../../utils/commandPolicy.js';
import { detectImageType, uploadImage } from '../../services/imageUploadService.js';
import { signInAs } from '../helpers/signInAs.js';
import { SERVICE_ROLE } from '../../utils/roleUtils.js';

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const TEST_SIGNING_KEY = 'a'.repeat(32);

/**
 * Evaluates Caddy's `(anti_fuzzing)` snippet with real Caddy matcher semantics:
 * directives inside a single `@matcher { ... }` block combine with AND;
 * separate `respond @matcher 404` rules combine with OR.
 */
function buildCaddyAntiFuzzingEvaluator(caddyfileContent: string): (requestPath: string) => boolean {
  const snippetMatch = caddyfileContent.match(/\(anti_fuzzing\)\s*\{([\s\S]*?)\n\}/);
  if (!snippetMatch) throw new Error('Missing (anti_fuzzing) snippet in Caddyfile');
  const snippet = snippetMatch[1];

  const matchers = new Map<string, Array<(p: string) => boolean>>();
  const blockRegex = /@(\w+)\s*\{([\s\S]*?)\}/g;
  for (const match of snippet.matchAll(blockRegex)) {
    const [, name, body] = match;
    const predicates: Array<(p: string) => boolean> = [];
    for (const rawLine of body.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      if (line.startsWith('path_regexp ')) {
        const tokens = line.split(/\s+/);
        // Caddy syntax: path_regexp [name] <pattern>
        const pattern = tokens.length >= 3 ? tokens[2] : tokens[1];
        const regex = new RegExp(pattern);
        predicates.push((p) => regex.test(p));
      } else if (line.startsWith('path ')) {
        const globs = line.slice('path '.length).trim().split(/\s+/);
        const globRegexes = globs.map(
          (g) =>
            new RegExp(
              '^' +
                g
                  .replace(/[.+^${}()|[\]\\]/g, '\\$&')
                  .replace(/\*/g, '.*') +
                '$',
            ),
        );
        // Within a single `path` directive, multiple path arguments are ORed by Caddy.
        predicates.push((p) => globRegexes.some((rx) => rx.test(p)));
      }
    }
    matchers.set(name, predicates);
  }

  const responded404 = [...snippet.matchAll(/respond\s+@(\w+)\s+404\b/g)].map(
    (m) => m[1],
  );
  if (responded404.length === 0) {
    throw new Error('No `respond @matcher 404` directives found in (anti_fuzzing)');
  }

  return (requestPath: string) =>
    responded404.some((name) => {
      const preds = matchers.get(name);
      return Boolean(preds && preds.length > 0 && preds.every((pred) => pred(requestPath)));
    });
}

function makeFreeRollClaimsTable(pgError: { code: string; message: string }) {
  const emptyResult = async () => ({ data: null, error: null });
  const errorResult = async () => ({ data: null, error: pgError });
  const emptyChain = { eq: () => ({ maybeSingle: emptyResult }) };
  return {
    select: () => ({ eq: () => emptyChain }),
    insert: () => ({ select: () => ({ maybeSingle: errorResult }) }),
  };
}

function makeFallbackGachaTable() {
  const emptyList = async () => ({ data: [], error: null });
  const zeroBalance = async () => ({ data: { killucoins: 0 }, error: null });
  return {
    select: () => ({
      eq: () => ({
        ilike: () => ({ limit: emptyList }),
        maybeSingle: zeroBalance,
      }),
    }),
  };
}

describe('Audit regression fixes (web-server & deploy)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Upload bucket prototype hardening & GLB/glTF magic bytes', () => {
    it.each(['toString', 'constructor', '__proto__', 'valueOf'])(
      'rejects prototype property bucket %s via HTTP and service',
      async (bucket) => {
        const { headers } = signInAs('user');
        const res = await request(app)
          .post('/api/uploads/image')
          .set(headers)
          .field('bucket', bucket)
          .attach('file', PNG_BYTES, { filename: 'a.png', contentType: 'image/png' });

        expect(res.status).toBe(400);
        await expect(
          uploadImage({ buffer: PNG_BYTES, bucket, userId: 'u1' }),
        ).rejects.toThrow('Bucket not allowed');
      },
    );

    it('detects real GLB 2.0 header and valid glTF JSON while rejecting gTF2 and arbitrary JSON', () => {
      const validGlb = Buffer.from([0x67, 0x6c, 0x54, 0x46, 0x02, 0x00, 0x00, 0x00, 0x00, 0x00]);
      expect(detectImageType(validGlb)).toEqual({
        extension: 'glb',
        contentType: 'model/gltf-binary',
      });
      expect(detectImageType(Buffer.from('gTF2'))).toBeNull();
      expect(detectImageType(Buffer.from('{"hello":"world"}'))).toBeNull();
      expect(detectImageType(Buffer.from('{"asset":{"version":"2.0"}}'))).toEqual({
        extension: 'gltf',
        contentType: 'model/gltf+json',
      });
    });
  });

  describe('Command policy C1 controls, exact 447/448 length boundary & chat relay defense', () => {
    it('rejects C1 control characters (0x80-0x9F) matching CrystalCore Java isISOControl', () => {
      expect(authorizeCommand('developer', 'say hola\u0085mundo').allowed).toBe(false);
      expect(authorizeCommand('developer', 'say hola\u009fmundo').allowed).toBe(false);
    });

    it.each([
      'tellraw @a {"text":"click","clickEvent":{"action":"run_command","value":"/op evil"}}',
      'tellraw @a [{"text":"hi","click_event":{"action":"run_command","command":"/op evil"}}]',
      'tellraw @a {"text":"hi","hoverEvent":{"action":"show_text","value":"x"}}',
      'tellraw @a {"selector":"@a"}',
      'tellraw @a {"nbt":"Inventory","entity":"@p"}',
    ])('blocks interactive/selector JSON keys in SERVICE_ROLE chat relay: %s', (cmd) => {
      expect(authorizeCommand(SERVICE_ROLE, cmd).allowed).toBe(false);
    });

    it('allows plain text/color chat relay JSON for SERVICE_ROLE', () => {
      expect(
        authorizeCommand(
          SERVICE_ROLE,
          'tellraw @a [{"text":"[Discord] ","color":"blue"},{"text":"hola"}]',
        ).allowed,
      ).toBe(true);
    });

    it('accepts exact 447-char command (fits 512 signed queue) and rejects 448-char command', async () => {
      const spy = vi
        .spyOn(commandService, 'queueCommand')
        .mockResolvedValue({ success: true, id: 1 });
      const { headers } = signInAs('owner');

      const exact447 = `say ${'a'.repeat(443)}`;
      expect(exact447).toHaveLength(447);
      expect(commandService.encodeQueueCommand(exact447, TEST_SIGNING_KEY)).toHaveLength(512);

      const okRes = await request(app)
        .post('/api/bridge/queue')
        .set(headers)
        .send({ command: exact447 });
      expect(okRes.status).toBe(200);
      expect(spy).toHaveBeenCalledWith(exact447);

      const over448 = `say ${'a'.repeat(444)}`;
      expect(over448).toHaveLength(448);
      const badRes = await request(app)
        .post('/api/bridge/queue')
        .set(headers)
        .send({ command: over448 });
      expect(badRes.status).toBe(400);
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  describe('Minecraft verifyLinkCode rejects web-sourced codes without consuming them', () => {
    beforeEach(() => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('returns 400 on POST /api/minecraft/link and preserves the code when source is web', async () => {
      const executed: string[] = [];
      const conn = {
        query: vi.fn(async (sql: string) =>
          sql.startsWith('SELECT') ? [[], []] : [{ affectedRows: 1 }, []],
        ),
        execute: vi.fn(async (sql: string) => {
          executed.push(sql);
          if (sql.includes('FROM universal_links')) {
            return [
              [
                {
                  source: 'web',
                  source_id: 'user-1',
                  player_name: 'Steve',
                  avatar_url: null,
                  expires_at: Date.now() + 60_000,
                },
              ],
              [],
            ];
          }
          return [{ affectedRows: 1 }, []];
        }),
        beginTransaction: vi.fn(async () => {}),
        commit: vi.fn(async () => {}),
        rollback: vi.fn(async () => {}),
        release: vi.fn(),
      };
      vi.spyOn(pool, 'getConnection').mockResolvedValue(conn as never);

      const { headers } = signInAs('user');
      const res = await request(app)
        .post('/api/minecraft/link')
        .set(headers)
        .send({ code: 'ABC123' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Este código debe canjearse desde Minecraft o Discord.');
      expect(executed.some((sql) => sql.includes('FROM universal_links'))).toBe(true);
      expect(executed.some((sql) => sql.includes('DELETE FROM universal_links'))).toBe(false);
    });

    it('clears displaced owner Supabase Minecraft metadata when another user reclaims the UUID', async () => {
      const updateUserById = vi
        .spyOn(supabase.auth.admin, 'updateUserById')
        .mockResolvedValue({ data: { user: null }, error: null } as never);
      const displacedUserId = 'previous-owner-uuid';
      const mcUuid = '11111111-1111-1111-1111-111111111111';

      const conn = {
        query: vi.fn(async (sql: string) =>
          sql.startsWith('SELECT') ? [[], []] : [{ affectedRows: 1 }, []],
        ),
        execute: vi.fn(async (sql: string) => {
          if (sql.startsWith('SELECT') && sql.includes('FROM universal_links')) {
            return [
              [
                {
                  source: 'minecraft',
                  source_id: mcUuid,
                  player_name: 'Steve',
                  avatar_url: null,
                  expires_at: Date.now() + 60_000,
                },
              ],
              [],
            ];
          }
          if (sql.includes('WHERE web_user_id = ? FOR UPDATE')) return [[], []];
          if (sql.includes('WHERE minecraft_uuid = ? FOR UPDATE')) {
            return [
              [
                {
                  minecraft_uuid: mcUuid,
                  web_user_id: displacedUserId,
                  discord_id: 'disc-old',
                  discord_tag: 'Old#1',
                  gacha_balance: 900,
                  unlocked_tiers: '["gold"]',
                },
              ],
              [],
            ];
          }
          if (sql.includes('FROM web_balance_handoffs')) return [[], []];
          return [{ affectedRows: 1 }, []];
        }),
        beginTransaction: vi.fn(async () => {}),
        commit: vi.fn(async () => {}),
        rollback: vi.fn(async () => {}),
        release: vi.fn(),
      };
      vi.spyOn(pool, 'getConnection').mockResolvedValue(conn as never);

      const { headers } = signInAs('user');
      const res = await request(app)
        .post('/api/minecraft/link')
        .set(headers)
        .send({ code: 'MC1234' });

      expect(res.status).toBe(200);
      expect(updateUserById).toHaveBeenCalledWith(displacedUserId, {
        user_metadata: { minecraft_uuid: null, minecraft_nick: null },
      });
    });
  });

  describe('Gacha free-roll claim fails closed on Postgres errors mentioning gacha_free_roll_claims', () => {
    it.each([
      {
        code: '23505',
        message: 'duplicate key value violates unique constraint "gacha_free_roll_claims_pkey"',
      },
      {
        code: '42501',
        message: 'permission denied for table gacha_free_roll_claims',
      },
    ])('does not grant a free roll when insert fails with Postgres $code', async (pgError) => {
      const receipts = new Map<string, { request_params: string; response: string | null }>();
      const conn = {
        query: async (sql: string) => {
          if (sql.includes('GET_LOCK')) return [[{ acquired: 1 }], []];
          if (sql.includes('RELEASE_LOCK')) return [[{ released: 1 }], []];
          if (sql.includes('FROM linked_accounts')) {
            return [
              [
                {
                  minecraft_uuid: 'uuid-1',
                  minecraft_name: 'Steve',
                  gacha_balance: 0,
                  unlocked_tiers: '["bronze"]',
                },
              ],
              [],
            ];
          }
          return [{ affectedRows: 1 }, []];
        },
        execute: async (sql: string, params: unknown[] = []) => {
          const norm = sql.replace(/\s+/g, ' ').trim();
          if (norm.startsWith('INSERT INTO gacha_roll_receipts')) {
            const key = `${params[0]}:${params[1]}`;
            if (!receipts.has(key)) {
              receipts.set(key, { request_params: String(params[2]), response: null });
            }
            return [{ affectedRows: 1 }, []];
          }
          if (norm.includes('FROM gacha_roll_receipts')) {
            const receipt = receipts.get(`${params[0]}:${params[1]}`);
            return [receipt ? [{ ...receipt }] : [], []];
          }
          return [{ affectedRows: 1 }, []];
        },
        beginTransaction: async () => {},
        commit: async () => {},
        rollback: async () => {},
        release: () => {},
        destroy: () => {},
      };
      vi.spyOn(pool, 'getConnection').mockResolvedValue(conn as never);

      vi.spyOn(supabase, 'from').mockImplementation((table: string) =>
        (table === 'gacha_free_roll_claims'
          ? makeFreeRollClaimsTable(pgError)
          : makeFallbackGachaTable()) as never,
      );

      await expect(
        rollGacha({ actorId: 'user-1', requestId: crypto.randomUUID() }, 'user-1', 'bronze', 1),
      ).rejects.toThrow(/Insufficient/i);
    });
  });

  describe('Settings update never logs secret values and survives audit log failures', () => {
    it('omits setting value from system_logs and returns 200 even if logService.createLog rejects', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const { headers, db } = signInAs('developer');
      const secretValue = 'TOP_SECRET_WEBHOOK_999';

      const res = await request(app)
        .put('/api/settings/discord_webhook_secret')
        .set(headers)
        .send({ value: secretValue });

      expect(res.status).toBe(200);
      await vi.waitFor(() =>
        expect(db.rows('system_logs').some((r) => r.action === 'UPDATE_SETTING')).toBe(true),
      );
      const auditEntry = db.rows('system_logs').find((r) => r.action === 'UPDATE_SETTING');
      expect(String(auditEntry?.details)).toContain('discord_webhook_secret');
      expect(String(auditEntry?.details)).not.toContain(secretValue);

      vi.spyOn(logService, 'createLog').mockRejectedValueOnce(new Error('audit db offline'));
      const resAfterAuditFail = await request(app)
        .put('/api/settings/discord_webhook_secret')
        .set(headers)
        .send({ value: 'another-secret' });

      expect(resAfterAuditFail.status).toBe(200);
    });
  });

  describe('News drafts are hidden from non-managers and do not increment views', () => {
    it('hides Draft from anonymous & regular users without bumping views, but shows to news.manage', async () => {
      vi.spyOn(supabase, 'from').mockReturnValueOnce({
        select: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({
            data: [
              { id: 1, title: 'Public', status: 'Published', comments: [{ count: 0 }] },
              { id: 2, title: 'Secret Draft', status: 'Draft', comments: [{ count: 0 }] },
            ],
            error: null,
          }),
        }),
      } as unknown as ReturnType<typeof supabase.from>);

      const listRes = await request(app).get('/api/news');
      expect(listRes.status).toBe(200);
      expect(listRes.body).toHaveLength(1);
      expect(listRes.body[0].title).toBe('Public');

      const updateSpy = vi.fn();
      vi.spyOn(supabase, 'from').mockImplementationOnce(
        () =>
          ({
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: 2, title: 'Secret Draft', status: 'Draft', views: 0 },
                  error: null,
                }),
              }),
            }),
            update: updateSpy,
          }) as never,
      );

      const anonDetail = await request(app).get('/api/news/2');
      expect(anonDetail.status).toBe(404);
      expect(updateSpy).not.toHaveBeenCalled();

      // Authenticated regular player still cannot read drafts
      const { headers: playerHeaders, db: playerDb } = signInAs('user');
      playerDb.setRows('news', [{ id: '2', title: 'Secret Draft', status: 'Draft', views: 0 }]);
      const playerDetail = await request(app).get('/api/news/2').set(playerHeaders);
      expect(playerDetail.status).toBe(404);

      // Staff without news.manage (developer) still cannot read drafts
      const { headers: devHeaders, db: devDb } = signInAs('developer');
      devDb.setRows('news', [{ id: '2', title: 'Secret Draft', status: 'Draft', views: 0 }]);
      const devDetail = await request(app).get('/api/news/2').set(devHeaders);
      expect(devDetail.status).toBe(404);

      // Staff with news.manage + 2FA (admin) can read drafts
      const { headers: adminHeaders, db: adminDb } = signInAs('admin');
      adminDb.setRows('news', [{ id: '2', title: 'Secret Draft', status: 'Draft', views: 0 }]);
      const adminDetail = await request(app).get('/api/news/2').set(adminHeaders);
      expect(adminDetail.status).toBe(200);
      expect(adminDetail.body.title).toBe('Secret Draft');
    });
  });

  describe('Caddyfile anti_fuzzing blocks dotfiles and sensitive extensions independently (OR semantics)', () => {
    const caddyPath = path.resolve(process.cwd(), '../../deploy/oracle-cloud/Caddyfile');
    const isBlockedByCaddy = buildCaddyAntiFuzzingEvaluator(fs.readFileSync(caddyPath, 'utf8'));

    it.each([
      '/.git/config',
      '/.env',
      '/.htaccess',
      '/dump.sql',
      '/backup.bak',
      '/app.log',
      '/tls.key',
      '/server.pem',
      '/data.sqlite3',
      '/config.env.local',
    ])('blocks sensitive/dotfile path %s with 404', (badPath) => {
      expect(isBlockedByCaddy(badPath)).toBe(true);
    });

    it.each([
      '/.well-known/acme-challenge/token123',
      '/api/news',
      '/index.html',
      '/assets/app.js',
    ])('allows legitimate path %s', (goodPath) => {
      expect(isBlockedByCaddy(goodPath)).toBe(false);
    });
  });
});
