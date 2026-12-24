import { useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { m as motion } from 'framer-motion';
import { WikiMainSkeleton, WikiTreeSkeleton } from '../components/Skeletons/PageSkeletons';
import { useSEO } from '../hooks/useSEO';
import { useWikiData } from '../hooks/useWikiData';
import WikiTreeSidebar from '../components/Wiki/WikiTreeSidebar';
import WikiPortalView from '../components/Wiki/WikiPortalView';
import WikiArticleToolbar from '../components/Wiki/WikiArticleToolbar';
import WikiArticleHeader from '../components/Wiki/WikiArticleHeader';
import AccentTitle from '../components/UI/AccentTitle';
import WikiArticleDetail from '../components/Wiki/WikiArticleDetail';
import type { WikiArticle } from '../services/wikiService';
import '../styles/pages/wiki.css';

const PAGE_WIDTH = 'max-w-360 xl:px-30 mx-auto w-full px-4 sm:px-8';

/** Splits the opening paragraph (page header) from the rest (article body). */
function splitLead(article: WikiArticle): { lead: string; body: string } {
  const text = (article.content || article.description || '').replaceAll('\\n', '\n').trim();
  const [lead, ...rest] = text.split(/\n\s*\n/);
  return { lead, body: rest.join('\n\n') };
}

export default function Wiki() {
  const { slug } = useParams();
  const { t } = useTranslation();

  const {
    articles,
    currentArticle,
    loading,
    articleLoading,
    portalSearch,
    setPortalSearch,
    portalArticles,
    prevArticle,
    nextArticle,
    categoryCounts,
    isMobArticle,
  } = useWikiData(slug);

  const { lead, body } = currentArticle ? splitLead(currentArticle) : { lead: '', body: '' };

  const canonicalUrl = slug
    ? `https://crystaltidessmp.net/wiki/${encodeURIComponent(slug)}`
    : 'https://crystaltidessmp.net/wiki';

  const articleDescription = lead
    ? lead.replace(/[#*_`>[\]]/g, '').slice(0, 155)
    : t('seo.wiki_desc');

  const isNotFound = Boolean(slug) && !loading && !articleLoading && !currentArticle;

  useSEO({
    title: currentArticle
      ? `${currentArticle.title} | Wiki CrystalTides SMP`
      : slug
        ? `Wiki - ${slug.replaceAll('-', ' ')} | CrystalTides SMP`
        : t('seo.wiki_title'),
    description: slug ? articleDescription : t('seo.wiki_desc'),
    keywords: t('seo.wiki_keywords'),
    canonical: canonicalUrl,
    ogType: slug ? 'article' : 'website',
    noindex: isNotFound,
    jsonLd: currentArticle
      ? [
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
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Wiki',
                item: 'https://crystaltidessmp.net/wiki',
              },
              { '@type': 'ListItem', position: 3, name: currentArticle.title, item: canonicalUrl },
            ],
          },
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: currentArticle.title,
            description: articleDescription,
            mainEntityOfPage: canonicalUrl,
            publisher: {
              '@type': 'Organization',
              name: 'CrystalTides SMP',
              url: 'https://crystaltidessmp.net/',
            },
          },
        ]
      : undefined,
  });

  const renderHeader = () => {
    if (!slug) {
      return (
        <header>
          <h1 className="[&_em]:text-(--accent) max-w-4xl text-balance text-4xl/tight font-extrabold tracking-tight text-white sm:text-[68px]/[1.05]">
            <AccentTitle
              title={t('wiki.portal.title', 'Bienvenido a la Wiki de CrystalTides')}
              accent={t('wiki.portal.title_accent')}
            />
          </h1>
          <p className="section-intro mt-7">
            {t(
              'wiki.portal.intro',
              'El compendio definitivo para aventureros de CrystalTides SMP. Consulta información técnica, modelos 3D de criaturas con sus animaciones, estadísticas de combate, comandos esenciales y guías de economía.',
            )}
          </p>
        </header>
      );
    }

    return (
      <>
        <WikiArticleToolbar
          currentArticle={currentArticle}
          prevArticle={prevArticle}
          nextArticle={nextArticle}
        />
        {currentArticle && (
          <WikiArticleHeader article={currentArticle} lead={isMobArticle ? lead : undefined} />
        )}
      </>
    );
  };

  const renderMain = () => {
    if (loading || articleLoading) {
      return (
        <WikiMainSkeleton
          isArticle={Boolean(slug)}
          label={
            loading
              ? t('wiki.loading_catalog', 'Abriendo los tomos de la Wiki...')
              : t('wiki.loading_article', 'Abriendo artículo e invocando modelo...')
          }
        />
      );
    }
    if (!slug) {
      return (
        <WikiPortalView
          portalArticles={portalArticles}
          portalSearch={portalSearch}
          onSearchChange={setPortalSearch}
          categoryCounts={categoryCounts}
        />
      );
    }
    return (
      currentArticle && (
        <WikiArticleDetail article={currentArticle} isMobArticle={isMobArticle} body={body} />
      )
    );
  };

  return (
    <div className="wiki-container min-h-dvh pb-24">
      <div className="border-b border-white/10">
        <div className={`${PAGE_WIDTH} pb-16 ${slug ? 'pt-28' : 'pt-32 lg:pt-52'}`}>
          {renderHeader()}
        </div>
      </div>

      <div
        className={`${PAGE_WIDTH} grid grid-cols-1 items-start gap-16 pt-16 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:gap-12`}
      >
        {loading ? <WikiTreeSkeleton /> : <WikiTreeSidebar articles={articles} />}
        <motion.div
          key={slug ?? 'portal'}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="min-w-0"
        >
          {renderMain()}
        </motion.div>
      </div>
    </div>
  );
}
