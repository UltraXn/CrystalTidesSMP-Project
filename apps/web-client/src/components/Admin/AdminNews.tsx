import { useState } from 'react';
import { Plus, Edit, Trash2, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Loader from '../UI/Loader';
import { formatDate } from '../../utils/date';
import NewsForm from './NewsForm';
import { DeleteNewsModal } from './News/DeleteNewsModal';
import type { NewsFormValues } from '@crystaltides/shared';
import { User } from '@supabase/supabase-js';
import {
  useAdminNews,
  useCreateNews,
  useUpdateNews,
  useDeleteNews,
} from '../../hooks/useAdminData';

interface NewsPost extends NewsFormValues {
  id?: number;
  created_at?: string;
  username?: string;
}

interface AdminNewsProps {
  user: User | null;
}

export default function AdminNews({ user }: Readonly<AdminNewsProps>) {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [currentPost, setCurrentPost] = useState<NewsPost | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  // TanStack Query Hooks
  const { data: news = [], isLoading: loading } = useAdminNews();
  const createMutation = useCreateNews();
  const updateMutation = useUpdateNews();
  const deleteMutation = useDeleteNews();

  const handleEdit = (post: NewsPost) => {
    setCurrentPost(post);
    setIsEditing(true);
  };

  const handleNew = () => {
    setCurrentPost({
      title: '',
      title_en: '',
      category: 'General',
      content: '',
      content_en: '',
      status: 'Draft',
      image: '',
    });
    setIsEditing(true);
  };

  const executeDelete = async () => {
    if (!deleteConfirm || !user) return;

    deleteMutation.mutate(deleteConfirm, {
      onSuccess: () => setDeleteConfirm(null),
    });
  };

  const handleSave = async (data: NewsFormValues) => {
    const username = user?.user_metadata?.full_name || user?.email || 'Admin';

    if (data.id) {
      updateMutation.mutate(
        {
          id: data.id,
          payload: { ...data, username, user_id: user?.id },
        },
        {
          onSuccess: () => {
            setIsEditing(false);
            setCurrentPost(null);
          },
        },
      );
    } else {
      createMutation.mutate(
        {
          ...data,
          author_id: user?.id,
          username,
        },
        {
          onSuccess: () => {
            setIsEditing(false);
            setCurrentPost(null);
          },
        },
      );
    }
  };

  const filteredNews = news.filter(
    (post: NewsPost) =>
      post.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      post.category.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  if (isEditing && currentPost) {
    return (
      <NewsForm
        initialData={currentPost}
        onSave={handleSave}
        onCancel={() => {
          setIsEditing(false);
          setCurrentPost(null);
        }}
        user={user}
      />
    );
  }

  const renderNewsContent = () => {
    if (loading) {
      return (
        <div style={{ padding: '8rem', display: 'flex', justifyContent: 'center' }}>
          <Loader />
        </div>
      );
    }

    if (filteredNews.length === 0) {
      return (
        <div className="poll-empty-state">
          <div className="poll-empty-icon-wrapper">
            <Search size={48} aria-hidden="true" />
          </div>
          <div>
            <h3
              style={{
                fontSize: '1.75rem',
                fontWeight: '900',
                color: '#fff',
                marginBottom: '0.75rem',
              }}
            >
              {t('admin.news.no_news')}
            </h3>
            <p
              style={{
                color: 'rgba(255,255,255,0.74)',
                maxWidth: '400px',
                margin: '0 auto 2.5rem',
                lineHeight: '1.6',
                textWrap: 'pretty',
              }}
            >
              {t(
                'admin.news.empty_search_desc',
                'No se han encontrado noticias que coincidan con tu búsqueda o aún no hay entradas.',
              )}
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={handleNew}
              style={{ padding: '1rem 2.5rem' }}
            >
              <Plus style={{ marginRight: '10px' }} aria-hidden="true" />{' '}
              {t('admin.news.write_btn')}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="news-cards-grid">
        {filteredNews.map((post: NewsPost) => (
          <div key={post.id} className="news-card-premium">
            <div className="news-card-image-wrapper">
              <img
                src={post.image?.trim() || '/images/ui/logo.webp'}
                className="news-card-image"
                alt={post.title}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/images/ui/logo.webp';
                }}
              />
              <div className="news-card-overlay"></div>
              <span className="news-card-badge">{post.category}</span>
              <span
                className="news-card-status"
                style={{
                  color: post.status === 'Published' ? '#4ade80' : '#fbbf24',
                  background:
                    post.status === 'Published'
                      ? 'rgba(74, 222, 128, 0.2)'
                      : 'rgba(251, 191, 36, 0.2)',
                  backdropFilter: 'blur(10px)',
                  border: `1px solid ${post.status === 'Published' ? 'rgba(74, 222, 128, 0.4)' : 'rgba(251, 191, 36, 0.4)'}`,
                }}
              >
                {post.status === 'Published'
                  ? t('admin.news.form.published')
                  : t('admin.news.form.draft')}
              </span>
            </div>

            <div className="news-card-content">
              <h4 className="news-card-title">{post.title}</h4>
              <div className="news-card-meta">
                <span className="tabular-nums">
                  {post.created_at ? formatDate(post.created_at) : '-'}
                </span>
                <span aria-hidden="true">•</span>
                <span>{post.username ?? 'Admin'}</span>
              </div>

              <div className="news-card-footer">
                <button
                  type="button"
                  onClick={() => handleEdit(post)}
                  className="event-btn-action"
                  title={t('admin.news.edit_title')}
                  aria-label={`${t('admin.news.edit_title')}: ${post.title}`}
                >
                  <Edit aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => post.id && setDeleteConfirm(post.id)}
                  className="event-btn-action delete"
                  title={t('admin.news.delete_tooltip')}
                  aria-label={`${t('admin.news.delete_tooltip')}: ${post.title}`}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="news-manager-container">
      <div className="news-header">
        <div className="news-search-wrapper">
          <Search className="news-search-icon" aria-hidden="true" />
          <input
            aria-label={t('admin.news.search_ph', 'Buscar noticias')}
            type="search"
            placeholder={t('admin.news.search_ph')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="news-search-input"
          />
        </div>
        <button type="button" className="btn-primary poll-new-btn" onClick={handleNew}>
          <Plus size={14} aria-hidden="true" /> {t('admin.news.write_btn')}
        </button>
      </div>

      {renderNewsContent()}

      <DeleteNewsModal
        isOpen={Boolean(deleteConfirm)}
        isPending={deleteMutation.isPending}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={executeDelete}
      />
    </div>
  );
}
