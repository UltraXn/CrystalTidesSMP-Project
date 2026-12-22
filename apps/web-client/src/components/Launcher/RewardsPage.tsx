import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Gift, Trophy, Sparkles, Coins, Package, Layers } from 'lucide-react';
import { roadmapDayConfigSchema } from '@crystaltides/shared';
import { z } from 'zod';

const API_URL = import.meta.env.VITE_API_URL || '/api';

const roadmapConfigResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(roadmapDayConfigSchema).min(1),
});

export interface RoadmapDay {
  day: number;
  reward_type: 'killucoins' | 'gacha_spin' | 'achievement';
  reward_value: number;
  multiplier: number;
}

interface RewardVisualInfo {
  itemTitle: string;
  subtext: string;
  color: string;
  badge: string;
  imageSrc: string;
  fallbackIcon: ReactNode;
  boxGradient: string;
  borderColor: string;
}

const COLORS = {
  TEAL: '#2DD4BF',
  COPPER: '#CD7F32',
  SILVER: '#38BDF8',
  GOLD: '#F59E0B',
  EMERALD: '#10B981',
  IRIDIUM: '#E879F9',
  ROSE: '#F43F5E',
  TRANSITION_BASE:
    'color 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, opacity 0.2s ease',
} as const;

const IMAGES = {
  COIN_COPPER: '/images/killucoins/coin_cobre.webp',
  COIN_SILVER: '/images/killucoins/coin_plata.webp',
  COIN_GOLD: '/images/killucoins/coin_oro.webp',
  COIN_EMERALD: '/images/killucoins/coin_esmeralda.webp',
  COIN_IRIDIUM: '/images/killucoins/coin_iridium.webp',
} as const;

const WEEKS = [
  { id: 0, key: 'all', icon: '🗓️' },
  { id: 1, key: 'week1', icon: '🥉' },
  { id: 2, key: 'week2', icon: '🥈' },
  { id: 3, key: 'week3', icon: '🥇' },
  { id: 4, key: 'week4', icon: '👑' },
] as const;

// Only day 30 raises prestige, so `is_jackpot` on any other day is not the final prize.
const isFinalPrize = (day: RoadmapDay): boolean =>
  day.day === 30 && day.reward_type !== 'gacha_spin';

const formatBaseCoins = (day: RoadmapDay, language: string): string =>
  (day.reward_value * day.multiplier).toLocaleString(language);

const getJackpotRewardInfo = (
  day: RoadmapDay,
  t: TFunction,
  language: string,
): RewardVisualInfo => ({
  itemTitle: t('rewards_preview.jackpot.title'),
  subtext: t('rewards_preview.jackpot.subtext', { amount: formatBaseCoins(day, language) }),
  color: COLORS.IRIDIUM,
  badge: t('rewards_preview.jackpot.badge'),
  imageSrc: IMAGES.COIN_IRIDIUM,
  fallbackIcon: <Trophy size={28} color={COLORS.IRIDIUM} />,
  boxGradient: 'linear-gradient(135deg, rgba(232, 121, 249, 0.35) 0%, rgba(15, 23, 42, 0.95) 100%)',
  borderColor: COLORS.IRIDIUM,
});

const GACHA_TIERS = [
  {
    maxDay: 7,
    key: 'bronze',
    color: COLORS.COPPER,
    image: IMAGES.COIN_COPPER,
    gradient: 'linear-gradient(135deg, rgba(205, 127, 50, 0.2) 0%, rgba(15, 23, 42, 0.85) 100%)',
  },
  {
    maxDay: 14,
    key: 'silver',
    color: COLORS.SILVER,
    image: IMAGES.COIN_SILVER,
    gradient: 'linear-gradient(135deg, rgba(56, 189, 248, 0.2) 0%, rgba(15, 23, 42, 0.85) 100%)',
  },
  {
    maxDay: 21,
    key: 'gold',
    color: COLORS.GOLD,
    image: IMAGES.COIN_GOLD,
    gradient: 'linear-gradient(135deg, rgba(245, 158, 11, 0.2) 0%, rgba(15, 23, 42, 0.85) 100%)',
  },
];

const getGachaRewardInfo = (day: RoadmapDay, t: TFunction): RewardVisualInfo => {
  const count = day.reward_value;
  const tier = GACHA_TIERS.find(({ maxDay }) => day.day <= maxDay);
  if (tier) {
    return {
      itemTitle: t(`rewards_preview.gacha.${tier.key}.title`),
      subtext: t(`rewards_preview.gacha.${tier.key}.subtext`, { count }),
      color: tier.color,
      badge: t(`rewards_preview.gacha.${tier.key}.badge`),
      imageSrc: tier.image,
      fallbackIcon: <Sparkles size={24} color={tier.color} />,
      boxGradient: tier.gradient,
      borderColor: tier.color,
    };
  }

  return {
    itemTitle: t('rewards_preview.gacha.mythic.title'),
    subtext: t('rewards_preview.gacha.mythic.subtext', { count }),
    color: COLORS.IRIDIUM,
    badge: t('rewards_preview.gacha.mythic.badge'),
    imageSrc: IMAGES.COIN_IRIDIUM,
    fallbackIcon: <Sparkles size={24} color={COLORS.IRIDIUM} />,
    boxGradient:
      'linear-gradient(135deg, rgba(232, 121, 249, 0.2) 0%, rgba(15, 23, 42, 0.85) 100%)',
    borderColor: COLORS.IRIDIUM,
  };
};

const SPECIAL_LOOTS: Record<
  number,
  {
    key: string;
    color: string;
    imageSrc: string;
    gradient: string;
    isCustomSubtext?: boolean;
  }
> = {
  7: {
    key: 'copper_ingots',
    color: COLORS.COPPER,
    imageSrc: '/images/items/Raw_Copper_JE3_BE2.png',
    gradient: 'linear-gradient(135deg, rgba(205, 127, 50, 0.25) 0%, rgba(15, 23, 42, 0.85) 100%)',
  },
  14: {
    key: 'iron_ingot',
    color: COLORS.SILVER,
    imageSrc: '/images/items/Iron_Ingot_JE3_BE2.png',
    gradient: 'linear-gradient(135deg, rgba(56, 189, 248, 0.25) 0%, rgba(15, 23, 42, 0.85) 100%)',
  },
  21: {
    key: 'gold_block',
    color: COLORS.GOLD,
    imageSrc: '/images/items/Gold_block.webp',
    gradient: 'linear-gradient(135deg, rgba(245, 158, 11, 0.25) 0%, rgba(15, 23, 42, 0.85) 100%)',
  },
  28: {
    key: 'emerald_block',
    color: COLORS.EMERALD,
    imageSrc: '/images/items/Bloque_Esmeralda.webp',
    gradient: 'linear-gradient(135deg, rgba(16, 185, 129, 0.25) 0%, rgba(15, 23, 42, 0.85) 100%)',
  },
  29: {
    key: 'nether_star',
    color: COLORS.ROSE,
    imageSrc: '/images/items/Nether_Star.webp',
    gradient: 'linear-gradient(135deg, rgba(244, 63, 94, 0.25) 0%, rgba(15, 23, 42, 0.85) 100%)',
    isCustomSubtext: true,
  },
};

const formatCoins = (day: RoadmapDay, t: TFunction, language: string): string =>
  t('rewards_preview.coins.amount', { amount: formatBaseCoins(day, language) });

const getSpecialLootRewardInfo = (
  day: RoadmapDay,
  t: TFunction,
  language: string,
): RewardVisualInfo | null => {
  const config = SPECIAL_LOOTS[day.day];
  if (!config) return null;

  const subtext = config.isCustomSubtext
    ? t('rewards_preview.loot.jackpot_eve')
    : formatCoins(day, t, language);

  const fallbackIcon = config.isCustomSubtext ? (
    <Sparkles size={26} color={config.color} />
  ) : (
    <Package size={26} color={config.color} />
  );

  return {
    itemTitle: t(`rewards_preview.loot.${config.key}.title`),
    subtext,
    color: config.color,
    badge: t(`rewards_preview.loot.${config.key}.badge`),
    imageSrc: config.imageSrc,
    fallbackIcon,
    boxGradient: config.gradient,
    borderColor: config.color,
  };
};

const getKilluCoinTier = (day: RoadmapDay) => {
  if (day.multiplier >= 10 || day.day >= 22) {
    return { texture: IMAGES.COIN_EMERALD, key: 'emerald', color: COLORS.EMERALD };
  }
  if (day.multiplier === 5 || (day.day >= 15 && day.day <= 21)) {
    return { texture: IMAGES.COIN_GOLD, key: 'gold', color: COLORS.GOLD };
  }
  if (day.multiplier === 2 || (day.day >= 8 && day.day <= 14)) {
    return { texture: IMAGES.COIN_SILVER, key: 'silver', color: COLORS.SILVER };
  }
  return { texture: IMAGES.COIN_COPPER, key: 'copper', color: COLORS.COPPER };
};

const getCoinRewardInfo = (day: RoadmapDay, t: TFunction, language: string): RewardVisualInfo => {
  const tier = getKilluCoinTier(day);
  return {
    itemTitle: t('rewards_preview.coins.title'),
    subtext: formatCoins(day, t, language),
    color: tier.color,
    badge: t(`rewards_preview.coins.${tier.key}`),
    imageSrc: tier.texture,
    fallbackIcon: <Coins size={22} color={tier.color} />,
    boxGradient: 'rgba(15, 23, 42, 0.55)',
    borderColor: `${tier.color}40`,
  };
};

const getRewardInfo = (day: RoadmapDay, t: TFunction, language: string): RewardVisualInfo => {
  if (isFinalPrize(day)) {
    return getJackpotRewardInfo(day, t, language);
  }
  if (day.reward_type === 'gacha_spin') {
    return getGachaRewardInfo(day, t);
  }
  const specialLoot = getSpecialLootRewardInfo(day, t, language);
  if (specialLoot) {
    return specialLoot;
  }
  return getCoinRewardInfo(day, t, language);
};

const filterDaysByTab = (days: RoadmapDay[], tabId: number): RoadmapDay[] => {
  if (tabId === 1) return days.filter((d) => d.day >= 1 && d.day <= 7);
  if (tabId === 2) return days.filter((d) => d.day >= 8 && d.day <= 14);
  if (tabId === 3) return days.filter((d) => d.day >= 15 && d.day <= 21);
  if (tabId === 4) return days.filter((d) => d.day >= 22 && d.day <= 30);
  return days;
};

async function fetchPublicCalendar(): Promise<RoadmapDay[]> {
  const res = await fetch(`${API_URL}/roadmap/config`);
  if (!res.ok) throw new Error('Failed to fetch roadmap config');
  const { data } = roadmapConfigResponseSchema.parse(await res.json());
  return data.map((day) => ({
    day: day.day,
    reward_type: day.reward_type,
    reward_value: day.reward_value,
    multiplier: day.multiplier ?? 1,
  }));
}

function RewardsHeaderBanner() {
  const { t } = useTranslation();
  return (
    <div
      style={{
        padding: '24px 28px',
        borderRadius: 20,
        background:
          'linear-gradient(135deg, rgba(13, 148, 136, 0.35) 0%, rgba(15, 23, 42, 0.85) 100%)',
        border: '1.5px solid rgba(45, 212, 191, 0.35)',
        boxShadow: '0 12px 36px rgba(0, 0, 0, 0.4)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 20,
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Gift size={28} color={COLORS.TEAL} />
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: '#FFF' }}>
            {t('rewards_preview.title')}
          </h1>
        </div>
        <p
          style={{
            margin: '6px 0 0',
            fontSize: 13,
            color: 'rgba(255,255,255,0.75)',
            maxWidth: 580,
          }}
        >
          {t('rewards_preview.subtitle')}
        </p>
      </div>

      <button
        type="button"
        disabled
        style={{
          padding: '12px 28px',
          borderRadius: 14,
          background: 'rgba(255,255,255,0.1)',
          color: 'rgba(255,255,255,0.7)',
          fontWeight: 900,
          fontSize: 14,
          border: 'none',
          cursor: 'not-allowed',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <Sparkles size={18} aria-hidden="true" />
        {t('rewards_preview.claim_disabled')}
      </button>
    </div>
  );
}

interface WeekTabsProps {
  activeTab: number;
  onSelectTab: (tabId: number) => void;
}

function WeekTabs({ activeTab, onSelectTab }: Readonly<WeekTabsProps>) {
  const { t } = useTranslation();
  return (
    <div
      role="tablist"
      aria-label={t('rewards_preview.tabs_aria')}
      style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}
    >
      {WEEKS.map((w) => {
        const isActive = activeTab === w.id;
        const label = t(`rewards_preview.weeks.${w.key}.label`);
        return (
          <button
            role="tab"
            aria-selected={isActive}
            aria-label={label}
            type="button"
            key={w.id}
            onClick={() => onSelectTab(w.id)}
            style={{
              padding: '8px 16px',
              borderRadius: 12,
              background: isActive
                ? 'linear-gradient(135deg, rgba(45, 212, 191, 0.25) 0%, rgba(13, 148, 136, 0.4) 100%)'
                : 'rgba(15, 23, 42, 0.6)',
              border: isActive
                ? `1.5px solid ${COLORS.TEAL}`
                : '1px solid rgba(255, 255, 255, 0.1)',
              color: isActive ? '#FFF' : 'rgba(255, 255, 255, 0.6)',
              fontWeight: isActive ? 800 : 600,
              fontSize: 13,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              transition: COLORS.TRANSITION_BASE,
            }}
          >
            <span aria-hidden="true">{w.icon}</span>
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

// Multipliers only apply to KilluCoins; the final prize already includes its own.
const showsMultiplier = (day: RoadmapDay): boolean =>
  day.multiplier > 1 && day.reward_type !== 'gacha_spin' && !isFinalPrize(day);

function RewardCard({ day }: Readonly<{ day: RoadmapDay }>) {
  const { t, i18n } = useTranslation();
  const reward = getRewardInfo(day, t, i18n.language);

  return (
    <div
      style={{
        borderRadius: 16,
        padding: 14,
        background: reward.boxGradient,
        border: `1.5px solid ${reward.borderColor}`,
        boxShadow: isFinalPrize(day) ? '0 0 24px rgba(232, 121, 249, 0.35)' : 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        position: 'relative',
        transition: 'transform 0.2s ease, boxShadow 0.2s ease',
      }}
    >
      <div
        style={{
          fontSize: 9,
          fontWeight: 900,
          color: reward.color,
          letterSpacing: '0.04em',
          marginBottom: 6,
          background: 'rgba(0,0,0,0.45)',
          padding: '2px 8px',
          borderRadius: 10,
          border: `1px solid ${reward.color}40`,
        }}
      >
        {reward.badge}
      </div>

      <div style={{ fontSize: 11, fontWeight: 900, color: 'rgba(255,255,255,0.6)' }}>
        {t('rewards_preview.day', { day: day.day })}
      </div>

      <div
        style={{
          margin: '8px 0',
          padding: 6,
          borderRadius: 14,
          background: 'rgba(0,0,0,0.35)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 48,
          height: 48,
          border: '1px solid rgba(255,255,255,0.05)',
        }}
      >
        {reward.imageSrc ? (
          <img
            src={reward.imageSrc}
            alt={reward.itemTitle}
            style={{
              width: 38,
              height: 38,
              objectFit: 'contain',
              filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.6))',
            }}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        ) : (
          reward.fallbackIcon
        )}
      </div>

      <div style={{ fontSize: 12, fontWeight: 800, color: '#FFF', lineHeight: 1.2 }}>
        {reward.itemTitle}
      </div>

      <div style={{ fontSize: 11, fontWeight: 700, color: reward.color, marginTop: 4 }}>
        {reward.subtext}
      </div>

      {showsMultiplier(day) && (
        <span
          style={{
            marginTop: 6,
            fontSize: 9.5,
            fontWeight: 900,
            background: reward.color,
            color: '#030712',
            padding: '1px 7px',
            borderRadius: 8,
          }}
        >
          {t('rewards_preview.multiplier', { multiplier: day.multiplier })}
        </span>
      )}
    </div>
  );
}

interface RewardsCalendarProps {
  days: RoadmapDay[] | undefined;
  failed: boolean;
}

const CALENDAR_MESSAGE_STYLE = {
  display: 'block',
  margin: 0,
  padding: '32px 16px',
  borderRadius: 16,
  border: '1px solid rgba(255,255,255,0.12)',
  background: 'rgba(15, 23, 42, 0.55)',
  color: 'rgba(255,255,255,0.8)',
  fontSize: 14,
  textAlign: 'center',
} as const;

function RewardsCalendar({ days, failed }: Readonly<RewardsCalendarProps>) {
  const { t } = useTranslation();

  if (!days) {
    return failed ? (
      <p role="alert" style={CALENDAR_MESSAGE_STYLE}>
        {t('rewards_preview.load_error')}
      </p>
    ) : (
      <output style={CALENDAR_MESSAGE_STYLE}>{t('rewards_preview.loading')}</output>
    );
  }

  if (days.length === 0) {
    return <p style={CALENDAR_MESSAGE_STYLE}>{t('rewards_preview.empty_week')}</p>;
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
        gap: 14,
      }}
    >
      {days.map((day) => (
        <RewardCard key={day.day} day={day} />
      ))}
    </div>
  );
}

/**
 * Part of the simulated launcher shown on the website, whose accounts are fake: it only
 * reads the public calendar and never touches a player's streak or claims.
 */
export function RewardsPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<number>(0);

  // Offline, the query waits as paused instead of failing.
  const { data, isError, isPaused } = useQuery({
    queryKey: ['roadmapPublicCalendar'],
    queryFn: fetchPublicCalendar,
  });

  const activeWeek = WEEKS[activeTab];

  return (
    <div
      style={{
        padding: '24px 32px 48px',
        color: '#F8FAFC',
        height: '100%',
        maxHeight: '100%',
        overflowY: 'auto',
        boxSizing: 'border-box',
      }}
    >
      <RewardsHeaderBanner />

      <WeekTabs activeTab={activeTab} onSelectTab={setActiveTab} />

      <div style={{ marginBottom: 16 }}>
        <h3
          style={{
            margin: 0,
            fontSize: 16,
            fontWeight: 800,
            color: COLORS.SILVER,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Layers size={18} /> {t(`rewards_preview.weeks.${activeWeek.key}.title`)}
        </h3>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
          {t(`rewards_preview.weeks.${activeWeek.key}.desc`)}
        </p>
      </div>

      <RewardsCalendar
        days={data && filterDaysByTab(data, activeTab)}
        failed={isError || isPaused}
      />
    </div>
  );
}
