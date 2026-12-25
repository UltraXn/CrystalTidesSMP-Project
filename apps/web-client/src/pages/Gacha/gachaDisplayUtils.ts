import { GACHA_TIERS as SHARED_TIERS } from '@crystaltides/shared';
import type { GachaTier, Rarity } from './types';

export { SHARED_TIERS };

const RARITY_ORDER: Rarity[] = ['mythic', 'legendary', 'epic', 'rare', 'common'];

/** Pixel art in `/images/items/` of the prizes that come without their own image. */
const ITEM_IMAGES: Record<string, string> = {
  b_coal: 'Coal_JE4_BE3.png',
  b_copper: 'Raw_Copper_JE3_BE2.png',
  b_torch: 'Torch.webp',
  b_steak: 'Steak_JE4_BE3.png',
  b_speed: 'Potion_of_Swiftness_JE3.png',
  s_iron: 'Iron_Ingot_JE3_BE2.png',
  s_lapis: 'Lapis_Lazuli_JE2_BE2.png',
  s_carrot: 'Golden_Carrot_JE4_BE2.png',
  s_gold: 'Gold_Ingot_JE4_BE2.webp',
  s_upgrade: 'Netherite_Upgrade_Smithing_Template_JE1_BE1.png',
  s_pick: 'Iron_Pickaxe_JE3_BE2.png',
  s_shield: 'Shield_JE2_BE1.webp',
  s_bucket: 'Water_Bucket_JE2_BE2.png',
  g_gold: 'Gold_Ingot_JE4_BE2.webp',
  g_diamond: 'Diamond_JE3_BE3.png',
  g_pigstep: 'Music_Disc_Pigstep_JE1_BE1.png',
  g_wither: 'Wither_Skeleton_Skull_(S)_JE2.png',
  g_iblock: 'Bloque_hierro.webp',
  g_totem: 'Totem_of_Undying_JE2_BE2.png',
  g_apple: 'Golden_Apple_JE2_BE2.png',
  g_saddle: 'Saddle_JE2_BE2.png',
  e_sniffer: 'Sniffer_Egg_(item)_JE1_BE1.png',
  e_emerald: 'Emerald_JE3_BE3.png',
  e_dblock: 'Block_of_Diamond_JE5_BE3.webp',
  e_gblock: 'Gold_block.webp',
  e_mending: 'enchanted_book.webp',
  e_beacon: 'Beacon_JE6_BE2.webp',
  e_shulker_s: 'Shulker_Shell_JE2_BE2.png',
  d_heavy: 'Heavy_Core_JE1_BE1.png',
  d_notch: 'Enchanted_Golden_Apple_JE2_BE2.webp',
  d_head: 'Dragon_Head_(S)_JE1.png',
  d_silence: 'Silence_Armor_Trim_Smithing_Template_JE1_BE1.png',
  d_dblocks: 'Block_of_Diamond_JE5_BE3.webp',
  d_scrap: 'Netherite_Scrap_JE2_BE1.png',
  d_eblocks: 'Bloque_Esmeralda.webp',
  d_elytra: 'Elytra_JE2_BE2.png',
  d_shulker_b: 'Caja_de_shulker.webp',
  i_ingot: 'Netherite_Ingot_JE1_BE2.png',
  i_scraps: 'Netherite_Scrap_JE2_BE1.png',
  i_nblock: 'Block_of_Netherite_JE1_BE1.webp',
  i_trident: 'Trident_(item).png',
  i_star: 'Nether_Star.webp',
  i_armor: 'Netherite_Chestplate_JE2_BE1.png',
};

const REWARD_IMAGES = new Map(
  SHARED_TIERS.flatMap((tier) => tier.rewards).map((reward) => {
    const file = ITEM_IMAGES[reward.id];
    return [reward.id, reward.image_url ?? (file ? `/images/items/${file}` : null)] as const;
  }),
);

/** Id of the prize without the suffix that tells its copies in the reels apart. */
export const baseRewardId = (id = ''): string => id.replace(/-slot-.*$/, '');

/** Image of a prize by its id. Prizes this page does not know keep the one from the server. */
export const getRewardImage = (id?: string, imageUrl?: string | null): string | null =>
  REWARD_IMAGES.get(baseRewardId(id)) ?? imageUrl ?? null;

/** Loss / miss reward (no prize). */
export const isLossReward = (item: {
  id?: string;
  name?: string;
  reward_name?: string;
  image_url?: string | null;
}): boolean => {
  const id = item.id ?? '';
  const name = (item.name ?? item.reward_name ?? '').toLowerCase();
  const img = item.image_url ?? '';
  return (
    id.endsWith('_loss') ||
    name.includes('próxima') ||
    name.includes('proxima') ||
    name.includes('try again') ||
    img.includes('Barrier')
  );
};

export interface PrizeOdds {
  id: string;
  name: string;
  rarity: Rarity;
  image: string | null;
  isLoss: boolean;
  /** Chance of getting it in one spin, from 0 to 100. */
  pct: number;
}

/** Real odds of every prize, with the same weights as the server, from rarest to most common. */
export const getPrizeOdds = (tierId: string): PrizeOdds[] => {
  const rewards = SHARED_TIERS.find((tier) => tier.id === tierId)?.rewards ?? [];
  const total = rewards.reduce((sum, reward) => sum + reward.chance, 0);
  return rewards
    .map((reward) => ({
      id: reward.id,
      name: reward.name,
      rarity: reward.rarity,
      image: getRewardImage(reward.id),
      isLoss: isLossReward(reward),
      pct: (reward.chance / total) * 100,
    }))
    .toSorted(
      (a, b) =>
        Number(a.isLoss) - Number(b.isLoss) ||
        RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity) ||
        a.pct - b.pct,
    );
};

export const DISPLAY_GACHA_TIERS: GachaTier[] = SHARED_TIERS.map((tier) => ({
  id: tier.id,
  name: tier.name.toUpperCase(),
  color: tier.color,
  icon: tier.icon,
  cost: tier.cost,
  rewards: tier.rewards.map((reward) => ({
    id: reward.id,
    name: reward.name,
    rarity: reward.rarity,
    color: reward.color ?? '#ffffff',
    image_url: getRewardImage(reward.id),
  })),
}));

export interface GachaStatusResponse {
  balance: number;
  unlockedTiers: string[];
  tiers: Record<string, { hasFreeRoll: boolean; cooldownHours: number }>;
}
