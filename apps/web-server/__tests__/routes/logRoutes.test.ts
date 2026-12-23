import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import { signInAs } from '../helpers/signInAs.js';
import * as logService from '../../services/logService.js';

describe('Log Routes (/api/logs)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/logs rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/logs');
    expect(res.status).toBe(401);
  });

  it('GET /api/logs rejects non-staff authenticated requests with 403', async () => {
    const { headers } = signInAs('user');

    const res = await request(app).get('/api/logs').set(headers);

    expect(res.status).toBe(403);
  });

  it('GET /api/logs returns 200 and logs data when authenticated as staff', async () => {
    const { headers } = signInAs('admin');

    vi.spyOn(logService, 'getLogs').mockResolvedValueOnce({
      data: [
        {
          id: 'log-1',
          created_at: '2026-10-04T00:00:00Z',
          username: 'AdminUser',
          action: 'UPDATE_CONFIG',
          details: 'Updated site settings',
          source: 'web',
        },
      ],
      total: 1,
    } as unknown as Awaited<ReturnType<typeof logService.getLogs>>);

    const res = await request(app)
      .get('/api/logs?page=1&limit=50&source=web&search=config')
      .set(headers);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.total).toBe(1);
    expect(logService.getLogs).toHaveBeenCalledWith({
      limit: 50,
      offset: 0,
      source: 'web',
      search: 'config',
    });
  });

  it('POST /api/logs rejects invalid payload with 400', async () => {
    const { headers } = signInAs('admin');

    const res = await request(app).post('/api/logs').set(headers).send({
      // Missing source and action
      details: 'Some log details',
    });

    expect(res.status).toBe(400);
  });
});
