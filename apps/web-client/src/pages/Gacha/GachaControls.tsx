import type { ReactNode, Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { ACTION_OUTLINE, ACTION_PRIMARY } from '../../components/Layout/pageStyles';
import { calculateRollCost, formatCost } from './gachaGameUtils';

interface GachaControlsProps {
  cost: number;
  balance: number;
  isOpening: boolean;
  canSkip: boolean;
  /** True when no spin is possible whatever the balance (locked machine, unlinked account). */
  isBlocked: boolean;
  hasFreeRoll: boolean;
  onSpin: (qty: number) => void;
  onSkip: () => void;
  spinButtonRef?: Ref<HTMLButtonElement>;
  /** Why the player cannot spin, or what went wrong. */
  notice?: ReactNode;
}

const BUTTON = 'min-h-16! flex-1 flex-col gap-0.5! py-2!';

export function GachaControls({
  cost,
  balance,
  isOpening,
  canSkip,
  isBlocked,
  hasFreeRoll,
  onSpin,
  onSkip,
  spinButtonRef,
  notice,
}: Readonly<GachaControlsProps>) {
  const { t } = useTranslation();
  const costOf = (qty: number) => calculateRollCost(cost, qty, { hasFreeRoll });
  const isDisabled = (qty: number) => isOpening || isBlocked || balance < costOf(qty);
  const priceLabel = (qty: number) =>
    costOf(qty) === 0 ? t('gacha.free') : `${formatCost(costOf(qty))} KC`;

  return (
    <div>
      <div className="flex gap-3">
        <button
          ref={spinButtonRef}
          type="button"
          aria-busy={isOpening}
          disabled={isDisabled(1)}
          onClick={() => onSpin(1)}
          className={`${ACTION_PRIMARY} ${BUTTON}`}
        >
          {isOpening ? (
            t('gacha.spinning')
          ) : (
            <>
              {t('gacha.spin')}
              {!isBlocked && <span className="text-xs tabular-nums">{priceLabel(1)}</span>}
            </>
          )}
        </button>
        {canSkip ? (
          <button type="button" onClick={onSkip} className={`${ACTION_OUTLINE} ${BUTTON}`}>
            {t('gacha.skip')}
          </button>
        ) : (
          <button
            type="button"
            disabled={isDisabled(10)}
            onClick={() => onSpin(10)}
            className={`${ACTION_OUTLINE} ${BUTTON}`}
          >
            {t('gacha.spin_ten')}
            {!isBlocked && <span className="text-xs tabular-nums">{priceLabel(10)}</span>}
          </button>
        )}
      </div>
      <div role="status" className="mt-3 min-h-6 text-sm text-gray-200">
        {notice}
      </div>
    </div>
  );
}
