import React from 'react';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import type { GachaTier } from './types';
import { TIER_BTN_CLASS_MAP } from './types';
import type { GachaStatusResponse } from './gachaDisplayUtils';
import { CONSTANTS, EVENT_ONLY_TIERS, formatCost } from './gachaGameUtils';

interface GachaTierSelectorProps {
  tiers: GachaTier[];
  selectedTier: GachaTier;
  setSelectedTier: (tier: GachaTier) => void;
  isOpening: boolean;
  userIsAdmin: boolean;
  unlockedTiers: string[];
  tierStatus: GachaStatusResponse['tiers'];
}

export const GachaTierSelector: React.FC<Readonly<GachaTierSelectorProps>> = ({
  tiers,
  selectedTier,
  setSelectedTier,
  isOpening,
  userIsAdmin,
  unlockedTiers,
  tierStatus,
}) => {
  const { t } = useTranslation();
  const unlockedSet = React.useMemo(() => new Set(unlockedTiers), [unlockedTiers]);

  const renderTierCost = (tier: GachaTier, hasFreeRoll: boolean) => {
    if (hasFreeRoll) {
      return <span className="free-roll-badge">{t('gacha.free_roll', '¡Tiro Gratis!')}</span>;
    }
    if (tier.id === CONSTANTS.TIER_ULTRA) {
      return <span className="event-only-badge">{t('gacha.event_only', 'Evento Especial')}</span>;
    }
    return <>{formatCost(tier.cost)} KC</>;
  };

  return (
    <div className="tier-selector">
      <h3 className="tier-selector-title">{t('gacha.select_tier', 'Tiers Disponibles')}</h3>
      <div className="tier-list">
        {tiers.map((tier) => {
          const isLocked =
            EVENT_ONLY_TIERS.has(tier.id) && !userIsAdmin && !unlockedSet.has(tier.id);
          const hasFreeRoll = tierStatus[tier.id]?.hasFreeRoll ?? false;
          const isSelected = selectedTier.id === tier.id;
          return (
            <button
              type="button"
              key={tier.id}
              disabled={isLocked}
              aria-disabled={isOpening || undefined}
              aria-pressed={isSelected}
              aria-label={
                isLocked
                  ? t('gacha.tier_locked', '{{name}} (Bloqueado)', { name: tier.name })
                  : undefined
              }
              className={`tier-btn ${TIER_BTN_CLASS_MAP[tier.id] || 'tier-btn-1'} ${isSelected ? 'active' : ''} ${isLocked ? 'locked' : ''}`}
              onClick={() => !isOpening && !isLocked && setSelectedTier(tier)}
              style={{ '--tier-color': tier.color } as React.CSSProperties}
            >
              <img src={tier.icon} alt="" aria-hidden="true" className="tier-icon" />
              <div className="tier-info">
                <span className="tier-name">{tier.name}</span>
                <div className="tier-value">{renderTierCost(tier, hasFreeRoll)}</div>
              </div>
              {isLocked ? (
                <Lock className="lock-icon" size={14} aria-hidden="true" />
              ) : (
                isSelected && <div className="tier-active-indicator" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
