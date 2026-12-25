import { Edit, Trash2, Book, Globe, Tag, Box, Layers } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WikiArticle, WIKI_CATEGORIES } from '../../../services/wikiService';
import { LoadingRegion, RowBones } from '../../Skeletons/SkeletonBlocks';

interface WikiArticleListProps {
  articles: WikiArticle[];
  loading: boolean;
  onEdit: (article: WikiArticle) => void;
  onDelete: (id: number) => void;
}

export default function WikiArticleList({
  articles,
  loading,
  onEdit,
  onDelete,
}: Readonly<WikiArticleListProps>) {
  const { t } = useTranslation();

  if (loading) {
    return (
      <LoadingRegion label={t('admin.wiki.loading')}>
        <RowBones avatar={false} />
      </LoadingRegion>
    );
  }

  if (articles.length === 0) {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '4rem',
          border: '1px dashed rgba(255,255,255,0.14)',
          borderRadius: '16px',
        }}
      >
        <Book size={48} aria-hidden="true" style={{ marginBottom: '1rem', color: '#94a3b8' }} />
        <p style={{ fontSize: '0.95rem', color: '#cbd5e1', textWrap: 'pretty' }}>
          {t('admin.wiki.no_articles')}
        </p>
      </div>
    );
  }

  return (
    <div
      className="article-grid"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))',
        gap: '1.2rem',
      }}
    >
      {articles.map((article) => {
        const categoryObj = WIKI_CATEGORIES.find((c) => c.id === article.category);
        const categoryName = t(
          `admin.wiki.category_names.${article.category}`,
          categoryObj?.name ?? article.category,
        );

        return (
          <article
            key={article.id}
            className="article-card"
            style={{
              background: '#111316',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '18px',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                marginBottom: '0.75rem',
                gap: '0.75rem',
              }}
            >
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', minWidth: 0 }}>
                <span className="wiki-badge">{categoryName}</span>
                {article.boss_mod_name && (
                  <span className="wiki-badge">
                    <Layers size={12} aria-hidden="true" /> {article.boss_mod_name}
                  </span>
                )}
                {article.model_3d_url && (
                  <span className="wiki-badge">
                    <Box size={12} aria-hidden="true" /> 3D
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                <button
                  aria-label={t('admin.wiki.edit_article', `Editar artículo ${article.title}`, {
                    title: article.title,
                  })}
                  type="button"
                  onClick={() => onEdit(article)}
                  className="admin-icon-btn"
                >
                  <Edit size={16} aria-hidden="true" />
                </button>
                <button
                  aria-label={t('admin.wiki.delete_article', `Eliminar artículo ${article.title}`, {
                    title: article.title,
                  })}
                  type="button"
                  onClick={() => onDelete(article.id)}
                  className="admin-icon-btn delete"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            <h3
              style={{
                fontSize: '1.05rem',
                fontWeight: 'bold',
                marginBottom: '0.3rem',
                color: '#fff',
                lineHeight: '1.3',
              }}
            >
              {article.title}
            </h3>
            <p
              style={{
                fontSize: '0.75rem',
                color: '#cbd5e1',
                marginBottom: '0.8rem',
                fontFamily: 'monospace',
              }}
            >
              /{article.slug}
            </p>

            {/* Card Footer Info */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '0.75rem',
                color: '#cbd5e1',
                marginTop: 'auto',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Globe size={12} /> {t('admin.wiki.public')}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Tag size={12} /> {article.content.length} {t('admin.wiki.char_count')}
              </span>
            </div>
          </article>
        );
      })}
    </div>
  );
}
