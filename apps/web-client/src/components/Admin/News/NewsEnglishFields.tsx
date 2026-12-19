import React from 'react';
import { UseFormReturn } from 'react-hook-form';
import { Image as ImageIcon, Loader2, AlertTriangle, Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { NewsFormValues } from '@crystaltides/shared';

interface NewsEnglishFieldsProps {
  form: UseFormReturn<NewsFormValues>;
  translating: boolean;
  uploading: boolean;
  uploadError: string | null;
  onTranslateTitle: () => void;
  onTranslateContent: () => void;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export function NewsEnglishFields({
  form,
  translating,
  uploading,
  uploadError,
  onTranslateTitle,
  onTranslateContent,
  onImageUpload,
}: Readonly<NewsEnglishFieldsProps>) {
  const { t } = useTranslation();
  const {
    register,
    watch,
    formState: { errors },
  } = form;
  const titleEn = watch('title_en');
  const contentEn = watch('content_en');
  const image = watch('image');

  return (
    <div className="news-form-section">
      <h4>
        <Languages aria-hidden="true" />{' '}
        {t('admin.news.form_extras.config_en', 'English Version')}
      </h4>

      <div className="form-group">
        <label htmlFor="news-form-title-en" className="admin-label-premium">
          {t('admin.news.form.title')} {t('admin.news.english_suffix')}
        </label>
        <input
          id="news-form-title-en"
          type="text"
          className="admin-input-premium"
          aria-invalid={Boolean(errors.title_en)}
          {...register('title_en')}
          placeholder={t('admin.news.form_extras.title_en_ph', 'Catchy title in English...')}
        />
        {errors.title_en && (
          <span
            style={{
              color: '#f87171',
              fontSize: '0.75rem',
              fontWeight: 700,
              marginTop: '5px',
              display: 'block',
            }}
          >
            {errors.title_en.message}
          </span>
        )}

        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
          <button
            type="button"
            className="btn-translate-premium"
            onClick={onTranslateTitle}
            disabled={translating || !titleEn}
          >
            {translating ? (
              <Loader2 className="spin" aria-hidden="true" />
            ) : (
              <Languages aria-hidden="true" />
            )}{' '}
            {t('admin.news.translate_to_es_title')}
          </button>
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="news-form-content-en" className="admin-label-premium">
          {t('admin.news.form.content')} {t('admin.news.english_suffix')}
        </label>
        <textarea
          id="news-form-content-en"
          className="admin-textarea-premium"
          aria-invalid={Boolean(errors.content_en)}
          rows={12}
          {...register('content_en')}
          placeholder={t(
            'admin.news.form_extras.content_en_ph',
            'Develop the news content in English...',
          )}
        ></textarea>
        {errors.content_en && (
          <span
            style={{
              color: '#f87171',
              fontSize: '0.75rem',
              fontWeight: 700,
              marginTop: '5px',
              display: 'block',
            }}
          >
            {errors.content_en.message}
          </span>
        )}

        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
          <button
            type="button"
            className="btn-translate-premium"
            onClick={onTranslateContent}
            disabled={translating || !contentEn}
          >
            {translating ? (
              <Loader2 className="spin" aria-hidden="true" />
            ) : (
              <Languages aria-hidden="true" />
            )}{' '}
            {t('admin.news.translate_to_es_content')}
          </button>
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="news-form-image" className="admin-label-premium">
          {t('admin.news.form.image')}
        </label>
        <div className="news-img-preview-wrapper" style={{ marginBottom: '1rem' }}>
          {image ? (
            <img src={image} className="news-img-preview" alt="Preview" />
          ) : (
            <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.74)' }}>
              <ImageIcon size={40} style={{ marginBottom: '10px', opacity: 0.65 }} aria-hidden="true" />
              <p style={{ fontSize: '0.8rem', fontWeight: 800 }}>
                {t('admin.news.no_cover_image', 'SIN IMAGEN PORTADA')}
              </p>
            </div>
          )}
          {uploading && (
            <div className="news-upload-loading">
              <Loader2 className="spin" size={24} aria-hidden="true" />
              <span>{t('admin.news.uploading', 'SUBIENDO...')}</span>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: '1rem' }}>
          <input
            id="news-form-image"
            type="text"
            className="admin-input-premium"
            placeholder="https://su-imagen.webp"
            {...register('image')}
            style={{ flex: 1 }}
          />
          <button
            type="button"
            aria-label={t('admin.news.upload_image', 'Subir imagen')}
            className="modal-btn-primary"
            style={{
              width: '54px',
              height: '54px',
              padding: 0,
              borderRadius: '14px',
              flexShrink: 0,
              justifyContent: 'center',
            }}
            onClick={() => {
              const input = document.createElement('input');
              input.type = 'file';
              input.accept = 'image/*';
              input.onchange = (e: Event) =>
                onImageUpload(e as unknown as React.ChangeEvent<HTMLInputElement>);
              input.click();
            }}
            disabled={uploading}
          >
            <ImageIcon size={20} aria-hidden="true" />
          </button>
        </div>
        {uploadError && (
          <output
            style={{
              background: 'rgba(239, 68, 68, 0.14)',
              color: '#fca5a5',
              padding: '1rem',
              borderRadius: '12px',
              fontSize: '0.8rem',
              fontWeight: 700,
              marginTop: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <AlertTriangle aria-hidden="true" /> {uploadError}
          </output>
        )}
      </div>
    </div>
  );
}
