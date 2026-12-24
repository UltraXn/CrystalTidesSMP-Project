import { lazy, useEffect } from 'react';
import { useLocation } from 'react-router';
import { m as motion, Variants } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { getLandingSection } from '../config/landingSections';
import { FAQ_IDS } from '../config/faq';
import { SERVER_VERSION } from '../config/server';
import Hero from '../components/Hero';
import SectionDivider from '../components/Layout/SectionDivider';
import LazyWrapper from '../components/Utils/LazyWrapper';
import { useSEO } from '../hooks/useSEO';

// Skeleton Fallbacks
import ServerHistorySkeleton from '../components/Home/skeletons/ServerHistorySkeleton';
import AboutRolesSkeleton from '../components/Home/skeletons/AboutRolesSkeleton';
import StaffShowcaseSkeleton from '../components/Home/skeletons/StaffShowcaseSkeleton';
import RulesSkeleton from '../components/Home/skeletons/RulesSkeleton';
import DonorsSkeleton from '../components/Home/skeletons/DonorsSkeleton';
import ContestsSkeleton from '../components/Home/skeletons/ContestsSkeleton';
import BlogSkeleton from '../components/Home/skeletons/BlogSkeleton';
import StoriesSkeleton from '../components/Home/skeletons/StoriesSkeleton';
import SuggestionsSkeleton from '../components/Home/skeletons/SuggestionsSkeleton';

// Lazy load below-the-fold sections only when scrolled into view
const ServerHistory = lazy(() => import('../components/Home/ServerHistory'));
const AboutRoles = lazy(() => import('../components/Home/AboutRoles'));
const StaffShowcase = lazy(() => import('../components/Home/StaffShowcase'));
const Rules = lazy(() => import('./Rules'));
const Donors = lazy(() => import('./Donors'));
const Contests = lazy(() => import('./Contests'));
const Blog = lazy(() => import('./Blog'));
const Stories = lazy(() => import('./Stories'));
const Suggestions = lazy(() => import('./Suggestions'));

// Animation variant for reusing
const fadeUpVariant: Variants = {
  hidden: { opacity: 0, y: 50 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, ease: 'easeOut' as const },
  },
};

const SectionWithScroll = ({
  children,
  id,
  className,
}: {
  children: React.ReactNode;
  id?: string;
  className?: string;
}) => (
  <motion.div
    id={id}
    className={className}
    initial="hidden"
    whileInView="visible"
    viewport={{ once: true, margin: '0px' }}
    variants={fadeUpVariant}
  >
    {children}
  </motion.div>
);

const SECTION_CONFIG = [
  {
    id: 'hero',
    titleKey: 'seo.title',
    defaultTitle: `CrystalTides SMP | Servidor de Minecraft Survival ${SERVER_VERSION}`,
  },
  { id: 'history', titleKey: 'history_section.title', defaultTitle: 'Historia | CrystalTides SMP' },
  {
    id: 'mechanics',
    titleKey: 'about.roles.title',
    defaultTitle: 'Mecánicas y Clases | CrystalTides SMP',
  },
  {
    id: 'rules',
    titleKey: 'seo.rules.title',
    defaultTitle: 'Normativas del Servidor | CrystalTides SMP',
  },
  {
    id: 'donors',
    titleKey: 'seo.donors.title',
    defaultTitle: 'Donadores y Rangos Exclusivos | CrystalTides SMP',
  },
  { id: 'staff', titleKey: 'staff.title', defaultTitle: 'Equipo y Staff | CrystalTides SMP' },
  {
    id: 'contests',
    titleKey: 'seo.contests.title',
    defaultTitle: 'Concursos y Eventos | CrystalTides SMP',
  },
  {
    id: 'news',
    titleKey: 'seo.blog.title',
    defaultTitle: 'Noticias y Notas de Parche | CrystalTides SMP',
  },
  {
    id: 'stories',
    titleKey: 'seo.stories.title',
    defaultTitle: 'Historias y Crónicas | CrystalTides SMP',
  },
  {
    id: 'suggestions',
    titleKey: 'seo.suggestions.title',
    defaultTitle: 'Buzón de Sugerencias | CrystalTides SMP',
  },
] as const;

export default function Home() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const activeLandingSection = getLandingSection(pathname);
  const activeSectionMeta = activeLandingSection
    ? SECTION_CONFIG.find((section) => section.id === activeLandingSection)
    : undefined;
  const seoSectionKey = activeLandingSection === 'news' ? 'blog' : activeLandingSection;

  const homeTitle = t(
    'seo.title',
    `CrystalTides SMP | Servidor de Minecraft Survival Java ${SERVER_VERSION}`,
  );
  const defaultDesc = t(
    'seo.description',
    `CrystalTides SMP: Servidor de Minecraft Java Edition ${SERVER_VERSION} Survival Modded con mecánicas personalizadas, comunidad activa y experiencia única.`,
  );
  const defaultKeywords = t(
    'seo.keywords',
    `Minecraft Survival Java ${SERVER_VERSION}, Modded Survival SMP, Servidor Minecraft Java ${SERVER_VERSION}, CrystalTides SMP`,
  );

  const homeFaqJsonLd = !activeLandingSection
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        '@id': 'https://crystaltidessmp.net/#faq',
        mainEntity: FAQ_IDS.map((id) => ({
          '@type': 'Question',
          name: t(`home.faq.${id}_q`),
          acceptedAnswer: { '@type': 'Answer', text: t(`home.faq.${id}_a`) },
        })),
      }
    : undefined;

  useSEO({
    title: activeSectionMeta
      ? t(activeSectionMeta.titleKey, activeSectionMeta.defaultTitle)
      : homeTitle,
    description: seoSectionKey ? t(`seo.${seoSectionKey}.description`, defaultDesc) : defaultDesc,
    keywords: seoSectionKey ? t(`seo.${seoSectionKey}.keywords`, defaultKeywords) : defaultKeywords,
    canonical: activeLandingSection
      ? `https://crystaltidessmp.net/${activeLandingSection}`
      : 'https://crystaltidessmp.net/',
    jsonLd: homeFaqJsonLd,
  });

  // Dynamic browser tab title scrollspy based on active section
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY < 200) {
        document.title = t(
          'seo.title',
          `CrystalTides SMP | Servidor de Minecraft Survival ${SERVER_VERSION}`,
        );
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        const intersecting = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (intersecting.length > 0) {
          const activeId = intersecting[0].target.id;
          const config = SECTION_CONFIG.find((s) => s.id === activeId);
          if (config) {
            const rawTitle = t(config.titleKey, config.defaultTitle);
            document.title = rawTitle.includes('CrystalTides')
              ? rawTitle
              : `${rawTitle} | CrystalTides SMP`;
          }
        }
      },
      {
        rootMargin: '-15% 0px -50% 0px',
        threshold: [0.05, 0.3, 0.6],
      },
    );

    SECTION_CONFIG.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', handleScroll);
    };
  }, [t]);

  return (
    <div className="min-w-0 overflow-x-clip pb-16">
      <div id="hero">
        <Hero />
      </div>

      {/* 1. Sección de Historia: se superpone a la portada para fundirse con ella */}
      <div id="history" className="pointer-events-none relative z-10 -mt-[12svh] w-full">
        <LazyWrapper render={() => <ServerHistory />} fallback={<ServerHistorySkeleton />} />
      </div>

      {/* 2. Sección de Mecánicas y Roles */}
      <SectionWithScroll id="mechanics" className="max-w-440 mx-auto w-full">
        <LazyWrapper render={() => <AboutRoles />} fallback={<AboutRolesSkeleton />} />
      </SectionWithScroll>

      <SectionDivider />

      <SectionWithScroll id="rules" className="max-w-360 mx-auto w-full">
        <LazyWrapper render={() => <Rules embedded />} fallback={<RulesSkeleton />} />
      </SectionWithScroll>

      <SectionDivider />

      <SectionWithScroll id="donors" className="max-w-360 mx-auto w-full">
        <LazyWrapper render={() => <Donors embedded />} fallback={<DonorsSkeleton />} />
      </SectionWithScroll>

      <SectionDivider />

      <SectionWithScroll id="staff" className="max-w-360 mx-auto w-full">
        <LazyWrapper render={() => <StaffShowcase />} fallback={<StaffShowcaseSkeleton />} />
      </SectionWithScroll>

      <SectionDivider />

      <SectionWithScroll id="contests" className="max-w-360 mx-auto w-full">
        <LazyWrapper render={() => <Contests embedded />} fallback={<ContestsSkeleton />} />
      </SectionWithScroll>

      <SectionDivider />

      <SectionWithScroll id="news" className="max-w-360 mx-auto w-full">
        <LazyWrapper render={() => <Blog embedded />} fallback={<BlogSkeleton />} />
      </SectionWithScroll>

      <SectionDivider />

      <SectionWithScroll id="stories" className="max-w-360 mx-auto w-full">
        <LazyWrapper render={() => <Stories embedded />} fallback={<StoriesSkeleton />} />
      </SectionWithScroll>

      <SectionDivider />

      <SectionWithScroll id="suggestions" className="max-w-360 mx-auto w-full">
        <LazyWrapper render={() => <Suggestions embedded />} fallback={<SuggestionsSkeleton />} />
      </SectionWithScroll>
    </div>
  );
}
