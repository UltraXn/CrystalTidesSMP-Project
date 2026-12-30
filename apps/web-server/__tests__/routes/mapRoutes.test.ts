import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import { resetMapBroker, setBridgeConnected } from '../../services/mapBrokerService.js';

describe('GET /api/map/bootstrap', () => {
  beforeEach(() => {
    resetMapBroker();
  });

  it('returns offline mode when bridge is disconnected', async () => {
    const res = await request(app).get('/api/map/bootstrap');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      live: false,
      paletteEpoch: 1,
      cdnBaseUrl: 'https://cdn.crystaltidessmp.net/map/',
      wsPath: '/ws/map',
      dimensions: ['overworld', 'nether', 'end'],
    });
  });

  it('returns live: true when bridge is connected', async () => {
    setBridgeConnected(true);
    const res = await request(app).get('/api/map/bootstrap');
    expect(res.status).toBe(200);
    expect(res.body.live).toBe(true);
  });
});
