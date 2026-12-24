import { useState, useEffect, useRef, useMemo, useReducer, useCallback } from 'react';
import { Save, AlertTriangle, Shield, FileText, RefreshCw, Check, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '../../../styles/admin/policies_manager.css';
import { FormBones, LoadingRegion, RowBones } from '../../Skeletons/SkeletonBlocks';
import {
  usePolicies,
  useUpdatePolicy,
  useTranslateText,
  Policy,
} from '../../../hooks/useAdminData';

interface FormState {
  title: string;
  content: string;
  titleEn: string;
  contentEn: string;
}

type FormAction =
  | { type: 'SET_FORM'; payload: FormState }
  | { type: 'UPDATE_FIELD'; field: keyof FormState; value: string }
  | { type: 'SET_TRANSLATIONS'; titleEn: string; contentEn: string };

const formReducer = (state: FormState, action: FormAction): FormState => {
  switch (action.type) {
    case 'SET_FORM':
      return action.payload;
    case 'UPDATE_FIELD':
      return { ...state, [action.field]: action.value };
    case 'SET_TRANSLATIONS':
      return { ...state, titleEn: action.titleEn, contentEn: action.contentEn };
    default:
      return state;
  }
};

interface PolicySidebarProps {
  policies: Policy[];
  selectedSlug: string;
  onSelectPolicy: (slug: string) => void;
}

function PolicySidebar({ policies, selectedSlug, onSelectPolicy }: Readonly<PolicySidebarProps>) {
  const { t } = useTranslation();

  return (
    <div className="policies-sidebar">
      <h4 className="admin-form-heading">
        {t('admin.settings.policies.select_title', 'Documentos legales')}
      </h4>
      {policies.map((p: Policy) => (
        <button
          type="button"
          key={p.slug}
          className="admin-chip"
          aria-pressed={selectedSlug === p.slug}
          onClick={() => onSelectPolicy(p.slug)}
        >
          {p.slug === 'privacy' ? (
            <Shield size={18} aria-hidden="true" />
          ) : (
            <FileText size={18} aria-hidden="true" />
          )}
          {t(`admin.settings.policies.names.${p.slug}`, p.title)}
        </button>
      ))}
      <p className="policies-note">
        <AlertTriangle size={18} aria-hidden="true" />
        <span>
          {t(
            'admin.settings.policies.warning',
            'Los cambios se reflejan inmediatamente en la web pública.',
          )}
        </span>
      </p>
    </div>
  );
}

interface PolicyLanguageTabsProps {
  editLang: 'es' | 'en';
  onSelectLang: (lang: 'es' | 'en') => void;
  onAutoTranslate: () => void;
  translating: boolean;
  canTranslate: boolean;
}

function PolicyLanguageTabs({
  editLang,
  onSelectLang,
  onAutoTranslate,
  translating,
  canTranslate,
}: Readonly<PolicyLanguageTabsProps>) {
  const { t } = useTranslation();

  return (
    <div className="admin-toolbar">
      <div className="admin-choice-row">
        <button
          type="button"
          className="admin-chip"
          aria-pressed={editLang === 'es'}
          onClick={() => onSelectLang('es')}
        >
          {t('admin.settings.policies.lang_es', 'Español (principal)')}
        </button>
        <button
          type="button"
          className="admin-chip"
          aria-pressed={editLang === 'en'}
          onClick={() => onSelectLang('en')}
        >
          {t('admin.settings.policies.lang_en', 'Inglés (traducción)')}
        </button>
      </div>

      {editLang === 'en' && (
        <button
          type="button"
          className="admin-translate-btn"
          onClick={onAutoTranslate}
          disabled={translating || !canTranslate}
        >
          {translating ? (
            <RefreshCw size={16} className="infinite-rotate" aria-hidden="true" />
          ) : (
            <Globe size={16} aria-hidden="true" />
          )}
          {t('admin.settings.policies.auto_translate', 'Traducir con IA')}
        </button>
      )}
    </div>
  );
}

interface PolicyEditorFormProps {
  editLang: 'es' | 'en';
  titleValue: string;
  contentValue: string;
  onTitleChange: (val: string) => void;
  onContentChange: (val: string) => void;
}

function PolicyEditorForm({
  editLang,
  titleValue,
  contentValue,
  onTitleChange,
  onContentChange,
}: Readonly<PolicyEditorFormProps>) {
  const { t } = useTranslation();
  const isEn = editLang === 'en';

  return (
    <>
      <div>
        <label htmlFor="policy-doc-title" className="admin-label-premium">
          {t('admin.settings.policies.field_title', 'Título del Documento')} (
          {editLang.toUpperCase()})
        </label>
        <input
          id="policy-doc-title"
          className="admin-input-premium"
          value={titleValue}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder={isEn ? 'Privacy Policy' : 'Política de Privacidad'}
        />
      </div>

      <div>
        <label htmlFor="policy-doc-content" className="admin-label-premium">
          {t('admin.settings.policies.field_content', 'Contenido (Markdown)')} (
          {editLang.toUpperCase()})
        </label>
        <textarea
          id="policy-doc-content"
          className="admin-textarea-premium"
          value={contentValue}
          onChange={(e) => onContentChange(e.target.value)}
          rows={20}
          placeholder={
            isEn ? 'Write the policy content in English here...' : 'Escribe el contenido aquí...'
          }
          style={{ lineHeight: 1.6 }}
        />
      </div>
    </>
  );
}

interface PolicyFooterActionsProps {
  message: { text: string; type: 'success' | 'error' } | null;
  loading: boolean;
  saving: boolean;
  canSave: boolean;
  onReset: () => void;
  onSave: () => void;
}

function PolicyFooterActions({
  message,
  loading,
  saving,
  canSave,
  onReset,
  onSave,
}: Readonly<PolicyFooterActionsProps>) {
  const { t } = useTranslation();

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1.5rem',
      }}
    >
      <div style={{ flex: '1 1 100%', order: 2, minHeight: '24px' }}>
        {message && (
          <output
            aria-live="polite"
            style={{
              color: message.type === 'success' ? '#4ade80' : '#f87171',
              fontSize: '0.9rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              fontWeight: '600',
              animation: 'fadeIn 0.3s',
            }}
          >
            {message.type === 'success' ? (
              <Check aria-hidden="true" />
            ) : (
              <AlertTriangle aria-hidden="true" />
            )}{' '}
            {message.text}
          </output>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          gap: '0.75rem',
          width: '100%',
          order: 1,
          flexWrap: 'wrap',
          justifyContent: 'flex-end',
        }}
      >
        <button
          type="button"
          onClick={onReset}
          disabled={loading || saving}
          className="modal-btn-secondary"
        >
          <RefreshCw className={loading ? 'infinite-rotate' : ''} size={18} aria-hidden="true" />{' '}
          {t('admin.common.reset', 'Restablecer')}
        </button>
        <button
          type="button"
          className="modal-btn-primary"
          onClick={onSave}
          disabled={saving || loading || !canSave}
        >
          {saving ? (
            <>
              <span
                className="spin-icon"
                aria-hidden="true"
                style={{
                  width: '14px',
                  height: '14px',
                  border: '2px solid rgba(0,0,0,0.2)',
                  borderTopColor: '#000',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                }}
              />
              <span>{t('admin.common.saving', 'Guardando...')}</span>
            </>
          ) : (
            <>
              <Save size={18} aria-hidden="true" /> {t('admin.common.save', 'Guardar Cambios')}
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export default function PoliciesManager() {
  const { t } = useTranslation();

  const { data: policiesRaw, isLoading: loading } = usePolicies();
  const updatePolicyMutation = useUpdatePolicy();
  const translateMutation = useTranslateText();

  const policies = useMemo(() => policiesRaw || [], [policiesRaw]);
  const [selectedSlug, setSelectedSlug] = useState<string>('privacy');
  const [editLang, setEditLang] = useState<'es' | 'en'>('es');
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const [formState, dispatchForm] = useReducer(formReducer, {
    title: '',
    content: '',
    titleEn: '',
    contentEn: '',
  });
  const { title, content, titleEn, contentEn } = formState;

  const setTitle = (val: string) =>
    dispatchForm({ type: 'UPDATE_FIELD', field: 'title', value: val });
  const setContent = (val: string) =>
    dispatchForm({ type: 'UPDATE_FIELD', field: 'content', value: val });
  const setTitleEn = (val: string) =>
    dispatchForm({ type: 'UPDATE_FIELD', field: 'titleEn', value: val });
  const setContentEn = (val: string) =>
    dispatchForm({ type: 'UPDATE_FIELD', field: 'contentEn', value: val });

  const currentPolicy = useMemo(
    () => policies.find((p: Policy) => p.slug === selectedSlug) || null,
    [policies, selectedSlug],
  );

  const syncFormFromPolicy = useCallback((policy: Policy | null) => {
    if (!policy) return;
    dispatchForm({
      type: 'SET_FORM',
      payload: {
        title: policy.title || '',
        content: policy.content || '',
        titleEn: policy.title_en ?? '',
        contentEn: policy.content_en ?? '',
      },
    });
  }, []);

  const hasInitialSynced = useRef(false);
  useEffect(() => {
    if (!hasInitialSynced.current && currentPolicy) {
      syncFormFromPolicy(currentPolicy);
      hasInitialSynced.current = true;
    }
  }, [currentPolicy, syncFormFromPolicy]);

  const handleSelectPolicy = (slug: string) => {
    setSelectedSlug(slug);
    const policy = policies.find((p: Policy) => p.slug === slug) || null;
    syncFormFromPolicy(policy);
  };

  const handleAutoTranslate = async () => {
    if (!title || !content) return;
    try {
      setMessage(null);
      const [tTitle, tContent] = await Promise.all([
        translateMutation.mutateAsync({ text: title, targetLang: 'en' }),
        translateMutation.mutateAsync({ text: content, targetLang: 'en' }),
      ]);
      setTitleEn(tTitle);
      setContentEn(tContent);
      setMessage({
        text: t(
          'admin.settings.policies.translate_success',
          'Traducido con éxito. Revisa el contenido.',
        ),
        type: 'success',
      });
    } catch (error) {
      console.error(error);
      setMessage({
        text: t('admin.settings.policies.translate_error', 'Error al traducir.'),
        type: 'error',
      });
    }
  };

  const handleSave = () => {
    if (!selectedSlug) return;
    setMessage(null);

    const payload = {
      title,
      content,
      title_en: titleEn,
      content_en: contentEn,
    };

    updatePolicyMutation.mutate(
      { slug: selectedSlug, payload },
      {
        onSuccess: () => {
          setMessage({
            text: t('admin.settings.policies.save_success', 'Política actualizada con éxito'),
            type: 'success',
          });
        },
        onError: () => {
          setMessage({
            text: t('admin.settings.policies.save_error', 'Error al guardar la política'),
            type: 'error',
          });
        },
      },
    );
  };

  const handleReset = () => {
    if (!currentPolicy) return;
    setTitle(currentPolicy.title || '');
    setContent(currentPolicy.content || '');
    setTitleEn(currentPolicy.title_en || '');
    setContentEn(currentPolicy.content_en || '');
    setMessage(null);
  };

  if (loading && policies.length === 0) {
    return (
      <LoadingRegion>
        <RowBones avatar={false} />
      </LoadingRegion>
    );
  }

  const saving = updatePolicyMutation.isPending;
  const translating = translateMutation.isPending;
  const isEditingEs = editLang === 'es';
  const activeTitle = isEditingEs ? title : titleEn;
  const activeContent = isEditingEs ? content : contentEn;
  const handleTitleChange = isEditingEs ? setTitle : setTitleEn;
  const handleContentChange = isEditingEs ? setContent : setContentEn;
  const canSave = Boolean(title.trim() && content.trim());

  return (
    <div className="policies-manager">
      <div className="policies-layout">
        <PolicySidebar
          policies={policies}
          selectedSlug={selectedSlug}
          onSelectPolicy={handleSelectPolicy}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {currentPolicy ? (
            <>
              <div className="admin-form-stack">
                <PolicyLanguageTabs
                  editLang={editLang}
                  onSelectLang={setEditLang}
                  onAutoTranslate={handleAutoTranslate}
                  translating={translating}
                  canTranslate={Boolean(title && content)}
                />

                <PolicyEditorForm
                  editLang={editLang}
                  titleValue={activeTitle}
                  contentValue={activeContent}
                  onTitleChange={handleTitleChange}
                  onContentChange={handleContentChange}
                />
              </div>

              <PolicyFooterActions
                message={message}
                loading={loading}
                saving={saving}
                canSave={canSave}
                onReset={handleReset}
                onSave={handleSave}
              />
            </>
          ) : (
            <LoadingRegion>
              <FormBones />
            </LoadingRegion>
          )}
        </div>
      </div>
    </div>
  );
}
