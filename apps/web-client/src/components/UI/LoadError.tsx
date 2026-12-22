import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface LoadErrorProps {
  message: string;
  onRetry: () => void;
}

/** Data that could not be loaded, which is not the same as having none. */
export default function LoadError({ message, onRetry }: Readonly<LoadErrorProps>) {
  const { t } = useTranslation();

  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-between gap-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 text-center sm:flex-row sm:text-start"
    >
      <div className="flex items-center gap-3 text-amber-200">
        <AlertTriangle size={20} aria-hidden="true" className="shrink-0" />
        <span className="text-sm font-semibold">{message}</span>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="focus-visible:outline-(--accent) inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/20 px-4 py-2 text-xs font-bold uppercase tracking-wider text-amber-100 transition-colors hover:bg-amber-500/30 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
      >
        <RefreshCw size={14} aria-hidden="true" />
        {t('common.retry')}
      </button>
    </div>
  );
}
