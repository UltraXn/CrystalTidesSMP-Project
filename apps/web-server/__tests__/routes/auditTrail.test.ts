import { describe, it, expect, vi, beforeEach } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import app from '../../app.js';
import * as commandService from '../../services/commandService.js';
import * as r2Service from '../../services/r2Service.js';
import type { FakeSupabase } from '../helpers/fakeSupabase.js';
import { signInAs } from '../helpers/signInAs.js';

const EXECUTED = 'ADMIN/ACTION_EXECUTED';
const FORBIDDEN = 'SECURITY/FORBIDDEN_ACTION';

interface AuditDetails {
  path: string;
  method: string;
  permission?: string;
  result?: string;
  status?: number;
  requestId?: string;
}

const entries = (db: FakeSupabase, action: string) =>
  db.rows('system_logs').filter((row) => row.action === action);
const detailsOf = (row: Record<string, unknown>) => JSON.parse(String(row.details)) as AuditDetails;
const onlyEntry = async (db: FakeSupabase, action = EXECUTED) => {
  await vi.waitFor(() => expect(entries(db, action)).toHaveLength(1));
  const [row] = entries(db, action);
  return { row, details: detailsOf(row) };
};

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('every privileged change leaves who, what, on what, how it ended and which request', () => {
  it('when it works', async () => {
    const { headers, db, userId } = signInAs('admin', { username: 'Alicia' });

    const res = await request(app).delete('/api/suggestions/7?note=private').set(headers);

    expect(res.status).toBe(200);
    const { row, details } = await onlyEntry(db);
    expect(row).toMatchObject({ user_id: userId, username: 'Alicia', source: 'security-auditor' });
    expect(details).toMatchObject({
      permission: 'moderation.manage',
      method: 'DELETE',
      path: '/api/suggestions/7',
      result: 'ok',
      status: 200,
      requestId: res.headers['x-request-id'],
    });
  });

  it('when it fails', async () => {
    vi.spyOn(commandService, 'queueCommand').mockResolvedValue({ success: false, error: 'down' });
    const { headers, db } = signInAs('moderator');

    const res = await request(app)
      .post('/api/tickets/ban')
      .set(headers)
      .send({ username: 'Griefer', reason: 'Rompe las casas ajenas' });

    expect(res.status).toBe(500);
    expect((await onlyEntry(db)).details).toMatchObject({
      path: '/api/tickets/ban',
      result: 'failed',
      status: 500,
      requestId: res.headers['x-request-id'],
    });
  });

  it('when the caller hangs up to leave no trace', async () => {
    let finishUpload = () => {};
    const uploading = vi.spyOn(r2Service, 'uploadFile').mockImplementation(
      () =>
        new Promise((resolve) => {
          finishUpload = () => resolve('https://mods.test/a.jar');
        }),
    );
    const { headers, db } = signInAs('developer');
    const server = http.createServer(app).listen(0);
    const { port } = server.address() as AddressInfo;
    const body = [
      '--x',
      'Content-Disposition: form-data; name="file"; filename="a.jar"',
      'Content-Type: application/java-archive',
      '',
      'PK\u0003\u0004mod',
      '--x--',
      '',
    ].join('\r\n');
    const call = http.request({
      port,
      method: 'POST',
      path: '/api/admin/upload-mod',
      headers: { ...headers, 'Content-Type': 'multipart/form-data; boundary=x' },
    });
    call.on('error', () => {});
    call.end(body);
    await vi.waitFor(() => expect(uploading).toHaveBeenCalledOnce());

    call.destroy();

    expect((await onlyEntry(db)).details).toMatchObject({
      path: '/api/admin/upload-mod',
      result: 'aborted',
    });
    finishUpload();
    server.close();
  });

  it('never keeps the body, the session or the second factor', async () => {
    const { headers, db } = signInAs('owner');

    await request(app)
      .post('/api/staff/notes')
      .set(headers)
      .send({ text: 'the password is hunter2' });

    const { row } = await onlyEntry(db);
    const text = JSON.stringify(row);
    expect(text).not.toContain('hunter2');
    expect(text).not.toContain(headers.Authorization.replace('Bearer ', ''));
    expect(text).not.toContain(headers['x-admin-token']);
  });

  it('but reading does not fill the log', async () => {
    const { headers, db } = signInAs('owner');

    expect((await request(app).get('/api/staff/notes').set(headers)).status).toBe(200);
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(db.rows('system_logs')).toHaveLength(0);
  });
});

describe('moderating what somebody else wrote', () => {
  const COMMENT = { id: '5', user_id: 'somebody-else' };
  const remove = (headers: Record<string, string>) =>
    request(app).delete('/api/news/comments/5').set(headers);

  it('is recorded too', async () => {
    const { headers, db, userId } = signInAs('moderator');
    db.rows('comments').push({ ...COMMENT });

    const res = await remove(headers);

    expect(res.status).toBe(200);
    const { row, details } = await onlyEntry(db);
    expect(row.user_id).toBe(userId);
    expect(details).toMatchObject({
      permission: 'moderation.manage',
      path: '/api/news/comments/5',
      result: 'ok',
    });
  });

  it('is not confused with removing your own', async () => {
    const { headers, db, userId } = signInAs('moderator');
    db.rows('comments').push({ ...COMMENT, user_id: userId });

    expect((await remove(headers)).status).toBe(200);
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(entries(db, EXECUTED)).toHaveLength(0);
  });
});

describe('a refused operation', () => {
  /* eslint-disable-next-line sonarjs/no-hardcoded-ip -- a published edge of Cloudflare */
  const CLOUDFLARE_EDGE = '172.67.10.10';

  it('names the whole route, the real address and the request', async () => {
    const { session, db, userId } = signInAs('user');

    const res = await request(app)
      .post('/api/bridge/queue')
      .set({ ...session, 'X-Forwarded-For': CLOUDFLARE_EDGE, 'CF-Connecting-IP': '203.0.113.9' })
      .send({ command: 'op me' });

    expect(res.status).toBe(403);
    const { row, details } = await onlyEntry(db, FORBIDDEN);
    expect(row.user_id).toBe(userId);
    expect(details).toMatchObject({
      path: '/api/bridge/queue',
      method: 'POST',
      ip: '203.0.113.9',
      requestId: res.headers['x-request-id'],
    });
  });
});
