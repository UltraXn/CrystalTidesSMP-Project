import { Plus, Edit2, X, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Rule } from '../../../hooks/useAdminData';
import { useAdminDialog } from '../useAdminDialog';
import { RuleGeneralFields } from './RuleGeneralFields';
import { RuleContentFields } from './RuleContentFields';

const JUSTIFY_SPACE_BETWEEN = 'space-between';

interface RuleFormModalProps {
  editingRule: Rule | null;
  formData: Partial<Rule>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<Rule>>>;
  saving: boolean;
  translatingField: string | null;
  onCancel: () => void;
  onSave: () => void;
  onTranslate: (
    text: string,
    toLang: 'es' | 'en',
    field: 'title' | 'content' | 'title_en' | 'content_en',
  ) => void;
}

export function RuleFormModal({
  editingRule,
  formData,
  setFormData,
  saving,
  translatingField,
  onCancel,
  onSave,
  onTranslate,
}: Readonly<RuleFormModalProps>) {
  const { t } = useTranslation();
  const { dialogRef } = useAdminDialog({ isOpen: true, onClose: onCancel });

  return (
    <dialog
      ref={dialogRef}
      open
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="rules-editor-dialog-title"
      className="z-1000 fixed inset-0 flex size-full items-center justify-center border-none bg-transparent p-4"
      style={{ overscrollBehavior: 'contain' }}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClose={onCancel}
    >
      <button
        type="button"
        aria-label={t('common.close', 'Cerrar modal')}
        onClick={onCancel}
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          backdropFilter: 'blur(5px)',
          border: 'none',
          width: '100%',
          height: '100%',
          cursor: 'default',
        }}
      />
      <div
        className="admin-card"
        style={{
          position: 'relative',
          zIndex: 1,
          background: 'rgba(20, 20, 25, 0.96)',
          backdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          borderRadius: '24px',
          padding: '2rem',
          width: '100%',
          maxWidth: '800px',
          maxHeight: '90dvh',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
        }}
      >
        <div
          style={{
            marginBottom: '1.5rem',
            display: 'flex',
            justifyContent: JUSTIFY_SPACE_BETWEEN,
            alignItems: 'center',
          }}
        >
          <h4
            id="rules-editor-dialog-title"
            style={{
              margin: 0,
              fontSize: '1.2rem',
              fontWeight: 800,
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            {editingRule ? (
              <>
                <Edit2 size={18} aria-hidden="true" /> {t('admin.settings.rules.edit_title')}
              </>
            ) : (
              <>
                <Plus size={18} aria-hidden="true" /> {t('admin.settings.rules.new_title')}
              </>
            )}
          </h4>
          <button
            aria-label={t('common.close', 'Cerrar ventana')}
            type="button"
            onClick={onCancel}
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '10px',
              minWidth: '40px',
              minHeight: '40px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'rgba(255,255,255,0.78)',
              cursor: 'pointer',
            }}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <RuleGeneralFields formData={formData} setFormData={setFormData} />

        <RuleContentFields
          formData={formData}
          setFormData={setFormData}
          translatingField={translatingField}
          onTranslate={onTranslate}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onCancel}
            className="modal-btn-secondary"
            style={{ minHeight: '48px', padding: '0 1.5rem' }}
          >
            {t('admin.settings.rules.cancel_btn', 'Cancelar')}
          </button>
          <button
            type="button"
            onClick={onSave}
            className="modal-btn-primary"
            style={{
              minHeight: '48px',
              padding: '0 1.5rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
            disabled={saving}
          >
            <Save size={18} aria-hidden="true" />{' '}
            {saving
              ? t('admin.settings.saving', 'Guardando...')
              : t('admin.settings.rules.save_btn', 'Guardar Regla')}
          </button>
        </div>
      </div>
    </dialog>
  );
}
