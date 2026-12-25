import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import request from 'supertest';
import { serverStatusResponseSchema } from '@crystaltides/shared';

const { mockStatus } = vi.hoisted(() => ({
  mockStatus: vi.fn(),
}));

vi.mock('minecraft-server-util', () => ({
  default: {
    status: mockStatus,
  },
  status: mockStatus,
}));

import app from '../../app.js';
import { signInAs } from '../helpers/signInAs.js';

describe('Server Status Routes (/api/server/status)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/server/status/live returns online status when Minecraft server responds', async () => {
    // Arrange
    mockStatus.mockResolvedValueOnce({
      version: { name: '1.20.1 Fabric', protocol: 763 },
      players: { online: 24, max: 100, sample: [{ name: 'Player1', id: 'uuid-1' }] },
      motd: { raw: 'MOTD', clean: 'CrystalTides SMP', html: '<span>CrystalTides</span>' },
      favicon: 'data:image/png;base64,mock',
      srvResult: null,
      roundTripLatency: 35,
    });

    // Act
    const res = await request(app).get('/api/server/status/live');

    // Assert
    expect(res.status).toBe(200);
    expect(() => serverStatusResponseSchema.parse(res.body)).not.toThrow();
    expect(res.body.online).toBe(true);
    expect(res.body.players.online).toBe(24);
    expect(res.body.motd).toBe('CrystalTides SMP');
  });

  it('GET /api/server/status/live returns fallback offline status gracefully when ping fails', async () => {
    // Arrange
    mockStatus.mockRejectedValueOnce(new Error('connect ECONNREFUSED 192.0.2.10:25570'));

    // Act
    const res = await request(app).get('/api/server/status/live');

    // Assert
    expect(res.status).toBe(200);
    expect(() => serverStatusResponseSchema.parse(res.body)).not.toThrow();
    expect(res.body.online).toBe(false);
    expect(res.body.motd).toBe('Server Unreachable');
    // The address behind the public name stays in the server log.
    expect(res.text).not.toContain('192.0.2.10');
    expect(res.body.players.online).toBe(0);
  });
});

describe('what measures the server and what does not', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports the connection of the probe, and no reading of the resources nobody measures', async () => {
    mockStatus.mockResolvedValueOnce({
      version: { name: '1.21.1', protocol: 767 },
      players: { online: 0, max: 80, sample: null },
      motd: { raw: 'MOTD', clean: 'CrystalTides SMP', html: '' },
      favicon: 'data:image/png;base64,mock',
      srvResult: null,
      roundTripLatency: 35,
    });
    const { headers } = signInAs('helper');

    const live = await request(app).get('/api/server/status/live');
    const resources = await request(app).get('/api/server/resources').set(headers);

    // Zero players is a reading of the probe.
    expect(live.body).toMatchObject({ online: true, players: { online: 0, max: 80 } });
    // Nothing here may contradict it: no status, and no zeros in place of a measurement.
    expect(resources.status).toBe(200);
    expect(resources.body).toEqual({
      success: true,
      data: { cpu: null, memory: null },
      meta: { requestId: expect.any(String) },
    });
  });
});
