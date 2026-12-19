import { afterEach, expect, it, vi } from 'vitest';
import db from '../../config/database.js';
import { getMarketReport } from '../../services/marketReportService.js';

const window = { start: '2026-12-15T00:00:00.000Z', end: '2026-12-16T00:00:00.000Z' };

afterEach(() => vi.restoreAllMocks());

it('counts only confirmed trades, preserves realized KC and clamps both trial prices', async () => {
  const query = vi.spyOn(db, 'query').mockResolvedValue([
    [
      { item_id: 'trigo', side: 'sell', trades: 2, units: '2000', kc: '3980' },
      { item_id: 'hierro', side: 'buy', trades: 8, units: '10000', kc: '150000' },
    ],
    [],
  ] as unknown as Awaited<ReturnType<typeof db.query>>);

  expect(await getMarketReport(window)).toEqual([
    {
      itemId: 'trigo',
      bought: { trades: 0, units: 0, kc: 0, kcPerUnit: null },
      sold: { trades: 2, units: 2000, kc: 3980, kcPerUnit: 1.99 },
      trialPriceKc: 0.5,
    },
    {
      itemId: 'hierro',
      bought: { trades: 8, units: 10000, kc: 150000, kcPerUnit: 15 },
      sold: { trades: 0, units: 0, kc: 0, kcPerUnit: null },
      trialPriceKc: 60,
    },
  ]);
  expect(query).toHaveBeenCalledWith(
    expect.objectContaining({
      sql: expect.stringContaining(
        "WHERE status = 'confirmed' AND settled_at >= ? AND settled_at < ?",
      ),
      values: ['2026-12-15 00:00:00.000', '2026-12-16 00:00:00.000'],
    }),
  );
});
