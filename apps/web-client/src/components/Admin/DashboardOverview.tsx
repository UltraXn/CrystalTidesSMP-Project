import type { UseQueryResult } from '@tanstack/react-query';
import type { StaffPresenceMember } from '@crystaltides/shared';
import { useTranslation } from 'react-i18next';
import { isStaffRole } from '../../utils/roleUtils';
import Loader from '../UI/Loader';
import LoadError from '../UI/LoadError';
import KPIStats, { type KPIStatsProps } from './Dashboard/KPIStats';
import ResourceUsage, { type ResourceUsageProps } from './Dashboard/ResourceUsage';
import StaffActivity from './Dashboard/StaffActivity';
import { toReading, type Reading } from './Dashboard/reading';
import { useAdminPermission } from './adminAccessContext';
import {
  useServerResources,
  useServerLiveStatus,
  useStaffOnlineStatus,
  useTicketStats,
  useDonationStats,
} from '../../hooks/useAdminData';

export interface DashboardViewProps extends KPIStatsProps, ResourceUsageProps {
  staff: Reading<StaffPresenceMember[]>;
  /** Asks again for what failed. */
  onRetry: () => void;
}

const isConnectedStaff = ({ role, mc_status, discord_status }: StaffPresenceMember) =>
  isStaffRole(role) && (mc_status === 'online' || discord_status !== 'offline');

/** A source that already failed keeps its card, instead of hiding the whole panel on each poll. */
const isFirstLoad = ({ isLoading, errorUpdateCount }: UseQueryResult<unknown>) =>
  isLoading && errorUpdateCount === 0;

export function DashboardView({
  server,
  players,
  tickets,
  donations,
  cpu,
  memory,
  staff,
  onRetry,
}: Readonly<DashboardViewProps>) {
  const { t } = useTranslation();
  const hasError = [server, players, tickets, donations, cpu, memory, staff].some(
    (reading) => reading?.state === 'error',
  );

  return (
    <div
      className="dashboard-wrapper"
      style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}
    >
      {hasError && <LoadError message={t('admin.dashboard.partial_error')} onRetry={onRetry} />}

      {/* KPI CARDS */}
      <KPIStats server={server} players={players} tickets={tickets} donations={donations} />

      {/* ANALYTICS SECTION */}
      <div className="admin-analytics-grid">
        <ResourceUsage cpu={cpu} memory={memory} />
        <StaffActivity
          staff={staff}
          serverOnline={server.state !== 'ready' || server.value.online}
        />
      </div>
    </div>
  );
}

export default function DashboardOverview() {
  const canSeeDonations = useAdminPermission('donations.manage');
  const resources = useServerResources();
  const live = useServerLiveStatus();
  const staff = useStaffOnlineStatus();
  const tickets = useTicketStats();
  const donations = useDonationStats({ enabled: canSeeDonations });

  // `refetch` ignores `enabled`: what the role cannot see must stay out of the retry.
  const queries: UseQueryResult<unknown>[] = [resources, live, staff, tickets];
  if (canSeeDonations) queries.push(donations);

  if (queries.some(isFirstLoad)) {
    return (
      <div
        style={{ padding: '5rem', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
      >
        <Loader style={{ height: 'auto', minHeight: '150px' }} />
      </div>
    );
  }

  return (
    <DashboardView
      server={toReading(live, ({ online }) => ({ online }))}
      players={toReading(live, ({ online, players }) => (online ? players : null))}
      tickets={toReading(tickets, (stats) => stats)}
      donations={canSeeDonations ? toReading(donations, (stats) => stats) : undefined}
      cpu={toReading(resources, ({ cpu }) => cpu)}
      memory={toReading(resources, ({ memory }) => memory)}
      staff={toReading(staff, ({ members }) => members?.filter(isConnectedStaff) ?? null)}
      onRetry={() => {
        for (const query of queries) {
          // Same condition as `toReading`: opened offline, a query waits without an error.
          if (query.isError || query.data === undefined) void query.refetch();
        }
      }}
    />
  );
}
