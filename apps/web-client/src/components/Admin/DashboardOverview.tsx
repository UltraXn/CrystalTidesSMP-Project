import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { isStaffRole } from '../../utils/roleUtils';
import Loader from '../UI/Loader';
import KPIStats from './Dashboard/KPIStats';
import ResourceUsage from './Dashboard/ResourceUsage';
import StaffActivity, { StaffMember } from './Dashboard/StaffActivity';
import { useAdminPermission } from './adminAccessContext';
import {
  useServerResources,
  useServerLiveStatus,
  useStaffOnlineStatus,
  useTicketStats,
  useDonationStats,
} from '../../hooks/useAdminData';

interface ServerStats {
  online: boolean;
  status: string;
  memory: { current: number; limit: number };
  cpu: number;
  players: { online: number; max: number };
  global: { total: number; new: number; playtime: number };
}

interface DashboardOverviewProps {
  mockServerStats?: ServerStats;
  mockStaffOnline?: StaffMember[];
  mockTicketStats?: { open: number; urgent: number };
  mockDonationStats?: { currentMonth: string; percentChange: number };
}

function toSafeNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export default function DashboardOverview({
  mockServerStats,
  mockStaffOnline,
  mockTicketStats,
  mockDonationStats,
}: Readonly<DashboardOverviewProps> = {}) {
  const { t } = useTranslation();
  const canSeeDonations = useAdminPermission('donations.manage');

  const {
    data: resources,
    isLoading: loadingResources,
    isError: errorResources,
  } = useServerResources();
  const { data: liveStatus, isLoading: loadingLive, isError: errorLive } = useServerLiveStatus();
  const {
    data: staffListRaw,
    isLoading: loadingStaff,
    isError: errorStaff,
  } = useStaffOnlineStatus();
  const {
    data: ticketStatsData,
    isLoading: loadingTickets,
    isError: errorTickets,
  } = useTicketStats();
  const {
    data: donationStatsData,
    isLoading: loadingDonations,
    isError: errorDonations,
  } = useDonationStats({ enabled: canSeeDonations });

  const serverStats = useMemo(() => {
    if (mockServerStats) return mockServerStats;

    const online = liveStatus?.online ?? resources?.status === 'running';
    return {
      online,
      status: resources?.status ?? (online ? 'running' : 'offline'),
      memory: {
        current: toSafeNumber(resources?.memory?.current, 0),
        limit: toSafeNumber(resources?.memory?.limit, 24576),
      },
      cpu: toSafeNumber(resources?.cpu, 0),
      players: {
        online: toSafeNumber(liveStatus?.players?.online ?? resources?.online, 0),
        max: toSafeNumber(liveStatus?.players?.max, 100),
      },
      global: {
        total: toSafeNumber(resources?.total_players, 0),
        new: toSafeNumber(resources?.new_players, 0),
        playtime: toSafeNumber(resources?.total_playtime_hours, 0),
      },
    };
  }, [resources, liveStatus, mockServerStats]);

  const staffOnline = useMemo(() => {
    if (mockStaffOnline) return mockStaffOnline;
    if (!Array.isArray(staffListRaw)) return [];

    return staffListRaw.filter(
      (s: StaffMember) =>
        isStaffRole(s?.role) && (s.mc_status === 'online' || s.discord_status !== 'offline'),
    );
  }, [staffListRaw, mockStaffOnline]);

  const ticketStats = useMemo(() => {
    const source = mockTicketStats ?? ticketStatsData;
    return {
      open: toSafeNumber(source?.open, 0),
      urgent: toSafeNumber(source?.urgent, 0),
    };
  }, [ticketStatsData, mockTicketStats]);

  const donationStats = useMemo(() => {
    const source = mockDonationStats ?? donationStatsData;
    const rawMonth =
      typeof source?.currentMonth === 'string'
        ? source.currentMonth
        : String(toSafeNumber(source?.currentMonth, 0).toFixed(2));
    return {
      currentMonth: Number.isFinite(Number.parseFloat(rawMonth)) ? rawMonth : '0.00',
      percentChange: toSafeNumber(source?.percentChange, 0),
    };
  }, [donationStatsData, mockDonationStats]);

  const isLoading =
    loadingResources || loadingLive || loadingStaff || loadingTickets || loadingDonations;
  const hasPartialError =
    !mockServerStats &&
    (errorResources || errorLive || errorStaff || errorTickets || errorDonations);

  if (isLoading && !mockServerStats) {
    return (
      <div
        style={{ padding: '5rem', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
      >
        <Loader style={{ height: 'auto', minHeight: '150px' }} />
      </div>
    );
  }

  return (
    <div
      className="dashboard-wrapper"
      style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}
    >
      {hasPartialError && (
        <output
          style={{
            padding: '0.85rem 1.25rem',
            borderRadius: '12px',
            background: 'rgba(250, 204, 21, 0.1)',
            border: '1px solid rgba(250, 204, 21, 0.35)',
            color: '#fde68a',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}
        >
          {t(
            'admin.dashboard.partial_error',
            'Algunas métricas del servidor no pudieron cargarse; mostrando valores seguros.',
          )}
        </output>
      )}

      {/* KPI CARDS */}
      <KPIStats
        serverStats={serverStats}
        ticketStats={ticketStats}
        donationStats={canSeeDonations || mockDonationStats ? donationStats : undefined}
      />

      {/* ANALYTICS SECTION */}
      <div className="admin-analytics-grid">
        <ResourceUsage cpu={serverStats.cpu} memory={serverStats.memory} />
        <StaffActivity staffOnline={staffOnline} serverOnline={serverStats.online} />
      </div>
    </div>
  );
}
