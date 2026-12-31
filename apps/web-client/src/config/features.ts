type Feature =
  | 'gacha'
  | 'minecraftLink'
  | 'microsoftLink'
  | 'rankings'
  | 'playerStats'
  | 'prestige'
  | 'gameBans'
  | 'dailyRewards'
  | 'map';

/**
 * Systems that may not be ready. While one is `false`, the web says «Próximamente» in its place;
 * change it to `true` to turn it on. Most of them wait for the MySQL of the game: the API
 * answers `mysql: ok` in /api/system/ready once it can reach it.
 */
export const FEATURES: Readonly<Record<Feature, boolean>> = {
  /** /gacha. Needs MySQL. */
  gacha: false,
  /** Codes to link Minecraft (/account and /verify) or Discord. Needs MySQL. */
  minecraftLink: false,
  /** Needs MySQL and the steps of docs/operations/MICROSOFT_LINKING.md. */
  microsoftLink: false,
  /** /rankings. Needs MySQL. */
  rankings: false,
  /** Game stats in /account and in the public profiles. Needs MySQL. */
  playerStats: false,
  /** Not built yet: the button of /account only pretends to ascend, and nothing is saved. */
  prestige: false,
  /** Bans from a ticket of the panel, which reach the game through MySQL. */
  gameBans: false,
  /**
   * The daily reward of /account. Coins and spins are paid in MySQL
   * (deliver_roadmap_claim), so a claim fails until the API can reach it.
   */
  dailyRewards: false,
  /**
   * /map. Needs CrystalCore sending map data through the bridge, or a snapshot in the CDN
   * (map/snapshots/latest): without either, the map is empty.
   */
  map: false,
};
