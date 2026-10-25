import { describe, expect } from 'vitest';
import { test, fc } from '@fast-check/vitest';
import {
  selectWeightedReward,
  parseItemGiveValue,
  GACHA_TIERS,
  type GachaRewardConfig,
} from '@crystaltides/shared';
import { getCommandForReward } from '../services/gachaService.js';

describe('🎲 Gacha System Property-Based Fuzzing', () => {
  // Property 1: Pool containment invariant
  test.prop([
    fc.array(
      fc.record({
        id: fc.string({ minLength: 1, maxLength: 50 }),
        name: fc.string({ minLength: 1, maxLength: 50 }),
        rarity: fc.constantFrom('common', 'rare', 'epic', 'legendary', 'mythic'),
        type: fc.constantFrom('currency', 'item', 'xp'),
        value: fc.oneof(fc.integer({ min: 0, max: 10000000 }), fc.string({ maxLength: 50 })),
        chance: fc.double({ min: 0.01, max: 1000, noNaN: true }),
      }),
      { minLength: 1, maxLength: 25 },
    ),
  ])(
    'selectWeightedReward always returns an existing reward reference from the non-empty pool',
    (rewards: GachaRewardConfig[]) => {
      const selected = selectWeightedReward(rewards);
      expect(selected).toBeDefined();
      expect(rewards.some((r) => r.id === selected.id)).toBe(true);
    },
  );

  // Property 2: parseItemGiveValue robustness under chaotic strings
  test.prop([fc.string({ maxLength: 200 })])(
    'parseItemGiveValue never throws and always returns itemSpec and a positive count',
    (rawVal: string) => {
      const result = parseItemGiveValue(rawVal);
      expect(typeof result.itemSpec).toBe('string');
      expect(typeof result.count).toBe('number');
      expect(Number.isFinite(result.count)).toBe(true);
      expect(result.count).toBeGreaterThanOrEqual(1);
    },
  );

  // Property 3: parseItemGiveValue structured contract
  test.prop([
    fc.string({ minLength: 1, maxLength: 30 }).filter((s) => !/\s/.test(s) && !/\d$/.test(s)),
    fc.integer({ min: 1, max: 64 }),
  ])(
    'parseItemGiveValue correctly parses "<itemSpec> <count>" format',
    (itemSpec: string, count: number) => {
      const formatted = `${itemSpec} ${count}`;
      const parsed = parseItemGiveValue(formatted);
      expect(parsed.itemSpec).toBe(itemSpec);
      expect(parsed.count).toBe(count);
    },
  );

  // Property 4: Static Tier Invariants
  test.prop([fc.constantFrom(...GACHA_TIERS)])(
    'Every Gacha Tier has positive total weight and unique reward IDs',
    (tier) => {
      expect(tier.rewards.length).toBeGreaterThan(0);
      const totalWeight = tier.rewards.reduce((sum, r) => sum + r.chance, 0);
      expect(totalWeight).toBeGreaterThan(0);

      const ids = tier.rewards.map((r) => r.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);

      for (const reward of tier.rewards) {
        expect(reward.chance).toBeGreaterThan(0);
        expect(reward.name.length).toBeGreaterThan(0);
      }
    },
  );

  // Property 5: getCommandForReward invariant
  test.prop([
    fc.stringMatching(/^\w{3,16}$/),
    fc.constantFrom(
      ...GACHA_TIERS.flatMap((t) => t.rewards).filter((r) => r.type === 'item' && r.value !== 0),
    ),
  ])(
    'getCommandForReward generates safe give command for valid item rewards and valid player nicknames',
    (playerNick: string, reward: GachaRewardConfig) => {
      const cmd = getCommandForReward(reward, playerNick);
      expect(cmd).not.toBeNull();
      expect(cmd?.startsWith(`give ${playerNick} `)).toBe(true);
    },
  );
});
