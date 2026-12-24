import React from 'react';
import { Save, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WorldLocation, LocationAuthor } from '../../../services/locationService';
import { LocationAuthorsSection } from './LocationAuthorsSection';

interface LocationEditorFormProps {
  editingId: number | null;
  formData: Partial<WorldLocation>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<WorldLocation>>>;
  newAuthor: LocationAuthor;
  setNewAuthor: React.Dispatch<React.SetStateAction<LocationAuthor>>;
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
  onAddAuthor: () => void;
  onRemoveAuthor: (idx: number) => void;
}

export function LocationEditorForm({
  editingId,
  formData,
  setFormData,
  newAuthor,
  setNewAuthor,
  saving,
  onSave,
  onCancel,
  onAddAuthor,
  onRemoveAuthor,
}: Readonly<LocationEditorFormProps>) {
  const { t } = useTranslation();

  return (
    <div className="admin-card editor-card">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
        }}
      >
        <h4
          style={{
            margin: 0,
            fontSize: '1.2rem',
            fontWeight: '700',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          {editingId ? (
            <>
              {t('locations_manager.edit_title', 'Editar Registro')}
            </>
          ) : (
            <>
              {t('locations_manager.create_title', 'Nuevo Registro')}
            </>
          )}
        </h4>
        <button
          aria-label={t('common.close', 'Cerrar formulario de localización')}
          type="button"
          onClick={onCancel}
          className="btn-close-mini"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <div className="form-grid">
        <div className="input-row">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div>
              <label htmlFor="location-title" className="admin-label-premium">
                {t('locations_manager.form.title', 'Título de la Localización')}
              </label>
              <input
                id="location-title"
                className="admin-input-premium"
                value={formData.title ?? ''}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder={t('locations_manager.form.title_ph', 'Ej: Gran Biblioteca de Cristal')}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label htmlFor="location-coords" className="admin-label-premium">
                {t('locations_manager.form.coords', 'Coordenadas')}
              </label>
              <input
                id="location-coords"
                className="admin-input-premium"
                value={formData.coords ?? ''}
                onChange={(e) => setFormData({ ...formData, coords: e.target.value })}
                placeholder={t('locations_manager.form.coords_ph', '0, 64, 0')}
                style={{ width: '100%', fontFamily: 'monospace' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div>
              <label htmlFor="location-image" className="admin-label-premium">
                {t('locations_manager.form.image', 'URL de la Imagen')}
              </label>
              <input
                id="location-image"
                className="admin-input-premium"
                value={formData.image_url ?? ''}
                onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                placeholder="https://..."
                style={{ width: '100%' }}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label htmlFor="location-sort-order" className="admin-label-premium">
                  {t('locations_manager.form.order', 'Orden')}
                </label>
                <input
                  id="location-sort-order"
                  type="number"
                  className="admin-input-premium"
                  value={formData.sort_order ?? 0}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      sort_order: Number.parseInt(e.target.value, 10) || 0,
                    })
                  }
                  style={{ width: '100%' }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: formData.is_coming_soon
                      ? 'rgba(255,255,255,0.06)'
                      : 'rgba(255,255,255,0.03)',
                    gap: '0.5rem',
                    padding: '0 0.75rem',
                    borderRadius: '14px',
                    border: formData.is_coming_soon
                      ? '1px solid rgba(255,255,255,0.18)'
                      : '1px solid rgba(255,255,255,0.12)',
                    width: '100%',
                    height: '46px',
                  }}
                >
                    <span
                      style={{
                        fontSize: '0.8rem',
                        fontWeight: '700',
                        color: 'rgba(255,255,255,0.86)',
                      }}
                    >
                      {t('locations_manager.secret', 'Secret?')}
                    </span>
                    <label
                      className="switch"
                      htmlFor="location-secret-toggle"

                    >
                      <input
                        id="location-secret-toggle"
                        type="checkbox"
                        checked={formData.is_coming_soon ?? false}
                        aria-label={t('locations_manager.secret', 'Secret?')}
                        onChange={(e) =>
                          setFormData({ ...formData, is_coming_soon: e.target.checked })
                        }
                      />
                      <span className="slider round"></span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="location-description" className="admin-label-premium">
              {t('locations_manager.form.desc', 'Descripción Corta (Resumen)')}
            </label>
            <input
              id="location-description"
              className="admin-input-premium"
              value={formData.description ?? ''}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <label htmlFor="location-lore" className="admin-label-premium">
              {t('locations_manager.form.lore', 'Historia / Lore Detallado')}
            </label>
            <textarea
              id="location-lore"
              className="admin-textarea-premium"
              rows={5}
              value={formData.long_description ?? ''}
              onChange={(e) => setFormData({ ...formData, long_description: e.target.value })}
              style={{ width: '100%' }}
            />
          </div>

          {/* Authors Section */}
          <LocationAuthorsSection
            authors={formData.authors}
            newAuthor={newAuthor}
            setNewAuthor={setNewAuthor}
            onAddAuthor={onAddAuthor}
            onRemoveAuthor={onRemoveAuthor}
          />
        </div>

        <div className="form-actions">
          <button
            type="button"
            onClick={onCancel}
            className="modal-btn-secondary"
          >
            {t('admin.locations.form.cancel', 'Cancelar')}
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="modal-btn-primary"
          >
            {saving ? (
              t('admin.locations.form.saving', 'Guardando...')
            ) : (
              <>
                <Save size={18} aria-hidden="true" /> {t('admin.locations.form.save', 'Guardar Registro')}
              </>
            )}
          </button>
        </div>
    </div>
  );
}
