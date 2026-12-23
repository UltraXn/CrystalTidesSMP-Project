import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import * as logService from '../../services/logService.js';

const FOREIGN = 'https://evil.example';
const OWN = 'https://crystaltidessmp.net';

// Any write route works: the guard runs before routing.
const register = () => request(app).post('/api/auth/register');

describe('rejectCrossSiteWrites (CSRF)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('refuses a write sent by a browser from another site', async () => {
    const res = await register().set({ Origin: FOREIGN, 'Sec-Fetch-Site': 'cross-site' }).send({});

    expect(res.status).toBe(403);
  });

  it('refuses a foreign Origin even without Fetch Metadata (older browsers)', async () => {
    const res = await register().set({ Origin: FOREIGN }).send({});

    expect(res.status).toBe(403);
  });

  it('refuses the opaque "null" origin (sandboxed iframes, file:// pages)', async () => {
    const res = await register().set({ Origin: 'null' }).send({});

    expect(res.status).toBe(403);
  });

  it('lets the own front end through, also from the second domain', async () => {
    for (const origin of [OWN, 'https://crystaltides.net']) {
      const res = await register().set({ Origin: origin, 'Sec-Fetch-Site': 'cross-site' }).send({});
      expect(res.status, origin).not.toBe(403);
    }
  });

  it('lets server-to-server callers through (no Origin, no Sec-Fetch-Site)', async () => {
    const res = await register().send({});

    expect(res.status).not.toBe(403);
  });

  it('never blocks reads', async () => {
    const res = await request(app)
      .get('/api/gacha/tiers')
      .set({ Origin: FOREIGN, 'Sec-Fetch-Site': 'cross-site' });

    expect(res.status).toBe(200);
  });
});

describe('the www host, which serves the same site', () => {
  const WWW = 'https://www.crystaltidessmp.net';

  it('may write', async () => {
    const res = await register().set({ Origin: WWW, 'Sec-Fetch-Site': 'same-site' }).send({});

    expect(res.status).toBe(400);
  });

  it('may read the answers and send the cookie of the second factor', async () => {
    const res = await request(app)
      .options('/api/admin/access')
      .set({ Origin: WWW, 'Access-Control-Request-Method': 'GET' });

    expect(res.headers['access-control-allow-origin']).toBe(WWW);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it.each([
    'http://www.crystaltidessmp.net',
    'https://www.crystaltidessmp.net.evil.example',
    'https://evil-crystaltidessmp.net',
    'https://panel.crystaltidessmp.net',
    'https://www.crystaltidessmp.net:8443',
  ])('does not open the door to %s', async (origin) => {
    const write = await register().set({ Origin: origin, 'Sec-Fetch-Site': 'same-site' }).send({});
    const read = await request(app).get('/api/gacha/tiers').set({ Origin: origin });

    expect(write.status).toBe(403);
    expect(read.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('the crash reports of Launcher Lite', () => {
  const CRASH_REPORT = '/api/launcher/crash-report';
  const report = { crashType: 'OUT_OF_MEMORY', title: 'Out of memory' };
  const preflight = (path: string, origin: string) =>
    request(app).options(path).set({
      Origin: origin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type',
    });
  const send = (path: string, origin: string) =>
    request(app).post(path).set({ Origin: origin, 'Sec-Fetch-Site': 'cross-site' });

  beforeEach(() => {
    vi.spyOn(logService, 'createLog').mockResolvedValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe.each(['http://tauri.localhost', 'tauri://localhost'])('from %s', (origin) => {
    it('passes the preflight, without credentials', async () => {
      const res = await preflight(CRASH_REPORT, origin);

      expect(res.headers['access-control-allow-origin']).toBe(origin);
      expect(res.headers['access-control-allow-methods']).toBe('POST');
      expect(res.headers['access-control-allow-headers']).toBe('Content-Type');
      expect(res.headers['access-control-allow-credentials']).toBeUndefined();
    });

    it('stores the report and lets the launcher read the answer', async () => {
      const res = await send(CRASH_REPORT, origin).send(report);

      expect(res.status).toBe(201);
      expect(res.headers['access-control-allow-origin']).toBe(origin);
      expect(logService.createLog).toHaveBeenCalledOnce();
    });

    it('still validates the report', async () => {
      const res = await send(CRASH_REPORT, origin).send({ ...report, title: '' });

      expect(res.status).toBe(400);
    });

    it.each(['/api/auth/register', '/api/launcher', `${CRASH_REPORT}/other`, '/api/suggestions'])(
      'is refused on %s',
      async (path) => {
        const allowed = await preflight(path, origin);
        const write = await send(path, origin).send(report);

        expect(allowed.headers['access-control-allow-origin']).toBeUndefined();
        expect(write.status).toBe(403);
        expect(write.headers['access-control-allow-origin']).toBeUndefined();
      },
    );

    it('cannot read other routes', async () => {
      const res = await request(app).get('/api/launcher/versions').set({ Origin: origin });

      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  it.each([
    FOREIGN,
    'null',
    'https://tauri.localhost',
    'http://tauri.localhost:8080',
    'http://tauri.localhost.evil.example',
  ])('are refused from %s', async (origin) => {
    const allowed = await preflight(CRASH_REPORT, origin);
    const write = await send(CRASH_REPORT, origin).send(report);

    expect(allowed.headers['access-control-allow-origin']).toBeUndefined();
    expect(write.status).toBe(403);
    expect(logService.createLog).not.toHaveBeenCalled();
  });

  it('keep the usual rules for the website', async () => {
    const res = await preflight(CRASH_REPORT, OWN);

    expect(res.headers['access-control-allow-origin']).toBe(OWN);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });
});

describe('the origins of local development', () => {
  const LOCAL = ['http://localhost:3000', 'http://localhost:5173'];
  const originsIn = async (environment: string) => {
    vi.stubEnv('NODE_ENV', environment);
    vi.resetModules();
    return (await import('../../middleware/csrfGuard.js')).ALLOWED_ORIGINS;
  };

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('are refused in production', async () => {
    const origins = await originsIn('production');

    expect(origins).toContain(OWN);
    expect(origins.filter((origin) => !origin.startsWith('https://'))).toEqual([]);
  });

  it('are allowed anywhere else', async () => {
    expect(await originsIn('development')).toEqual(expect.arrayContaining(LOCAL));
  });
});

describe('form-encoded bodies', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('are not parsed on regular API routes (what a cross-site <form> sends)', async () => {
    const res = await register()
      .type('form')
      .send({ email: 'victim@example.test', password: 'Password123!', username: 'victim' });

    // Validation fails because the body was never parsed.
    expect(res.status).toBe(400);
  });

  it('are still parsed on the Ko-Fi webhook', async () => {
    // Valid token, incomplete payload: 400 from the schema means the form was read;
    // an unparsed body would fail the token check first (403).
    const res = await request(app)
      .post('/api/webhooks/kofi')
      .type('form')
      .send({ data: JSON.stringify({ verification_token: process.env.KOFI_VERIFICATION_TOKEN }) });

    expect(res.status).toBe(400);
  });
});
