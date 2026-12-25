import { useTranslation } from 'react-i18next';
import { ACTION_OUTLINE } from '../../components/Layout/pageStyles';

type ForcedResult = 'random' | 'win' | 'loss';

interface GachaDevBarProps {
  isDevMode: boolean;
  setIsDevMode: (val: boolean) => void;
  testForceResult: ForcedResult;
  setTestForceResult: (val: ForcedResult) => void;
  forceDeduction: boolean;
  setForceDeduction: (val: boolean) => void;
  addFunds: (amount: number) => void;
}

const SMALL = `${ACTION_OUTLINE} min-h-10! px-3! py-1.5! text-sm! aria-pressed:border-(--accent)!`;

/** Local test tools. Never rendered in production builds. */
export function GachaDevBar({
  isDevMode,
  setIsDevMode,
  testForceResult,
  setTestForceResult,
  forceDeduction,
  setForceDeduction,
  addFunds,
}: Readonly<GachaDevBarProps>) {
  const { t } = useTranslation();

  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-gray-300">
      <button
        type="button"
        aria-pressed={isDevMode}
        onClick={() => setIsDevMode(!isDevMode)}
        className={SMALL}
      >
        {isDevMode ? t('gacha.admin.disable') : t('gacha.admin.enable')}
      </button>
      {isDevMode && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {t('gacha.dev.forced_result')}
            {(['random', 'win', 'loss'] as const).map((mode) => (
              <button
                type="button"
                key={mode}
                aria-pressed={testForceResult === mode}
                onClick={() => setTestForceResult(mode)}
                className={SMALL}
              >
                {t(`gacha.dev.${mode}`)}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={forceDeduction}
            onClick={() => setForceDeduction(!forceDeduction)}
            className={SMALL}
          >
            {t('gacha.dev.real_consumption')}:{' '}
            {t(forceDeduction ? 'gacha.dev.on' : 'gacha.dev.off')}
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={SMALL} onClick={() => addFunds(500_000)}>
              {t('gacha.dev.add_small')}
            </button>
            <button type="button" className={SMALL} onClick={() => addFunds(5_000_000)}>
              {t('gacha.dev.add_large')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
