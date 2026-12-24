export const GACHA_SPIN_TARGET_INDEX = 45;

export const GACHA_SPIN_DURATIONS = {
  single: [4, 5, 6] as const,
  bulk: [0.8, 1.0, 1.2] as const,
};

export type GachaSpinEase = 'power4.inOut' | 'power2.inOut';

/** Tells the 3D cabinet to spin along with the reels of the page. */
export interface GachaSpinSync {
  id: number;
  won: boolean;
  /** Seconds until the last reel stops. */
  duration: number;
}
