import { pingMinecraft } from './minecraftStatusService.js';
import { getMarketReport } from './marketReportService.js';
import supabase from './supabaseService.js';
import { getTicketStats } from './ticketService.js';

const SOURCE_TIMEOUT_MS = 3000;
const WINDOW_MS = 24 * 60 * 60 * 1000;

type Coverage = 'current_snapshot' | 'received_only' | 'confirmed_only';

const emptySource = (status: 'unavailable' | 'not_configured', coverage: Coverage | null) => ({
  status,
  coverage,
  observedAt: null,
  value: null,
});

async function readSource<T>(coverage: Coverage, query: (signal: AbortSignal) => Promise<T>) {
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => {
          controller.abort();
          reject(new Error('Source timed out'));
        }, SOURCE_TIMEOUT_MS);
      }),
      query(controller.signal),
    ]);
    return { status: 'available' as const, coverage, observedAt: new Date().toISOString(), value };
  } catch {
    return emptySource('unavailable', coverage);
  } finally {
    clearTimeout(timeout);
  }
}

function asCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new Error('Invalid source count');
  }
  return value;
}

export async function getOpsReport(end = new Date()) {
  const window = {
    start: new Date(end.getTime() - WINDOW_MS).toISOString(),
    end: end.toISOString(),
  };
  const [tickets, minecraft, bosses, market] = await Promise.all([
    readSource('current_snapshot', async (signal) => {
      const { open, urgent } = await getTicketStats(signal);
      return { open: asCount(open), urgent: asCount(urgent) };
    }),
    readSource('current_snapshot', async () => {
      const { players, roundTripLatency } = await pingMinecraft();
      if (!Number.isFinite(roundTripLatency) || roundTripLatency < 0)
        throw new Error('Invalid latency');
      return {
        players: asCount(players.online),
        capacity: asCount(players.max),
        latencyMs: roundTripLatency,
      };
    }),
    readSource('received_only', async (signal) => {
      const { count, error } = await supabase
        .from('ai_event_stream')
        .select('*', { count: 'exact', head: true })
        .eq('event_type', 'boss_fight_kill')
        .gte('created_at', window.start)
        .lt('created_at', window.end)
        .abortSignal(signal);
      if (error) throw error;
      return { killsReceived: asCount(count) };
    }),
    readSource('confirmed_only', () => getMarketReport(window)),
  ]);

  return {
    window,
    generatedAt: new Date().toISOString(),
    sources: {
      tickets,
      minecraft,
      bosses,
      market,
      performance: emptySource('not_configured', null),
    },
  };
}
