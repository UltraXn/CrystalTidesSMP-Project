import { Loader2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { User } from '@supabase/supabase-js';
import type { NewsFormValues } from '@crystaltides/shared';
import { useNewsForm } from './News/useNewsForm';
import { NewsSpanishFields } from './News/NewsSpanishFields';
import { NewsEnglishFields } from './News/NewsEnglishFields';

interface NewsFormProps {
  initialData?: NewsFormValues;
  onSave: (data: NewsFormValues) => Promise<void>;
  onCancel: () => void;
  user: User | null;
}

export default function NewsForm({ initialData, onSave, onCancel }: Readonly<NewsFormProps>) {
  const { t } = useTranslation();
  const {
    form,
    contentFileInputRef,
    uploading,
    uploadError,
    translating,
    handleImageUpload,
    handleContentImageUpload,
    handleTranslate,
  } = useNewsForm(initialData);

  const {
    handleSubmit,
    watch,
    formState: { isSubmitting },
  } = form;

  const title = watch('title');
  const titleEn = watch('title_en');
  const content = watch('content');
  const contentEn = watch('content_en');

  const saveButtonLabel = initialData?.id
    ? t('admin.news.form.save')
    : t('admin.news.form.publish');

  return (
    <div className="news-form-container">
      <div className="news-header with-title" style={{ marginBottom: '1.5rem' }}>
        <h3
          style={{
            margin: 0,
            fontSize: 'clamp(1.25rem, 4vw, 1.5rem)',
            fontWeight: 700,
            color: '#fff',
          }}
        >
          {initialData?.id ? t('admin.news.edit_title') : t('admin.news.create_title')}
        </h3>
        <button
          type="button"
          className="btn-close-mini"
          onClick={onCancel}
          aria-label={t('common.close', 'Cerrar')}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <div
        className="poll-active-card"
        style={{ padding: 'clamp(1.25rem, 3vw, 2rem)', maxWidth: '100%', borderRadius: '18px' }}
      >
        <div className="modal-accent-line"></div>
        <form onSubmit={handleSubmit(onSave)} className="news-form-grid">
          <NewsSpanishFields
            form={form}
            contentFileInputRef={contentFileInputRef}
            translating={translating}
            uploading={uploading}
            onTranslateTitle={() => handleTranslate(title, 'en', 'title_en')}
            onTranslateContent={() => handleTranslate(content, 'en', 'content_en')}
            onContentImageUpload={handleContentImageUpload}
          />

          <NewsEnglishFields
            form={form}
            translating={translating}
            uploading={uploading}
            uploadError={uploadError}
            onTranslateTitle={() => handleTranslate(titleEn ?? '', 'es', 'title')}
            onTranslateContent={() => handleTranslate(contentEn ?? '', 'es', 'content')}
            onImageUpload={handleImageUpload}
          />

          <div className="news-form-footer">
            <button type="button" onClick={onCancel} className="modal-btn-secondary">
              {t('admin.news.cancel')}
            </button>
            <button type="submit" className="modal-btn-primary" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="spin" aria-hidden="true" /> : saveButtonLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
