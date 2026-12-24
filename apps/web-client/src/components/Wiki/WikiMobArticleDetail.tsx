import type { WikiArticle } from '../../services/wikiService';
import WikiBoss3DCard, { WikiBoss3DCardProps } from './WikiBoss3DCard';

interface WikiMobArticleDetailProps {
  article: WikiArticle;
  body: string;
}

/** Stored labels are written in capitals; the page sets its own case. */
const toSentenceCase = (label?: string): string | undefined =>
  label && label === label.toUpperCase() ? label.charAt(0) + label.slice(1).toLowerCase() : label;

function getMobCardProps(article: WikiArticle, body: string): WikiBoss3DCardProps {
  return {
    category: article.category,
    modelPath: article.model_3d_url,
    textureUrl: article.texture_url,
    modelPathPhase2: article.model_3d_url_phase_2,
    bossName: article.title,
    hp: article.boss_hp ?? '100 HP',
    hpPhase2: article.boss_hp_phase_2,
    damage: article.boss_damage ?? 'Ataque Estándar',
    damagePhase2: article.boss_damage_phase_2,
    armor: article.boss_armor ?? 'Sin Armadura',
    speed: article.boss_speed ?? 'Velocidad Normal',
    location: article.boss_location ?? 'Overworld / Estructura',
    spawnMethod: article.boss_spawn_method ?? 'Generación Natural',
    description: body,
    drops: article.boss_drops || [],
    kcReward: article.boss_kc_reward ?? 0,
    phases: article.boss_phases,
    phase1Attacks: article.boss_phase_1_attacks,
    phase2Attacks: article.boss_phase_2_attacks,
    hpLabel: article.hp_label,
    damageLabel: article.damage_label,
    speedLabel: article.speed_label,
    locationLabel: toSentenceCase(article.location_label),
    dropsLabel: toSentenceCase(article.drops_label),
    bountyLabel: toSentenceCase(article.bounty_label),
  };
}

export function WikiMobArticleDetail({ article, body }: Readonly<WikiMobArticleDetailProps>) {
  return <WikiBoss3DCard {...getMobCardProps(article, body)} />;
}
