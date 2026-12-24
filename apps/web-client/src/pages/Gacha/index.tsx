import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { User } from '@supabase/supabase-js';
import { Link } from 'react-router';
import { GachaSkeleton } from '../../components/Skeletons/PageSkeletons';
import { PAGE_WIDTH } from '../../components/Layout/pageStyles';
import { useSEO } from '../../hooks/useSEO';
import { GachaCabinetStage } from './GachaCabinetStage';
import { GachaControls } from './GachaControls';
import { GachaDevBar } from './GachaDevBar';
import { GachaHeader } from './GachaHeader';
import { GachaHistoryDrawer } from './GachaHistory';
import { GachaMachine } from './GachaMachine';
import { GachaPillars, PILLARS_GUTTER } from './GachaPillars';
import { GachaPrizes } from './GachaPrizes';
import { GachaRewardsOverlay } from './GachaRewardsOverlay';
import { GachaTierSelector } from './GachaTierSelector';
import { GachaUnauthorized } from './GachaUnauthorized';
import { DISPLAY_GACHA_TIERS } from './gachaDisplayUtils';
import { calculateRollCost, EVENT_ONLY_TIERS } from './gachaGameUtils';
import { useGachaGame } from './useGachaGame';

export const Gacha = () => {
  const { t, i18n } = useTranslation();
  useSEO({
    title: t('seo.gacha.title'),
    description: t('seo.gacha.description'),
    canonical: 'https://crystaltidessmp.net/gacha',
  });
  const spinButtonRef = useRef<HTMLButtonElement>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const game = useGachaGame();
  const { activeUser, selectedTier, killuBalance, isOpening } = game;

  if (game.authLoading) {
    return <GachaSkeleton />;
  }

  if (!activeUser) {
    return (
      <GachaUnauthorized
        onMockLogin={(role) => {
          game.setMockUser({
            id: `mock-${role}-${Date.now()}`,
            email: `mock-${role}@crystaltides.local`,
            app_metadata: { role },
            user_metadata: { role },
          } as unknown as User);
        }}
      />
    );
  }

  const isTierLocked = (tierId: string) =>
    EVENT_ONLY_TIERS.has(tierId) && !game.userIsAdmin && !game.unlockedTiers.includes(tierId);
  const isLocked = isTierLocked(selectedTier.id);
  const machineName = t(`gacha.tiers.${selectedTier.id}`);
  const missing =
    calculateRollCost(selectedTier.cost, 1, { hasFreeRoll: game.hasFreeRollForTier }) -
    killuBalance;

  const renderNotice = (): ReactNode => {
    if (!game.isLinked) {
      return (
        <>
          {t('gacha.roll_link')}{' '}
          <Link
            to="/account?tab=connections"
            className="text-(--accent) font-semibold underline underline-offset-4"
          >
            {t('gacha.link_account')}
          </Link>
        </>
      );
    }
    if (game.rollError) return <span className="text-rose-200">{t(game.rollError)}</span>;
    if (isOpening) return null;
    if (isLocked) return t('gacha.event_only');
    if (missing > 0) {
      return t('gacha.missing_balance', { amount: missing.toLocaleString(i18n.resolvedLanguage) });
    }
    return null;
  };

  return (
    <div className={`${PAGE_WIDTH} ${PILLARS_GUTTER} pb-32 pt-28 md:pt-32`}>
      <GachaPillars />
      <GachaHeader balance={killuBalance} onOpenHistory={() => setIsHistoryOpen(true)} />

      {import.meta.env.DEV && game.userIsAdmin && activeUser.id.startsWith('mock-') && (
        <GachaDevBar
          isDevMode={game.isDevMode}
          setIsDevMode={game.setIsDevMode}
          testForceResult={game.testForceResult}
          setTestForceResult={game.setTestForceResult}
          forceDeduction={game.forceDeduction}
          setForceDeduction={game.setForceDeduction}
          addFunds={game.handleAddFunds}
        />
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:gap-6">
        <GachaCabinetStage
          level={DISPLAY_GACHA_TIERS.findIndex((tier) => tier.id === selectedTier.id)}
          isOpening={isOpening}
          spin={game.spinSync}
          className="h-72 md:h-auto"
        />
        <div className="flex min-w-0 flex-col gap-4">
          <GachaTierSelector
            tiers={DISPLAY_GACHA_TIERS}
            selectedTier={selectedTier}
            setSelectedTier={game.setSelectedTier}
            isOpening={isOpening}
            isTierLocked={isTierLocked}
            tierStatus={game.tierStatus}
          />
          <GachaMachine
            reelItemsSet={game.reelItemsSet}
            reelRefs={game.reelRefs}
            machineName={machineName}
          />
          <GachaControls
            cost={selectedTier.cost}
            balance={killuBalance}
            isOpening={isOpening}
            canSkip={game.canSkip}
            isBlocked={!game.isLinked || isLocked}
            hasFreeRoll={game.hasFreeRollForTier}
            onSpin={game.handleOpen}
            onSkip={game.handleSkip}
            spinButtonRef={spinButtonRef}
            notice={renderNotice()}
          />
        </div>
      </div>

      <div className="mt-16 md:mt-24">
        <GachaPrizes tierId={selectedTier.id} />
      </div>
      <GachaHistoryDrawer
        history={game.history}
        loading={game.historyLoading}
        isOpen={isHistoryOpen}
        onToggle={() => setIsHistoryOpen((prev) => !prev)}
      />

      {game.showBulkRewards && game.bulkRewards && game.bulkRewards.length > 0 && (
        <GachaRewardsOverlay
          rewards={game.bulkRewards}
          onClose={() => {
            game.setShowBulkRewards(false);
            spinButtonRef.current?.focus();
          }}
        />
      )}
    </div>
  );
};

export default Gacha;
