import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import * as translationService from '../../services/translationService.js';
import { signInAs } from '../helpers/signInAs.js';

/** The audit log names the session, whoever the body says it is. */
const FORGED = { userId: 'somebody-else', user_id: 'somebody-else', username: 'Somebody' };

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(translationService, 'translateText').mockResolvedValue('text');
});

const NEWS = { title: 'Nueva temporada', content: 'Empieza el viernes por la tarde.' };

describe('the author of an audited change', () => {
  it.each([
    ['UPDATE_SETTING', 'put', '/api/settings/theme', { value: 'winter' }],
    ['CREATE_NEWS', 'post', '/api/news', { ...NEWS, category: 'General', status: 'Draft' }],
    ['UPDATE_NEWS', 'put', '/api/news/7', NEWS],
    ['CUSTOM', 'post', '/api/logs', { source: 'web', action: 'CUSTOM' }],
  ] as const)('%s comes from the session', async (action, method, path, body) => {
    const { headers, db, userId } = signInAs('owner', { username: 'Neroferno' });
    db.rows('news').push({ id: '7' });

    const agent = request(app);
    const res = await agent[method](path)
      .set(headers)
      .send({ ...body, ...FORGED });

    expect([200, 201]).toContain(res.status);
    await vi.waitFor(() => {
      const entry = db.rows('system_logs').find((row) => row.action === action);
      expect(entry).toMatchObject({ user_id: userId, username: 'Neroferno' });
    });
  });

  it('is also stored next to the setting', async () => {
    const { headers, db, userId } = signInAs('owner');

    await request(app)
      .put('/api/settings/theme')
      .set(headers)
      .send({ value: 'winter', ...FORGED });

    expect(db.rows('site_settings')[0]).toMatchObject({ key: 'theme', updated_by: userId });
  });
});
