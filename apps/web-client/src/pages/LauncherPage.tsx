import { useState, useCallback, type ReactNode } from 'react';
import { useSEO } from '../hooks/useSEO';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check, Minus, Plus } from 'lucide-react';
import AccentTitle from '../components/UI/AccentTitle';
import { ACTION_PRIMARY, EYEBROW, PAGE_WIDTH, TEXT_LINK } from '../components/Layout/pageStyles';

const LAUNCHER_VERSION = '0.1.5';
// Images are served as immutable for a year: the version in the URL makes each release's screenshots load.
const launcherImage = (name: string) =>
  `/images/launcher/launcher-lite-${name}.webp?v=${LAUNCHER_VERSION}`;
const RELEASES_URL = 'https://github.com/UltraXn/crystaltides-launcher-lite/releases/latest';

const CONSTANTS = {
  DISCORD_URL: 'https://discord.com/invite/TDmwYNnvyT',
  CANONICAL_URL: 'https://crystaltidessmp.net/launcher',
  WINDOWS_DOWNLOAD_URL: `${RELEASES_URL}/download/CrystalTides-Setup.exe`,
  CHECKSUMS_URL: `${RELEASES_URL}/download/SHA256SUMS.txt`,
  SEO_KEYWORDS:
    'CrystalTides Launcher, Launcher Lite, Minecraft Launcher, Modded SMP 1.21.1, CrystalTides SMP',
} as const;

const BAND_CLASS = 'border-t border-white/8';
const ALT_BAND_CLASS = 'border-t border-white/8 bg-[#0a0c11]';
const BAND_INNER_CLASS = `${PAGE_WIDTH} py-20 md:py-36`;
const RULED_COLUMN_CLASS = 'border-l border-white/8 pl-6';

type PlatformId = 'windows' | 'macos' | 'linux';

const PLATFORM_NAMES: Record<PlatformId, string> = {
  windows: 'Windows',
  macos: 'macOS',
  linux: 'Linux',
};

const REQUIREMENT_ROWS: Record<PlatformId, readonly (readonly [string, string])[]> = {
  windows: [
    ['label_system', 'windows_system'],
    ['label_ram', 'windows_ram'],
    ['label_storage', 'storage_value'],
  ],
  macos: [
    ['label_system', 'macos_system'],
    ['label_processor', 'macos_processor'],
    ['label_storage', 'storage_value'],
  ],
  linux: [
    ['label_distros', 'linux_distros'],
    ['label_format', 'linux_format'],
    ['label_libraries', 'linux_libraries'],
  ],
};

const PLATFORMS: readonly PlatformId[] = ['windows', 'macos', 'linux'];
const FAQ_IDS = ['security', 'java', 'mods', 'updates', 'size'] as const;

function SectionHeader({
  title,
  accent,
  subtitle,
}: Readonly<{ title: string; accent: string; subtitle?: string }>) {
  return (
    <div className="max-w-4xl">
      <h2 className="section-title">
        <AccentTitle title={title} accent={accent} />
      </h2>
      {subtitle && <p className="section-intro mt-5">{subtitle}</p>}
    </div>
  );
}

function ProductShot({
  src,
  alt,
  eager = false,
}: Readonly<{ src: string; alt: string; eager?: boolean }>) {
  return (
    <img
      src={src}
      alt={alt}
      width={1600}
      height={1000}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className="block h-auto w-full rounded-2xl"
    />
  );
}

function DownloadLink({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <a href={CONSTANTS.WINDOWS_DOWNLOAD_URL} className={ACTION_PRIMARY}>
      {children}
      <ArrowRight className="size-4" aria-hidden="true" />
    </a>
  );
}

function HeroSection() {
  const { t } = useTranslation();
  return (
    <header
      className={`${PAGE_WIDTH} grid items-center gap-14 pb-20 pt-32 md:pb-28 md:pt-48 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-20`}
    >
      <div className="min-w-0">
        <p className={`${EYEBROW} text-(--accent) flex items-center gap-2.5`}>
          <span aria-hidden="true" className="size-2 rounded-full bg-emerald-400" />
          {t('launcher_page.hero.eyebrow', { version: LAUNCHER_VERSION })}
        </p>
        <h1 className="[&_em]:text-(--accent) wrap-anywhere mt-7 text-[clamp(2.5rem,1.6rem+4vw,4.5rem)]/none font-extrabold tracking-[-0.03em] text-white lg:text-[clamp(2.75rem,5vw,4.5rem)]/none">
          <AccentTitle
            title={t('launcher_page.hero.title')}
            accent={t('launcher_page.hero.title_accent')}
          />
        </h1>
        <p className="section-intro mt-8">{t('launcher_page.hero.subtitle')}</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
          <DownloadLink>{t('launcher_page.hero.cta_primary')}</DownloadLink>
          <a href="#downloads" className={TEXT_LINK}>
            {t('launcher_page.hero.cta_secondary')}
            <ArrowRight className="size-4" aria-hidden="true" />
          </a>
        </div>
        <p className="border-white/8 mt-8 border-t pt-5 text-[13px] text-gray-400">
          {t('launcher_page.hero.meta')}
        </p>
      </div>
      <ProductShot
        src={launcherImage('main')}
        alt={t('launcher_page.hero.shot_alt')}
        eager
      />
    </header>
  );
}

function TrustStrip() {
  const { t } = useTranslation();
  const items = [
    t('launcher_page.trust.checksums'),
    t('launcher_page.trust.microsoft'),
    t('launcher_page.trust.updates'),
  ];
  return (
    <div className={ALT_BAND_CLASS}>
      <ul className={`${PAGE_WIDTH} grid gap-4 py-6 md:grid-cols-3 md:gap-0`}>
        {items.map((label) => (
          <li
            key={label}
            className="md:not-first:border-l md:not-first:pl-6 border-white/8 flex items-center gap-3 text-[15px] font-medium text-white"
          >
            <Check className="text-(--accent) size-4 shrink-0" aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function BenefitsSection() {
  const { t } = useTranslation();
  const benefits = [
    ['i.', 'size'],
    ['ii.', 'sync'],
    ['iii.', 'java'],
  ];
  return (
    <section className={BAND_CLASS}>
      <div className={`${BAND_INNER_CLASS} space-y-14`}>
        <SectionHeader
          title={t('launcher_page.benefits.title')}
          accent={t('launcher_page.benefits.title_accent')}
        />
        <div className="grid gap-10 md:grid-cols-3 md:gap-6">
          {benefits.map(([numeral, key]) => (
            <article key={key} className={RULED_COLUMN_CLASS}>
              <p
                aria-hidden="true"
                className="text-(--accent) text-[3.25rem]/none font-extrabold italic tracking-[-0.03em]"
              >
                {numeral}
              </p>
              <h3 className="mt-5 text-[1.75rem]/tight font-extrabold tracking-[-0.02em] text-white">
                {t(`launcher_page.benefits.${key}_title`)}
              </h3>
              <p className="mt-4 text-pretty text-base/relaxed text-gray-200">
                {t(`launcher_page.benefits.${key}_body`)}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function GallerySection() {
  const { t } = useTranslation();
  const shots = ['instances', 'settings'];
  return (
    <section className={ALT_BAND_CLASS}>
      <div className={`${BAND_INNER_CLASS} space-y-14`}>
        <SectionHeader
          title={t('launcher_page.gallery.title')}
          accent={t('launcher_page.gallery.title_accent')}
        />
        <div className="grid gap-12 md:grid-cols-2 md:gap-6">
          {shots.map((key) => (
            <figure key={key}>
              <ProductShot
                src={launcherImage(key)}
                alt={t(`launcher_page.gallery.${key}_alt`)}
              />
              <figcaption className="border-white/8 mt-6 border-t pt-5">
                <h3 className="text-lg font-semibold text-white">
                  {t(`launcher_page.gallery.${key}_title`)}
                </h3>
                <p className="mt-2 text-pretty text-[15px]/relaxed text-gray-300">
                  {t(`launcher_page.gallery.${key}_desc`)}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

function PlatformRequirements({ platform }: Readonly<{ platform: PlatformId }>) {
  const { t } = useTranslation();
  return (
    <div className={RULED_COLUMN_CLASS}>
      <h4 className={`${EYEBROW} text-(--accent) flex flex-wrap justify-between gap-2`}>
        {PLATFORM_NAMES[platform]}
        {platform !== 'windows' && (
          <span className="text-gray-400">{t('launcher_page.requirements.coming_soon')}</span>
        )}
      </h4>
      <dl>
        {REQUIREMENT_ROWS[platform].map(([labelKey, valueKey]) => (
          <div
            key={labelKey}
            className="border-white/8 flex items-baseline justify-between gap-6 border-b py-4"
          >
            <dt className="shrink-0 text-[13px] text-gray-400">
              {t(`launcher_page.requirements.${labelKey}`)}
            </dt>
            <dd className="text-right text-[15px]/snug font-medium text-white">
              {t(`launcher_page.requirements.${valueKey}`)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function PerformanceSection() {
  const { t } = useTranslation();
  // Installer of LAUNCHER_VERSION and the official mods as of 2026-12-29: check on each release.
  const stats = ['installer', 'mods', 'modpack'];
  return (
    <section className={BAND_CLASS}>
      <div className={BAND_INNER_CLASS}>
        <SectionHeader
          title={t('launcher_page.performance.title')}
          accent={t('launcher_page.performance.title_accent')}
          subtitle={t('launcher_page.performance.subtitle', { version: LAUNCHER_VERSION })}
        />
        <dl className="border-white/8 max-md:divide-white/8 mt-16 grid border-y max-md:divide-y md:grid-cols-3">
          {stats.map((key) => (
            <div
              key={key}
              className="md:not-first:border-l md:not-first:pl-8 border-white/8 first:text-(--accent) not-first:text-white md:py-13 flex flex-col-reverse justify-end py-10"
            >
              <dt className={`${EYEBROW} mt-4 text-gray-400`}>
                {t(`launcher_page.performance.${key}_label`)}
              </dt>
              <dd className="whitespace-nowrap text-[clamp(3rem,2rem+3.6vw,5.5rem)]/none font-extrabold tracking-[-0.03em] md:text-[clamp(2.5rem,6vw,5.5rem)]/none">
                {t(`launcher_page.performance.${key}_value`)}
              </dd>
            </div>
          ))}
        </dl>
        <h3 className="mb-9 mt-20 text-[1.75rem]/tight font-extrabold tracking-[-0.02em] text-white">
          {t('launcher_page.requirements.title')}
        </h3>
        <div className="grid gap-12 lg:grid-cols-3 lg:gap-6">
          {PLATFORMS.map((platform) => (
            <PlatformRequirements key={platform} platform={platform} />
          ))}
        </div>
      </div>
    </section>
  );
}

function DownloadColumn({ platform }: Readonly<{ platform: PlatformId }>) {
  const { t } = useTranslation();
  const available = platform === 'windows';
  return (
    <div className={`border-t-2 pt-7 ${available ? 'border-(--accent)' : 'border-white/15'}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-[1.75rem]/tight font-extrabold tracking-[-0.02em] text-white">
          {PLATFORM_NAMES[platform]}
        </h3>
        <span
          className={`text-[13px] font-medium ${available ? 'text-(--accent)' : 'text-gray-400'}`}
        >
          {t(`launcher_page.download.${available ? 'recommended' : 'coming_soon'}`)}
        </span>
      </div>
      <p className="mt-4 text-[13px] text-gray-400">
        {t(`launcher_page.download.${platform}_format`)}
      </p>
      <p className="mb-6 mt-5 text-pretty text-base/relaxed text-gray-200">
        {t(`launcher_page.download.${platform}_desc`)}
      </p>
      {available ? (
        <>
          <DownloadLink>{t(`launcher_page.download.${platform}_cta`)}</DownloadLink>
          <a
            href={CONSTANTS.CHECKSUMS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-visible:outline-(--accent) mt-3 flex min-h-11 w-fit items-center rounded-sm text-[13px] text-gray-300 underline-offset-4 hover:text-white hover:underline focus-visible:outline-2"
          >
            {t('launcher_page.download.verify')}
          </a>
        </>
      ) : (
        <button
          type="button"
          disabled
          className="inline-flex min-h-12 cursor-not-allowed items-center text-[15px] font-semibold text-gray-400"
        >
          {t(`launcher_page.download.${platform}_cta`)}
        </button>
      )}
    </div>
  );
}

function DownloadSection() {
  const { t } = useTranslation();
  return (
    <section id="downloads" className={ALT_BAND_CLASS}>
      <div className={BAND_INNER_CLASS}>
        <SectionHeader
          title={t('launcher_page.download.title')}
          accent={t('launcher_page.download.title_accent')}
          subtitle={t('launcher_page.download.subtitle')}
        />
        <div className="mt-16 grid gap-14 lg:grid-cols-3 lg:gap-6">
          {PLATFORMS.map((platform) => (
            <DownloadColumn key={platform} platform={platform} />
          ))}
        </div>
        <p className="mt-14 flex flex-wrap items-center gap-2 text-[13px] text-gray-400">
          {t('launcher_page.download.version_note', { version: LAUNCHER_VERSION })}
          <a
            href={RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`${TEXT_LINK} text-[13px]! text-(--accent)!`}
          >
            {t('launcher_page.download.release_notes')}
          </a>
        </p>
      </div>
    </section>
  );
}

function FaqItem({
  id,
  isOpen,
  onToggle,
}: Readonly<{ id: string; isOpen: boolean; onToggle: (id: string) => void }>) {
  const { t } = useTranslation();
  const Icon = isOpen ? Minus : Plus;
  return (
    <div className="border-white/8 border-b">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={`launcher-faq-${id}`}
        onClick={() => onToggle(id)}
        className="focus-visible:outline-(--accent) min-h-18 flex w-full cursor-pointer items-center justify-between gap-6 rounded-lg py-5 text-left text-lg font-semibold focus-visible:outline-2"
      >
        <span className={isOpen ? 'text-(--accent)' : 'text-white'}>
          {t(`launcher_page.faq.${id}_q`)}
        </span>
        <Icon className="text-(--accent) size-5 shrink-0" aria-hidden="true" />
      </button>
      {isOpen && (
        <p
          id={`launcher-faq-${id}`}
          className="max-w-[65ch] text-pretty pb-7 text-base/relaxed text-gray-200"
        >
          {t(`launcher_page.faq.${id}_a`)}
        </p>
      )}
    </div>
  );
}

function FaqSection() {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string | null>(FAQ_IDS[0]);
  const toggle = useCallback((id: string) => {
    setOpenId((current) => (current === id ? null : id));
  }, []);

  return (
    <section className={BAND_CLASS}>
      <div
        className={`${BAND_INNER_CLASS} grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-20`}
      >
        <SectionHeader
          title={t('launcher_page.faq.title')}
          accent={t('launcher_page.faq.title_accent')}
          subtitle={t('launcher_page.faq.subtitle')}
        />
        <div className="border-white/8 border-t">
          {FAQ_IDS.map((id) => (
            <FaqItem key={id} id={id} isOpen={openId === id} onToggle={toggle} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  const { t } = useTranslation();
  return (
    <section className={ALT_BAND_CLASS}>
      <div
        className={`${BAND_INNER_CLASS} grid items-center gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-16`}
      >
        <h2 className="[&_em]:text-(--accent) text-[clamp(3rem,1.6rem+5.4vw,6rem)]/[0.98] font-extrabold tracking-[-0.03em] text-white">
          <AccentTitle
            title={t('launcher_page.cta.title')}
            accent={t('launcher_page.cta.title_accent')}
          />
        </h2>
        <div>
          <p className="section-intro">{t('launcher_page.cta.subtitle')}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-3">
            <DownloadLink>{t('launcher_page.cta.primary')}</DownloadLink>
            <a
              href={CONSTANTS.DISCORD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={TEXT_LINK}
            >
              {t('launcher_page.cta.discord')}
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function LauncherPage() {
  const { t } = useTranslation();

  useSEO({
    title: t('launcher_page.seo_title'),
    description: t('launcher_page.seo_desc'),
    keywords: CONSTANTS.SEO_KEYWORDS,
    canonical: CONSTANTS.CANONICAL_URL,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'CrystalTides Launcher',
        applicationCategory: 'GameApplication',
        operatingSystem: 'Windows 10, Windows 11',
        url: CONSTANTS.CANONICAL_URL,
        description: t('launcher_page.seo_desc'),
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        publisher: {
          '@type': 'Organization',
          name: 'CrystalTides SMP',
          url: 'https://crystaltidessmp.net/',
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: t('nav.home'),
            item: 'https://crystaltidessmp.net/',
          },
          { '@type': 'ListItem', position: 2, name: 'Launcher', item: CONSTANTS.CANONICAL_URL },
        ],
      },
    ],
  });

  return (
    <div className="selection:bg-(--accent)/30 min-h-screen overflow-x-hidden text-white">
      <HeroSection />
      <TrustStrip />
      <BenefitsSection />
      <GallerySection />
      <PerformanceSection />
      <DownloadSection />
      <FaqSection />
      <FinalCta />
    </div>
  );
}
