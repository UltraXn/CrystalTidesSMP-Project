import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { m as motion, AnimatePresence } from 'framer-motion';
import { Briefcase } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Section from '../Layout/Section';
import StaffShowcaseSkeleton from './skeletons/StaffShowcaseSkeleton';
import type { StaffMember } from './Staff/staffData';
import { FALLBACK_STAFF } from './Staff/staffData';
import { StaffCard } from './Staff/StaffCard';
import { StaffDiscordBanner } from './Staff/StaffDiscordBanner';
import {
  fetchStaffPresence,
  statusOf,
  toStatusByNick,
  type StaffStatusByNick,
} from '../../services/staffPresence';
import AccentTitle from '../UI/AccentTitle';

const API_URL = import.meta.env.VITE_API_URL || '/api';

interface StaffShowcaseProps {
  mockStaff?: StaffMember[];
  mockOnlineStatus?: Record<string, { mc: string; discord: string }>;
  mockRecruitment?: { status: string; link: string };
}

function resolveStaffList(
  mockStaff?: StaffMember[],
  settingsData?: { staff_cards?: string | StaffMember[] },
): StaffMember[] {
  if (mockStaff) return mockStaff;
  if (!settingsData) return FALLBACK_STAFF;
  if (settingsData.staff_cards) {
    try {
      const parsed =
        typeof settingsData.staff_cards === 'string'
          ? JSON.parse(settingsData.staff_cards)
          : settingsData.staff_cards;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : FALLBACK_STAFF;
    } catch {
      return FALLBACK_STAFF;
    }
  }
  return FALLBACK_STAFF;
}

export default function StaffShowcase({
  mockStaff,
  mockOnlineStatus,
  mockRecruitment,
}: Readonly<StaffShowcaseProps>) {
  const { t, i18n } = useTranslation();
  const [activeChannelIdx, setActiveChannelIdx] = useState<number>(0);
  const [hoveredDiscord, setHoveredDiscord] = useState<string | null>(null);

  const { data: settingsData, isLoading: loading } = useQuery({
    queryKey: ['staffShowcaseSettings'],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/settings?t=${Date.now()}`);
      if (!res.ok) throw new Error(`Fetch settings failed with status: ${res.status}`);
      return res.json();
    },
    enabled: !mockStaff,
    staleTime: 60_000,
  });

  const staff = resolveStaffList(mockStaff, settingsData);
  const recruitment = mockRecruitment ?? {
    status: settingsData?.recruitment_status || 'false',
    link: settingsData?.recruitment_link || '',
  };

  const { data: onlineStaff = null } = useQuery<StaffStatusByNick | null>({
    queryKey: ['staffOnlineStatus'],
    queryFn: async ({ signal }) => toStatusByNick(await fetchStaffPresence(signal)),
    enabled: !mockStaff,
    refetchInterval: 30000,
    initialData: mockOnlineStatus,
  });

  if (loading) {
    return <StaffShowcaseSkeleton />;
  }

  return (
    <Section
      title={
        <AccentTitle title={t('staff.title', 'Nuestro Equipo')} accent={t('staff.title_accent')} />
      }
    >
      <p className="section-intro mb-14">
        {t(
          'staff.subtitle',
          'Un equipo de 4 personas unidas por la pasión, el código, el arte y el caos controlado: la voz y comunidad de Killu, la infraestructura eufórica de Nero, la estética limpia de Churly y el testing implacable de Japa.',
        )}
      </p>

      {/* Recruitment Banner */}
      <AnimatePresence>
        {recruitment.status === 'true' && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mb-12 text-center"
          >
            <a
              href={recruitment.link || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-3 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-8 py-3 font-bold text-emerald-400 no-underline transition-colors hover:scale-105 hover:bg-emerald-500/20"
            >
              <Briefcase size={18} /> {t('staff.hiring_title', '¿Quieres unirte?')} -{' '}
              {t('staff.hiring_action', '¡Estamos buscando staff!')}
            </a>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Staff Cards Grid */}
      <div className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
        {staff.map((member) => {
          const status = statusOf(onlineStaff, member.mc_nickname ?? member.name);
          const isMcOnlineForMember = statusOf(onlineStaff, member.name)?.mc === 'online';

          return (
            <StaffCard
              key={member.id}
              member={member}
              status={status}
              hoveredDiscord={hoveredDiscord}
              setHoveredDiscord={setHoveredDiscord}
              lang={i18n.language}
              isMcOnlineForMember={isMcOnlineForMember}
            />
          );
        })}
      </div>

      {/* Live Discord Community Showcase Banner */}
      <StaffDiscordBanner
        activeChannelIdx={activeChannelIdx}
        setActiveChannelIdx={setActiveChannelIdx}
      />
    </Section>
  );
}
