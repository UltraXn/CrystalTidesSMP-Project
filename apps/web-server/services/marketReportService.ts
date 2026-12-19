import type { RowDataPacket } from 'mysql2';
import db from '../config/database.js';

const ITEMS = {
  trigo: { base: 2, min: 0.5, max: 10 },
  hierro: { base: 15, min: 5, max: 60 },
} as const;

interface MarketAggregate extends RowDataPacket {
  item_id: keyof typeof ITEMS;
  side: 'buy' | 'sell';
  trades: number | string;
  units: number | string;
  kc: number | string;
}

const asSqlUtc = (iso: string) => iso.slice(0, -1).replace('T', ' ');

function positiveInteger(input: number | string): number {
  const value = Number(input);
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error('Invalid market aggregate');
  return value;
}

export async function getMarketReport(window: { start: string; end: string }) {
  const [rows] = await db.query<MarketAggregate[]>({
    sql: `
      SELECT item_id, side, COUNT(*) AS trades, SUM(units) AS units, SUM(ABS(kc_delta)) AS kc
      FROM market_trades
      WHERE status = 'confirmed' AND settled_at >= ? AND settled_at < ?
      GROUP BY item_id, side
    `,
    values: [asSqlUtc(window.start), asSqlUtc(window.end)],
    timeout: 2800,
  });

  return Object.entries(ITEMS).map(([itemId, { base, min, max }]) => {
    function totals(side: 'buy' | 'sell') {
      const row = rows.find((entry) => entry.item_id === itemId && entry.side === side);
      if (!row) return { trades: 0, units: 0, kc: 0, kcPerUnit: null };
      const units = positiveInteger(row.units);
      const kc = positiveInteger(row.kc);
      return { trades: positiveInteger(row.trades), units, kc, kcPerUnit: kc / units };
    }
    const bought = totals('buy');
    const sold = totals('sell');
    const trialQuote = Math.max(
      min,
      Math.min(max, base * (1 + 0.0005 * (bought.units - sold.units))),
    );
    return { itemId, bought, sold, trialPriceKc: Math.round(trialQuote * 100) / 100 };
  });
}
