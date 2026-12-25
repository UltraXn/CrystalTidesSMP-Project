import type { ReactNode } from 'react';
import type { DonationStats, TicketStats } from '@crystaltides/shared';
import { Server, User, Ticket, Banknote } from 'lucide-react';
import type { TFunction } from 'i18next';
import AnimatedCounter from '../../UI/AnimatedCounter';
import StatCard from '../../UI/StatCard';
import { useTranslation } from 'react-i18next';
import type { Reading } from './reading';

export interface KPIStatsProps {
  server: Reading<{ online: boolean }>;
  players: Reading<{ online: number; max: number }>;
  tickets: Reading<TicketStats>;
  /** Absent when the role cannot see donations: the card is not shown. */
  donations?: Reading<DonationStats>;
}

interface KPICardProps<T> {
  title: string;
  icon: ReactNode;
  reading: Reading<T>;
  show: (value: T) => { value: ReactNode; detail: string; color: string };
}

function KPICard<T>({ title, icon, reading, show }: Readonly<KPICardProps<T>>) {
  const { t } = useTranslation();

  if (reading.state === 'ready') {
    const { value, detail, color } = show(reading.value);
    return <StatCard title={title} value={value} percent={detail} icon={icon} color={color} />;
  }

  const failed = reading.state === 'error';
  return (
    <StatCard
      title={title}
      value={
        <span style={{ fontSize: '1.1rem' }}>
          {failed ? t('admin.dashboard.reading.error') : t('admin.dashboard.reading.unavailable')}
        </span>
      }
      percent={
        failed
          ? t('admin.dashboard.reading.error_detail')
          : t('admin.dashboard.reading.unavailable_detail')
      }
      icon={icon}
      color={failed ? '#fbbf24' : '#94a3b8'}
    />
  );
}

function getRevenueDetail({ percentChange, count }: DonationStats, t: TFunction): string {
  if (count === 0) return t('admin.dashboard.stats.no_donations');
  if (percentChange === null) return t('admin.dashboard.stats.no_prev_month');
  return `${percentChange >= 0 ? '+' : ''}${percentChange}% ${t('admin.dashboard.stats.vs_prev_month')}`;
}

export default function KPIStats({ server, players, tickets, donations }: Readonly<KPIStatsProps>) {
  const { t } = useTranslation();

  return (
    <div className="admin-kpi-grid">
      <KPICard
        title={t('admin.dashboard.stats.server_status')}
        icon={<Server aria-hidden="true" />}
        reading={server}
        show={({ online }) =>
          online
            ? {
                value: t('admin.dashboard.stats.server_online'),
                detail: t('admin.dashboard.stats.running_smooth'),
                color: '#4ade80',
              }
            : {
                value: t('admin.dashboard.stats.server_offline'),
                detail: t('admin.dashboard.stats.check_console'),
                color: '#f87171',
              }
        }
      />
      <KPICard
        title={t('admin.dashboard.stats.players')}
        icon={<User aria-hidden="true" />}
        reading={players}
        show={({ online, max }) => ({
          value: <AnimatedCounter value={online} />,
          detail: `${t('admin.dashboard.stats.capacity')}: ${max}`,
          color: '#60a5fa',
        })}
      />
      <KPICard
        title={t('admin.dashboard.stats.pending_tickets')}
        icon={<Ticket aria-hidden="true" />}
        reading={tickets}
        show={({ open, urgent }) => ({
          value: <AnimatedCounter value={open} />,
          detail: `${urgent} ${t('admin.dashboard.stats.high_priority')}`,
          color: '#facc15',
        })}
      />
      {donations && (
        <KPICard
          title={t('admin.dashboard.stats.revenue')}
          icon={<Banknote aria-hidden="true" />}
          reading={donations}
          show={(stats) => ({
            value: <AnimatedCounter value={Number(stats.currentMonth)} decimals={2} prefix="$" />,
            detail: getRevenueDetail(stats, t),
            color: '#c084fc',
          })}
        />
      )}
    </div>
  );
}
