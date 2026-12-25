import { History } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ACTION_OUTLINE } from '../../components/Layout/pageStyles';
import AccentTitle from '../../components/UI/AccentTitle';

interface GachaHeaderProps {
  balance: number;
  onOpenHistory: () => void;
}

export function GachaHeader({ balance, onOpenHistory }: Readonly<GachaHeaderProps>) {
  const { t, i18n } = useTranslation();

  return (
    <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
      <div>
        <h1 className="[&_em]:text-(--accent) text-[clamp(2.25rem,1.6rem+2.6vw,3.75rem)]/[1.05] font-extrabold tracking-[-0.03em] text-white">
          <AccentTitle title={t('gacha.hero_title')} accent={t('gacha.hero_accent')} />
        </h1>
        <p className="mt-3 max-w-xl text-pretty text-base text-gray-300 sm:text-lg">
          {t('gacha.hero_subtitle')}
        </p>
      </div>
      <div className="flex items-center gap-6 max-sm:w-full max-sm:justify-between">
        <output aria-live="polite" className="flex items-center gap-3">
          <img
            src="/images/killucoin.webp"
            alt=""
            className="size-10 object-contain [image-rendering:pixelated]"
          />
          <span>
            <span className="block text-sm text-gray-300">{t('gacha.balance_label')}</span>
            <span className="block text-2xl/tight font-extrabold tabular-nums text-white">
              {balance.toLocaleString(i18n.resolvedLanguage)} KC
            </span>
          </span>
        </output>
        <button
          type="button"
          onClick={onOpenHistory}
          className={`${ACTION_OUTLINE} px-3.5! sm:hidden`}
        >
          <History className="size-4.5" aria-hidden="true" />
          <span className="sr-only">{t('gacha.history_title')}</span>
        </button>
      </div>
    </header>
  );
}
