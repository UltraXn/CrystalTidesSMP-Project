import { useState, type ReactNode } from 'react';
import { CheckCircle, Copy } from 'lucide-react';
import Confetti from 'canvas-confetti';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { SERVER_ADDRESS } from '../../config/server';
import { ACTION_OUTLINE, EYEBROW } from '../Layout/pageStyles';

export interface ServerStatusData {
  online: boolean;
  motd: string;
  version: string;
  players: {
    online: number;
    max: number;
    sample: { name: string; id: string }[];
  };
  icon?: string;
  latency?: number;
  error?: string;
}

interface ServerStatusCardProps {
  /** `null` when the state could not be read, which does not mean the server is down. */
  status: ServerStatusData | null;
  serverIp?: string;
}

/** What the API answers as version when the server did not reply. */
const UNREACHABLE_VERSION = 'Unknown';
const NO_VALUE = '--';

function getStatusLabel(status: ServerStatusData | null, t: TFunction): string {
  if (!status) return t('status.unknown');
  return status.online ? t('status.online') : t('status.offline');
}

function getStatusColor(status: ServerStatusData | null): string {
  if (!status) return 'text-gray-300';
  return status.online ? 'text-emerald-400' : 'text-red-400';
}

function Figure({
  label,
  className = 'text-white',
  children,
}: Readonly<{ label: string; className?: string; children: ReactNode }>) {
  return (
    <div className="border-white/8 min-w-0 border-b max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-4">
      <dt className={`${EYEBROW} border-white/8 py-4 text-gray-400 sm:border-b`}>{label}</dt>
      <dd
        className={`wrap-anywhere text-2xl/tight font-extrabold tabular-nums tracking-[-0.03em] max-sm:text-right sm:py-6 sm:pr-4 xl:text-[2.5rem]/tight ${className}`}
      >
        {children}
      </dd>
    </div>
  );
}

export default function ServerStatusCard({
  status,
  serverIp = SERVER_ADDRESS,
}: Readonly<ServerStatusCardProps>) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const reached = status !== null && status.version !== UNREACHABLE_VERSION;

  const handleCopy = () => {
    navigator.clipboard.writeText(serverIp);
    setCopied(true);
    Confetti({ particleCount: 30, spread: 60, origin: { y: 0.8 } });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div>
      <div className="mb-9 flex flex-wrap items-center justify-between gap-5">
        <div className="min-w-0">
          <h2 className="wrap-anywhere text-[clamp(1.5rem,1rem+2.4vw,2.75rem)]/tight font-extrabold tracking-[-0.03em] text-white">
            {serverIp}
          </h2>
          <p className="mt-1.5 text-sm text-gray-400">
            {reached ? status.motd : t('status.server_name')}
          </p>
        </div>
        <button type="button" onClick={handleCopy} className={ACTION_OUTLINE}>
          {copied ? (
            <CheckCircle className="size-4 text-emerald-400" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          {copied ? t('common.copied') : t('common.copy')}
        </button>
      </div>

      <dl className="border-white/8 grid border-t sm:grid-cols-3">
        <Figure label={t('status.state')} className={getStatusColor(status)}>
          <span className="flex items-center gap-3 max-sm:justify-end">
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-current" />
            <span>{getStatusLabel(status, t)}</span>
          </span>
        </Figure>
        <Figure label={t('status.version')}>{reached ? status.version : NO_VALUE}</Figure>
        <Figure label={t('status.players')}>
          {status ? `${status.players.online} / ${status.players.max}` : NO_VALUE}
        </Figure>
      </dl>
    </div>
  );
}
