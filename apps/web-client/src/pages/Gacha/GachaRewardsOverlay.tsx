import React, { useEffect, useRef } from 'react';
import { Star, Check, Trophy, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GachaReward, MappedGachaResult, GachaTier, RARITY_CLASS_MAP } from './types';
import { isLossReward, resolveRewardImage, getGachaFailsafeImage } from './gachaDisplayUtils';

interface GachaRewardsOverlayProps {
  showBulkRewards: boolean;
  bulkRewards: (GachaReward | MappedGachaResult)[] | null;
  selectedTier: GachaTier;
  setShowBulkRewards: (val: boolean) => void;
}

const supportsNativeShowModal = () =>
  typeof HTMLDialogElement !== 'undefined' &&
  typeof HTMLDialogElement.prototype?.showModal === 'function';

const isClickInsideDialogSurface = (e: MouseEvent, dialog: HTMLDialogElement) => {
  const rect = dialog.firstElementChild?.getBoundingClientRect();
  if (!rect) return true;
  return (
    e.clientX >= rect.left &&
    e.clientX <= rect.right &&
    e.clientY >= rect.top &&
    e.clientY <= rect.bottom
  );
};

function renderRewardImage(
  activeImg: string,
  item: GachaReward | MappedGachaResult,
  size: 'single' | 'bulk',
): React.ReactNode {
  if (size === 'single') {
    return (
      <img
        src={activeImg}
        alt={item.name}
        style={{
          width: '120px',
          height: '120px',
          objectFit: 'contain',
          imageRendering: 'pixelated',
          filter: `drop-shadow(0 0 15px ${item.color || '#fff'}80)`,
        }}
      />
    );
  }

  const lowerName = item.name.toLowerCase();
  const isKillucoin = lowerName.includes('killucoins') || lowerName.includes(' kc');
  const filterShadow = isKillucoin
    ? `drop-shadow(0 0 10px ${item.color || '#fff'})`
    : `drop-shadow(0 0 8px ${item.color}80)`;

  return (
    <img
      src={activeImg}
      alt={item.name}
      className={isKillucoin ? 'bulk-coin-img' : 'reward-item-img-bulk'}
      style={
        {
          width: '28px',
          height: '28px',
          objectFit: 'contain',
          imageRendering: 'pixelated',
          filter: filterShadow,
          '--item-glow': `${item.color}80`,
        } as React.CSSProperties
      }
    />
  );
}

function renderRewardFallbackIcon(loss: boolean, size: 'single' | 'bulk'): React.ReactNode {
  const iconSize = size === 'single' ? 100 : 24;
  if (loss) {
    return (
      <Sparkles
        size={iconSize}
        color="#94a3b8"
        strokeWidth={size === 'single' ? 1.25 : 1.5}
        aria-hidden="true"
      />
    );
  }

  return (
    <Trophy
      size={iconSize}
      color={size === 'single' ? '#ffd700' : '#94a3b8'}
      strokeWidth={size === 'single' ? 1 : 2}
      aria-hidden="true"
    />
  );
}

function renderRewardArtwork(
  item: GachaReward | MappedGachaResult,
  size: 'single' | 'bulk',
): React.ReactNode {
  const loss = isLossReward(item);
  const activeImg = loss
    ? null
    : (resolveRewardImage(item.name, item.image_url) ?? getGachaFailsafeImage(item.name));

  if (activeImg) {
    return renderRewardImage(activeImg, item, size);
  }

  return renderRewardFallbackIcon(loss, size);
}

export const GachaRewardsOverlay: React.FC<Readonly<GachaRewardsOverlayProps>> = ({
  showBulkRewards,
  bulkRewards,
  selectedTier,
  setShowBulkRewards,
}) => {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRewardsRef = useRef(setShowBulkRewards);
  useEffect(() => {
    closeRewardsRef.current = setShowBulkRewards;
  }, [setShowBulkRewards]);
  const isNativeModalSupported = supportsNativeShowModal();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !showBulkRewards || !bulkRewards) return undefined;
    if (typeof dialog.showModal === 'function' && !dialog.open) {
      dialog.showModal();
    }

    let pointerDownOutside = false;
    const onPointerDown = (e: MouseEvent) => {
      pointerDownOutside = !isClickInsideDialogSurface(e, dialog);
    };
    const onDialogClick = (e: MouseEvent) => {
      const releasedOutside = !isClickInsideDialogSurface(e, dialog);
      if (pointerDownOutside && releasedOutside) {
        closeRewardsRef.current(false);
      }
      pointerDownOutside = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeRewardsRef.current(false);
      }
    };

    dialog.addEventListener('mousedown', onPointerDown);
    dialog.addEventListener('click', onDialogClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      dialog.removeEventListener('mousedown', onPointerDown);
      dialog.removeEventListener('click', onDialogClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showBulkRewards, bulkRewards]);

  if (!showBulkRewards || !bulkRewards) return null;

  const isSingle = bulkRewards.length === 1;

  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();
    setShowBulkRewards(false);
  };

  if (isSingle) {
    const item = bulkRewards[0];

    return (
      <dialog
        ref={dialogRef}
        open={isNativeModalSupported ? undefined : true}
        aria-labelledby="gacha-reward-title"
        aria-live="polite"
        className="reward-overlay"
        onCancel={handleCancel}
      >
        <div className="reward-card">
          <span className={`reward-rarity ${RARITY_CLASS_MAP[item.rarity] || 'rarity-common'}`}>
            {item.rarity.toUpperCase()}
          </span>
          <div className={`reward-icon ${RARITY_CLASS_MAP[item.rarity] || 'rarity-common'}`}>
            {renderRewardArtwork(item, 'single')}
          </div>
          <h1 id="gacha-reward-title">{item.name}</h1>
          <p>
            {isLossReward(item)
              ? t('gacha.rewards.loss_message', '¡Vuelve a intentarlo en la próxima tirada!')
              : t('gacha.rewards.win_message', '¡Has desbloqueado un nuevo objeto!')}
          </p>
          <button
            type="button"
            autoFocus
            aria-label={t('gacha.rewards.accept_single_aria', 'Aceptar y reclamar recompensa')}
            className="reward-close-btn accept-btn"
            onClick={() => setShowBulkRewards(false)}
          >
            <Check size={20} aria-hidden="true" />
            <span>{t('gacha.rewards.accept', 'ACEPTAR')}</span>
          </button>
        </div>
      </dialog>
    );
  }

  return (
    <dialog
      ref={dialogRef}
      open={isNativeModalSupported ? undefined : true}
      aria-labelledby="gacha-reward-title"
      aria-live="polite"
      className="reward-overlay"
      onCancel={handleCancel}
    >
      <div className="reward-card bulk-reward-card">
        <div className="reward-glow" style={{ background: selectedTier.color }}></div>
        <div className="reward-header">
          <Star
            size={24}
            color={selectedTier.color}
            fill={selectedTier.color}
            aria-hidden="true"
            className="header-icon"
          />
          <h1 id="gacha-reward-title">
            {t('gacha.results_title')} ({bulkRewards.length})
          </h1>
        </div>

        <div className="bulk-rewards-list custom-scrollbar">
          {bulkRewards.length === 0 ? (
            <p className="no-rewards">{t('gacha.no_rewards')}</p>
          ) : (
            bulkRewards.map((r, index) => (
              <div
                key={
                  r.id ??
                  `reward-${r.name}-${r.rarity}-${'amount' in r && typeof r.amount === 'number' ? r.amount : ''}`
                }
                className={`bulk-item-row ${RARITY_CLASS_MAP[r.rarity] ?? 'rarity-common'}`}
                style={{ '--delay': `${index * 0.05}s` } as React.CSSProperties}
              >
                <div className="bulk-item-icon">{renderRewardArtwork(r, 'bulk')}</div>
                <div className="bulk-item-info">
                  <span className="bulk-item-name">{r.name}</span>
                  <span className="bulk-item-rarity">{r.rarity.toUpperCase()}</span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="reward-footer">
          <button
            type="button"
            autoFocus
            aria-label={t('gacha.rewards.accept_aria', 'Aceptar y reclamar recompensas')}
            className="reward-close-btn accept-btn"
            onClick={() => setShowBulkRewards(false)}
          >
            <Check size={20} aria-hidden="true" />
            <span>{t('gacha.rewards.accept', 'ACEPTAR')}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
};
