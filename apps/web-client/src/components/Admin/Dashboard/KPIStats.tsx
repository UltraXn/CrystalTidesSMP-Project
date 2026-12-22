import { Server, User, Ticket, Banknote } from 'lucide-react';
import AnimatedCounter from '../../UI/AnimatedCounter';
import StatCard from '../../UI/StatCard';
import { useTranslation } from 'react-i18next';

export interface KPIStatsProps {
  serverStats: {
    online: boolean;
    status: string;
    players: { online: number; max: number };
  };
  ticketStats: { open: number; urgent: number };
  /** Absent when the role cannot see donations: the card is not shown. */
  donationStats?: { currentMonth: string; percentChange: number };
}

function toSafeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function getServerStatusLabel(
  serverStats: KPIStatsProps['serverStats'],
  t: (key: string) => string,
): string {
  if (serverStats.online) {
    return t('admin.dashboard.stats.server_online');
  }
  if (serverStats.status) {
    return t(`admin.dashboard.stats.status_${serverStats.status}`).toUpperCase();
  }
  return t('admin.dashboard.stats.server_offline').toUpperCase();
}

export default function KPIStats({
  serverStats,
  ticketStats,
  donationStats,
}: Readonly<KPIStatsProps>) {
  const { t } = useTranslation();

  const onlinePlayers = toSafeNumber(serverStats?.players?.online, 0);
  const maxPlayers = toSafeNumber(serverStats?.players?.max, 0);
  const openTickets = toSafeNumber(ticketStats?.open, 0);
  const urgentTickets = toSafeNumber(ticketStats?.urgent, 0);
  const revenueValue = toSafeNumber(Number.parseFloat(donationStats?.currentMonth ?? '0'), 0);
  const percentChange = toSafeNumber(donationStats?.percentChange, 0);

  return (
    <div className="admin-kpi-grid">
      <StatCard
        title={t('admin.dashboard.stats.server_status')}
        value={getServerStatusLabel(serverStats, t)}
        percent={
          serverStats.online
            ? t('admin.dashboard.stats.running_smooth')
            : t('admin.dashboard.stats.check_console')
        }
        icon={<Server aria-hidden="true" />}
        color={serverStats.online ? '#4ade80' : '#f87171'}
      />
      <StatCard
        title={t('admin.dashboard.stats.players')}
        value={<AnimatedCounter value={onlinePlayers} />}
        percent={`${t('admin.dashboard.stats.capacity')}: ${maxPlayers}`}
        icon={<User aria-hidden="true" />}
        color="#60a5fa"
      />
      <StatCard
        title={t('admin.dashboard.stats.pending_tickets')}
        value={<AnimatedCounter value={openTickets} />}
        percent={`${urgentTickets} ${t('admin.dashboard.stats.high_priority')}`}
        icon={<Ticket aria-hidden="true" />}
        color="#facc15"
      />
      {donationStats && (
        <StatCard
          title={t('admin.dashboard.stats.revenue')}
          value={<AnimatedCounter value={revenueValue} decimals={2} prefix="$" />}
          percent={`${percentChange >= 0 ? '+' : ''}${percentChange}% ${t('admin.dashboard.stats.vs_prev_month')}`}
          icon={<Banknote aria-hidden="true" />}
          color="#c084fc"
        />
      )}
    </div>
  );
}
