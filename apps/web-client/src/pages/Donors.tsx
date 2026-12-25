import { useMemo, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { m as motion } from 'framer-motion';
import { z } from 'zod';
import Section from '../components/Layout/Section';
import AccentTitle from '../components/UI/AccentTitle';
import EmblaCarousel from '../components/UI/EmblaCarousel';
import LoadError from '../components/UI/LoadError';
import { DonorWheelBones, LoadingRegion } from '../components/Skeletons/SkeletonBlocks';
import { KoFiButton } from '../components/Widgets/KoFi';
import DonationFeed from '../components/Widgets/DonationFeed';
import { useSiteSettings } from '../hooks/useAdminData';
import { useSEO } from '../hooks/useSEO';

const CAROUSEL_OPTIONS = { loop: true };

const RANK_BADGE_CONTAINER_STYLE: CSSProperties = {
  display: 'flex',
  gap: '0.5rem',
  justifyContent: 'center',
  alignItems: 'center',
};

const RANK_IMAGES: Record<string, string> = {
  donador: '/ranks/rank-donador.png',
  fundador: '/ranks/rank-fundador.png',
  killu: '/ranks/rank-killu.png',
  neroferno: '/ranks/rank-neroferno.png',
  developer: '/ranks/developer.png',
  admin: '/ranks/admin.png',
  mod: '/ranks/moderator.png',
  helper: '/ranks/helper.png',
  staff: '/ranks/staff.png',
};

type TranslateFn = ReturnType<typeof useTranslation>['t'];

export interface DonorProfile {
  name: string;
  rank: React.ReactNode;
  image: string;
  description: string;
}

const savedDonorsSchema = z.array(
  z.object({
    name: z.string().min(1),
    skinUrl: z.string().nullish(),
    description: z.string().nullish(),
    description_en: z.string().nullish(),
    ranks: z.array(z.string()).nullish(),
  }),
);
type SavedDonor = z.infer<typeof savedDonorsSchema>[number];

function RankBadgeGroup({ ranks, t }: Readonly<{ ranks: readonly string[]; t: TranslateFn }>) {
  const validRanks = ranks.filter((rank) => Boolean(RANK_IMAGES[rank]));

  return (
    <div style={RANK_BADGE_CONTAINER_STYLE}>
      {validRanks.map((rank) => {
        const badgeLabel = t(`donors.ranks.${rank}`);
        return (
          <img
            key={rank}
            src={RANK_IMAGES[rank]}
            alt={badgeLabel}
            title={badgeLabel}
            width={87}
            height={14}
            loading="lazy"
            decoding="async"
          />
        );
      })}
    </div>
  );
}

/** `null` when the saved list cannot be read, which is not the same as having no donors. */
function readSavedDonors(saved: unknown): SavedDonor[] | null {
  if (!saved) return [];
  try {
    const list: unknown = typeof saved === 'string' ? JSON.parse(saved) : saved;
    return savedDonorsSchema.safeParse(list).data ?? null;
  } catch {
    return null;
  }
}

function resolveDonorDescription(donor: SavedDonor, isEn: boolean): string {
  if (isEn && donor.description_en) return donor.description_en;
  return donor.description ?? '';
}

function DonorsSectionTitle() {
  const { t } = useTranslation();

  return (
    <span className="flex items-center gap-5">
      <img
        src="/skins/kiru.png"
        alt=""
        aria-hidden="true"
        width={48}
        height={48}
        loading="lazy"
        decoding="async"
        className="size-10 shrink-0 object-contain md:size-12"
      />
      <span>
        <AccentTitle title={t('donors.title')} accent={t('donors.title_accent')} />
      </span>
    </span>
  );
}

function RecentDonations() {
  const { t } = useTranslation();

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-100px' }}
      transition={{ duration: 0.6 }}
      className="mb-20"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-2xl font-extrabold tracking-tight text-white md:text-4xl">
          {t('donors.latest_title')}
        </h3>
        <KoFiButton text={t('hero.kofi_text')} />
      </div>
      <DonationFeed />
    </motion.div>
  );
}

interface DonorListProps {
  /** `null` when the list could not be loaded. */
  donors: DonorProfile[] | null;
  isLoading: boolean;
  onRetry: () => void;
}

function DonorList({ donors, isLoading, onRetry }: Readonly<DonorListProps>) {
  const { t } = useTranslation();

  if (isLoading)
    return (
      <LoadingRegion label={t('donors.loading')}>
        <DonorWheelBones />
      </LoadingRegion>
    );
  if (!donors) return <LoadError message={t('donors.load_error')} onRetry={onRetry} />;
  if (donors.length === 0) {
    return <p className="text-pretty text-center text-slate-300">{t('donors.empty')}</p>;
  }
  return <EmblaCarousel slides={donors} options={CAROUSEL_OPTIONS} />;
}

export default function Donors({ embedded = false }: Readonly<{ embedded?: boolean }> = {}) {
  const { t, i18n } = useTranslation();

  useSEO({
    title: t('seo.donors.title'),
    description: t('seo.donors.description'),
    keywords: t('seo.donors.keywords'),
    canonical: 'https://crystaltidessmp.net/donors',
    enabled: !embedded,
  });

  const { data: settings, isPending, refetch } = useSiteSettings();

  const donors = useMemo(() => {
    const saved = settings ? readSavedDonors(settings.donors_list) : null;
    if (!saved) return null;

    const isEn = i18n.language.startsWith('en');
    return saved.map((donor) => ({
      name: donor.name,
      image: donor.skinUrl ?? `https://mc-heads.net/avatar/${donor.name}/128`,
      description: resolveDonorDescription(donor, isEn),
      rank: <RankBadgeGroup ranks={donor.ranks ?? []} t={t} />,
    }));
  }, [settings, i18n.language, t]);

  return (
    <div className={embedded ? '' : 'min-h-dvh pt-24'}>
      <Section title={<DonorsSectionTitle />}>
        <p className="section-intro md:ml-17 mb-20">{t('donors.intro')}</p>

        <RecentDonations />

        <div className="border-t border-white/10 pt-10">
          <DonorList donors={donors} isLoading={isPending} onRetry={() => void refetch()} />
        </div>
      </Section>
    </div>
  );
}
