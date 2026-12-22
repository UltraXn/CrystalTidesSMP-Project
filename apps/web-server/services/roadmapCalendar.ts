import {
  isDeliverableRoadmapDay,
  roadmapDayConfigSchema,
  type RoadmapDayConfigPayload,
} from '@crystaltides/shared';
import supabase from '../config/supabaseClient.js';

/** Tiers whose rolls the daily streak can give, in the order of the weeks. */
export const SPIN_TIERS = ['bronze', 'silver', 'gold', 'iridium'] as const;
const PRESTIGE_BONUS_PERCENT = 15;
/** Multipliers are decimals: scaling them to integers keeps 100 x 1.15 at 115, not 114. */
const MULTIPLIER_SCALE = 1_000_000;

export const DEFAULT_ROADMAP: readonly RoadmapDayConfigPayload[] = [
  {
    day: 1,
    title: 'Día 1: Bienvenida',
    reward_type: 'killucoins',
    reward_value: 25,
    multiplier: 1,
  },
  {
    day: 2,
    title: 'Día 2: Primer Paso',
    reward_type: 'killucoins',
    reward_value: 50,
    multiplier: 1,
  },
  {
    day: 3,
    title: 'Día 3: Giro Gacha Bronce',
    reward_type: 'gacha_spin',
    reward_value: 1,
    multiplier: 1,
  },
  {
    day: 4,
    title: 'Día 4: Continuidad',
    reward_type: 'killucoins',
    reward_value: 100,
    multiplier: 1,
  },
  { day: 5, title: 'Día 5: En Racha', reward_type: 'killucoins', reward_value: 125, multiplier: 1 },
  {
    day: 6,
    title: 'Día 6: Giro Gacha Bronce',
    reward_type: 'gacha_spin',
    reward_value: 1,
    multiplier: 1,
  },
  {
    day: 7,
    title: 'Día 7: Primera Semana en KC',
    reward_type: 'killucoins',
    reward_value: 175,
    multiplier: 1,
  },

  {
    day: 8,
    title: 'Día 8: Impulso x2',
    reward_type: 'killucoins',
    reward_value: 200,
    multiplier: 2,
  },
  {
    day: 9,
    title: 'Día 9: Carga Doble',
    reward_type: 'killucoins',
    reward_value: 225,
    multiplier: 2,
  },
  {
    day: 10,
    title: 'Día 10: Giro Gacha Plata',
    reward_type: 'gacha_spin',
    reward_value: 1,
    multiplier: 2,
  },
  {
    day: 11,
    title: 'Día 11: Plata Viva',
    reward_type: 'killucoins',
    reward_value: 275,
    multiplier: 2,
  },
  {
    day: 12,
    title: 'Día 12: Constancia',
    reward_type: 'killucoins',
    reward_value: 300,
    multiplier: 2,
  },
  {
    day: 13,
    title: 'Día 13: Giro Gacha Plata',
    reward_type: 'gacha_spin',
    reward_value: 1,
    multiplier: 2,
  },
  {
    day: 14,
    title: 'Día 14: Dos Semanas en KC',
    reward_type: 'killucoins',
    reward_value: 350,
    multiplier: 2,
  },

  {
    day: 15,
    title: 'Día 15: Super Impulso x5',
    reward_type: 'killucoins',
    reward_value: 400,
    multiplier: 5,
  },
  {
    day: 16,
    title: 'Día 16: Fuerza Dorada',
    reward_type: 'killucoins',
    reward_value: 425,
    multiplier: 5,
  },
  {
    day: 17,
    title: 'Día 17: Giro Gacha Oro',
    reward_type: 'gacha_spin',
    reward_value: 1,
    multiplier: 5,
  },
  {
    day: 18,
    title: 'Día 18: Fuego Dorado',
    reward_type: 'killucoins',
    reward_value: 475,
    multiplier: 5,
  },
  {
    day: 19,
    title: 'Día 19: Avance Épico',
    reward_type: 'killucoins',
    reward_value: 500,
    multiplier: 5,
  },
  {
    day: 20,
    title: 'Día 20: Giro Gacha Oro',
    reward_type: 'gacha_spin',
    reward_value: 1,
    multiplier: 5,
  },
  {
    day: 21,
    title: 'Día 21: Tres Semanas en KC',
    reward_type: 'killucoins',
    reward_value: 550,
    multiplier: 5,
  },

  {
    day: 22,
    title: 'Día 22: Ultra Multiplicador x10',
    reward_type: 'killucoins',
    reward_value: 600,
    multiplier: 10,
  },
  {
    day: 23,
    title: 'Día 23: Poder Esmeralda',
    reward_type: 'killucoins',
    reward_value: 625,
    multiplier: 10,
  },
  {
    day: 24,
    title: 'Día 24: Giro Gacha Mítico',
    reward_type: 'gacha_spin',
    reward_value: 1,
    multiplier: 10,
  },
  {
    day: 25,
    title: 'Día 25: Resplandor Esmeralda',
    reward_type: 'killucoins',
    reward_value: 675,
    multiplier: 10,
  },
  {
    day: 26,
    title: 'Día 26: Maestría',
    reward_type: 'killucoins',
    reward_value: 700,
    multiplier: 10,
  },
  {
    day: 27,
    title: 'Día 27: Giro Gacha Mítico',
    reward_type: 'gacha_spin',
    reward_value: 1,
    multiplier: 10,
  },
  {
    day: 28,
    title: 'Día 28: Cuatro Semanas en KC',
    reward_type: 'killucoins',
    reward_value: 750,
    multiplier: 10,
  },
  {
    day: 29,
    title: 'Día 29: Doble Giro Gacha Mítico',
    reward_type: 'gacha_spin',
    reward_value: 2,
    multiplier: 10,
  },
  {
    day: 30,
    title: 'Día 30: 👑 JACKPOT IRIDIUM X50',
    reward_type: 'achievement',
    reward_value: 2500,
    multiplier: 50,
    is_jackpot: true,
  },
];

export interface RoadmapReward {
  type: RoadmapDayConfigPayload['reward_type'];
  coins: number;
  spinTier: (typeof SPIN_TIERS)[number] | null;
  spinCount: number;
}

/** The stored calendar has a day that cannot be delivered as configured. */
export class RoadmapConfigError extends Error {}

/** One tier per week. Titles are translated text and never decide it. */
const spinTierForDay = (day: number) =>
  SPIN_TIERS[Math.min(Math.floor((day - 1) / 7), SPIN_TIERS.length - 1)];

/** What `config` gives at `prestigeLevel`, which on the last day is the level just reached. */
export function resolveReward(
  config: RoadmapDayConfigPayload,
  prestigeLevel: number,
): RoadmapReward {
  const { day, reward_type: type, reward_value: value } = config;
  if (type === 'gacha_spin') {
    return { type, coins: 0, spinTier: spinTierForDay(day), spinCount: value };
  }
  const multiplier = Math.round((config.multiplier ?? 1) * MULTIPLIER_SCALE);
  const percent = 100 + PRESTIGE_BONUS_PERCENT * prestigeLevel;
  const coins = Math.floor((value * multiplier * percent) / (100 * MULTIPLIER_SCALE));
  return { type, coins, spinTier: null, spinCount: 0 };
}

/** Only a day that is confirmed missing falls back to the default calendar. */
export async function fetchDayConfig(day: number): Promise<RoadmapDayConfigPayload> {
  const { data, error } = await supabase
    .from('monthly_roadmap_config')
    .select('*')
    .eq('day', day)
    .maybeSingle();
  if (error) throw error;

  const parsed = roadmapDayConfigSchema.safeParse(data ?? DEFAULT_ROADMAP[day - 1]);
  if (!parsed.success || !isDeliverableRoadmapDay(parsed.data)) {
    throw new RoadmapConfigError(`Day ${day} cannot be delivered as configured`);
  }
  return parsed.data;
}
