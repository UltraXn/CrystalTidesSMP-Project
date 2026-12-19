import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import app from '../../app.js';
import authClient from '../../config/supabaseClient.js';
import supabase from '../../services/supabaseService.js';
import { pingMinecraft } from '../../services/minecraftStatusService.js';
import { getOpsReport } from '../../services/opsReportService.js';
import { getTicketStats } from '../../services/ticketService.js';

vi.mock('../../services/minecraftStatusService.js', { spy: true });
vi.mock('../../services/ticketService.js', { spy: true });

const url = '/api/ai/ops-report';
const end = new Date('2026-12-16T04:00:00Z');

function reportSources(count: number | null) {
  const events = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    abortSignal: vi.fn().mockResolvedValue({ count, error: null }),
  };
  const originalFrom = supabase.from.bind(supabase);
  vi.spyOn(supabase, 'from').mockImplementation((table: string) => {
    if (table === 'ai_event_stream') return events as unknown as ReturnType<typeof supabase.from>;
    return originalFrom(table);
  });
  vi.mocked(pingMinecraft).mockResolvedValue({
    players: { online: 0, max: 20, sample: [{ id: 'id', name: 'private-player' }] },
    roundTripLatency: 32,
  } as Awaited<ReturnType<typeof pingMinecraft>>);
  vi.mocked(getTicketStats).mockResolvedValue({ open: 1, urgent: 0 });
  return events;
}

function mockRole(role: string) {
  vi.spyOn(authClient.auth, 'getUser').mockResolvedValue({
    data: { user: { id: role, app_metadata: {} } },
    error: null,
  } as Awaited<ReturnType<typeof authClient.auth.getUser>>);
  vi.spyOn(authClient, 'from').mockReturnValueOnce({
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: { role }, error: null }),
  } as unknown as ReturnType<typeof authClient.from>);
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(pingMinecraft).mockReset();
  vi.mocked(getTicketStats).mockReset();
  vi.useRealTimers();
});

describe('private operations report', () => {
  it('rejects anonymous, player and service accounts', async () => {
    const anonymous = await request(app).get(url);
    expect(anonymous.status).toBe(401);
    expect(anonymous.headers['cache-control']).toBe('private, no-store');

    mockRole('user');
    expect((await request(app).get(url).set('Authorization', 'Bearer report-player')).status).toBe(
      403,
    );

    mockRole('service');
    expect((await request(app).get(url).set('Authorization', 'Bearer report-service')).status).toBe(
      403,
    );
  });

  it('serves staff a private projection with a real zero and without player identities', async () => {
    reportSources(0);
    mockRole('moderator');
    const res = await request(app).get(url).set('Authorization', 'Bearer report-moderator');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(res.body.data.sources.minecraft.value).toEqual({
      players: 0,
      capacity: 20,
      latencyMs: 32,
    });
    expect(res.body.data.sources.bosses).toMatchObject({
      status: 'available',
      value: { killsReceived: 0 },
    });
    expect(res.text).not.toContain('private-player');
  });

  it('uses a half-open UTC window and keeps successful sources after timeouts and null counts', async () => {
    vi.useFakeTimers();
    const events = reportSources(null);
    vi.mocked(pingMinecraft).mockReturnValue(new Promise(() => {}));

    const report = getOpsReport(end);
    await vi.advanceTimersByTimeAsync(3000);
    const result = await report;
    expect(events.eq).toHaveBeenCalledWith('event_type', 'boss_fight_kill');
    expect(events.gte).toHaveBeenCalledWith('created_at', '2026-12-15T04:00:00.000Z');
    expect(events.lt).toHaveBeenCalledWith('created_at', '2026-12-16T04:00:00.000Z');
    expect(result.sources).toMatchObject({
      minecraft: { status: 'unavailable', observedAt: null, value: null },
      bosses: { status: 'unavailable', value: null },
      tickets: { status: 'available', value: { open: 1, urgent: 0 } },
    });
  });
});
