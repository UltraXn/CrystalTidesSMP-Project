export interface BossCardTheme {
  viewportBg: string;
  activePhaseBtn: string;
  grid1: number;
  grid2: number;
}

export function getBossCardTheme(category = '', bossName = ''): BossCardTheme {
  const isBoss =
    category === 'bosses' ||
    category.includes('boss') ||
    bossName.toLowerCase().includes('terror') ||
    bossName.toLowerCase().includes('chesed') ||
    bossName.toLowerCase().includes('geburah') ||
    bossName.toLowerCase().includes('malkuth');
  const isHostile =
    !isBoss &&
    (category === 'mobs_hostiles' || category.includes('hostil') || category.includes('mythology'));
  const isCompanion =
    !isBoss &&
    !isHostile &&
    (category === 'mobs_pacificos' ||
      category.includes('pacifico') ||
      category.includes('critters'));

  if (isBoss) {
    return {
      viewportBg: 'bg-gradient-to-b from-rose-950/25 via-neutral-950 to-neutral-950',
      activePhaseBtn: 'bg-rose-900/40 border-rose-600/70 text-rose-200',
      grid1: 0x881337,
      grid2: 0x4c0519,
    };
  }
  if (isHostile) {
    return {
      viewportBg: 'bg-gradient-to-b from-purple-950/20 via-neutral-950 to-neutral-950',
      activePhaseBtn: 'bg-purple-900/40 border-purple-600/70 text-purple-200',
      grid1: 0x581c87,
      grid2: 0x2e1065,
    };
  }
  if (isCompanion) {
    return {
      viewportBg: 'bg-gradient-to-b from-emerald-950/20 via-neutral-950 to-neutral-950',
      activePhaseBtn: 'bg-emerald-900/40 border-emerald-600/70 text-emerald-200',
      grid1: 0x064e3b,
      grid2: 0x022c22,
    };
  }
  return {
    viewportBg: 'bg-gradient-to-b from-blue-950/20 via-neutral-950 to-neutral-950',
    activePhaseBtn: 'bg-blue-900/40 border-blue-600/70 text-blue-200',
    grid1: 0x1e3a8a,
    grid2: 0x0f172a,
  };
}
