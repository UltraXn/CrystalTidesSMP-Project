import { useState } from 'react';
import { m as motion, AnimatePresence } from 'framer-motion';
import { Save, X, Loader2, Eye, Edit3, Plus } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import WikiBoss3DCard from '../../Wiki/WikiBoss3DCard';

import { useTranslation } from 'react-i18next';
import { TFunction } from 'i18next';
import { WikiArticle } from '../../../services/wikiService';
import { useAdminDialog } from '../useAdminDialog';
import { BossMetadataFields } from './BossForm/BossMetadataFields';

const INPUT_BORDER = '1px solid rgba(255, 255, 255, 0.1)';

const WIKI_CATEGORIES = [
  'mobs_hostiles',
  'mobs_pacificos',
  'bosses',
  'mercaderes',
  'guias_generales',
  'guias_items',
  'comandos',
];

interface WikiArticleFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (article: Partial<WikiArticle>) => Promise<void>;
  initialData: Partial<WikiArticle> | null;
  isEditing: boolean;
  saving: boolean;
}

interface WikiArticlePreviewProps {
  formData: Partial<WikiArticle>;
}

const DEFAULT_BOSS_PREVIEW = {
  modelPath: '/models/toro_wither.gltf',
  modelPathPhase2: '/models/toro_wither_terror.gltf',
  bossName: 'Nombre del Jefe',
  subtitle: 'Jefe de Mazmorra In-Game',
  hp: '600 HP',
  hpPhase2: '800 HP (DarkenSky Activo)',
  damage: '35 Daño',
  damagePhase2: '50 Daño Crítico (NoDamageTicks: 1)',
  armor: '1.0 Resistencia al Empuje',
  speed: 'MovementSpeed 0.2 Velocidad de Vuelo (Rango 64)',
  location: 'Nether / Mazmorra Olvidada',
  spawnMethod: 'Invocado con el Cráneo de Tormenta Olvidada en el Altar Ancestral',
  drops: ['Recompensa Mítica'] as string[],
  kcReward: 4500,
};

function resolveBossDrops(drops?: string[]): string[] {
  if (drops && drops.length > 0) {
    return drops;
  }
  return DEFAULT_BOSS_PREVIEW.drops;
}

function getBossPreviewProps(formData: Partial<WikiArticle>) {
  return {
    modelPath: formData.model_3d_url ?? DEFAULT_BOSS_PREVIEW.modelPath,
    modelPathPhase2: formData.model_3d_url_phase_2 ?? DEFAULT_BOSS_PREVIEW.modelPathPhase2,
    bossName: formData.title ?? DEFAULT_BOSS_PREVIEW.bossName,
    subtitle: formData.boss_subtitle ?? formData.description ?? DEFAULT_BOSS_PREVIEW.subtitle,
    hp: formData.boss_hp ?? DEFAULT_BOSS_PREVIEW.hp,
    hpPhase2: formData.boss_hp_phase_2 ?? DEFAULT_BOSS_PREVIEW.hpPhase2,
    damage: formData.boss_damage ?? DEFAULT_BOSS_PREVIEW.damage,
    damagePhase2: formData.boss_damage_phase_2 ?? DEFAULT_BOSS_PREVIEW.damagePhase2,
    armor: formData.boss_armor ?? DEFAULT_BOSS_PREVIEW.armor,
    speed: formData.boss_speed ?? DEFAULT_BOSS_PREVIEW.speed,
    location: formData.boss_location ?? DEFAULT_BOSS_PREVIEW.location,
    spawnMethod: formData.boss_spawn_method ?? DEFAULT_BOSS_PREVIEW.spawnMethod,
    description: formData.content ?? formData.description,
    drops: resolveBossDrops(formData.boss_drops),
    kcReward: formData.boss_kc_reward ?? DEFAULT_BOSS_PREVIEW.kcReward,
    phases: formData.boss_phases,
    phase1Attacks: formData.boss_phase_1_attacks,
    phase2Attacks: formData.boss_phase_2_attacks,
  };
}

function WikiArticlePreview({ formData }: Readonly<WikiArticlePreviewProps>) {
  const { t } = useTranslation();
  const show3D = Boolean(formData.model_3d_url ?? formData.category === 'Bestiario / Jefes 3D');
  const previewProps = getBossPreviewProps(formData);

  return (
    <div
      style={{
        background: 'rgba(0,0,0,0.4)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: '16px',
        padding: '2rem',
        marginBottom: '1.5rem',
      }}
    >
      <div
        style={{
          fontSize: '0.75rem',
          color: 'rgba(255,255,255,0.74)',
          marginBottom: '0.5rem',
        }}
      >
        {t('admin.wiki.category_label')}: <span style={{ color: '#fff' }}>{formData.category}</span>
      </div>
      <h2 style={{ fontSize: '2rem', fontWeight: '700', color: '#fff', marginBottom: '1.5rem' }}>
        {formData.title ?? t('admin.wiki.preview_title')}
      </h2>

      <div style={{ color: '#ddd', fontSize: '0.95rem', lineHeight: '1.7', marginBottom: '2rem' }}>
        <ReactMarkdown>
          {formData.content ?? t('admin.wiki.preview_empty')}
        </ReactMarkdown>
      </div>

      {/* 3D Boss Card Preview */}
      {show3D && (
        <div>
          <div
            style={{
              fontSize: '0.75rem',
              fontWeight: 'bold',
              color: 'rgba(255,255,255,0.78)',
              marginBottom: '0.5rem',
            }}
          >
            {t('admin.wiki.preview_3d')}
          </div>
          <WikiBoss3DCard {...previewProps} />
        </div>
      )}
    </div>
  );
}

interface WikiArticleEditorFieldsProps {
  formData: Partial<WikiArticle>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<WikiArticle>>>;
  t: TFunction;
}

function WikiArticleEditorFields({
  formData,
  setFormData,
  t,
}: Readonly<WikiArticleEditorFieldsProps>) {
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem' }}>
        <div style={{ marginBottom: '1.5rem' }}>
          <label htmlFor="wiki-article-title" className="admin-label-premium">
            {t('admin.wiki.title_label')}
          </label>
          <input
            id="wiki-article-title"
          className="admin-input-premium"
            type="text"
            required
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder={t('admin.wiki.title_placeholder')}
          />
        </div>
        <div style={{ marginBottom: '1.5rem' }}>
          <label htmlFor="wiki-article-slug" className="admin-label-premium">
            {t('admin.wiki.slug_label')}
          </label>
          <input
            id="wiki-article-slug"
          className="admin-input-premium"
            type="text"
            required
            value={formData.slug}
            onChange={(e) =>
              setFormData({ ...formData, slug: e.target.value.toLowerCase().replaceAll(' ', '-') })
            }
            placeholder={t('admin.wiki.slug_placeholder')}
          />
        </div>
      </div>

      <div style={{ marginBottom: '1.5rem' }}>
        <div className="admin-label-row">
          <label htmlFor="wiki-article-category" className="admin-label-premium">
            {t('admin.wiki.category_label')}
          </label>
          <button
            type="button"
            onClick={() => {
              const newCategory = prompt(t('admin.wiki.new_category_prompt'));
              if (newCategory?.trim()) {
                setFormData({
                  ...formData,
                  category: newCategory.trim().toLowerCase().replaceAll(' ', '_'),
                });
              }
            }}
            className="admin-translate-btn"
          >
            <Plus size={16} aria-hidden="true" /> {t('admin.wiki.new_category')}
          </button>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <select
            id="wiki-article-category"
          className="admin-select-premium"
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
          >
            {WIKI_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {t(`admin.wiki.category_names.${category}`)}
              </option>
            ))}
            {!WIKI_CATEGORIES.includes(formData.category ?? '') && (
              <option value={formData.category}>
                {t('admin.wiki.custom_category', { name: formData.category })}
              </option>
            )}
          </select>
          <input
            id="wiki-article-category-slug"
          className="admin-input-premium"
            type="text"
            value={formData.category ?? ''}
            onChange={(e) =>
              setFormData({
                ...formData,
                category: e.target.value.toLowerCase().replaceAll(' ', '_'),
              })
            }
            placeholder={t('admin.wiki.category_slug')}
            aria-label={t('admin.wiki.category_slug')}
            style={{ flex: '0 1 200px' }}
          />
        </div>
      </div>

      {/* 3D Boss & Creature Metadata Fields */}
      {(formData.category === 'Bestiario / Jefes 3D' || formData.model_3d_url) && (
        <BossMetadataFields formData={formData} setFormData={setFormData} />
      )}

      <div style={{ marginBottom: '1.5rem' }}>
        <label htmlFor="wiki-article-content" className="admin-label-premium">
          {t('admin.wiki.content_label')}
        </label>
        <textarea
          id="wiki-article-content"
          className="admin-textarea-premium"
          required
          rows={12}
          value={formData.content}
          onChange={(e) => setFormData({ ...formData, content: e.target.value })}
          placeholder={t('admin.wiki.content_placeholder')}
        />
      </div>
    </>
  );
}

// Internal component to handle form state and logic
function WikiArticleForm({
  initialData,
  onSave,
  onClose,
  isEditing,
  saving,
  t,
}: Readonly<{
  initialData: Partial<WikiArticle> | null;
  onSave: (article: Partial<WikiArticle>) => Promise<void>;
  onClose: () => void;
  isEditing: boolean;
  saving: boolean;
  t: TFunction;
}>) {
  const [viewMode, setViewMode] = useState<'editor' | 'preview'>('editor');
  const [formData, setFormData] = useState<Partial<WikiArticle>>(
    initialData || {
      title: '',
      slug: '',
      content: '',
      category: 'General',
    },
  );

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    await onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit}>
      {/* Mode Switcher Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '0.5rem',
          flexWrap: 'wrap',
          marginBottom: '1.5rem',
          borderBottom: INPUT_BORDER,
          paddingBottom: '0.8rem',
        }}
      >
        <button
          type="button"
          aria-pressed={viewMode === 'editor'}
          onClick={() => setViewMode('editor')}
          className="admin-chip"
        >
          <Edit3 size={15} aria-hidden="true" /> {t('admin.wiki.tab_editor', 'Editor')}
        </button>
        <button
          type="button"
          aria-pressed={viewMode === 'preview'}
          onClick={() => setViewMode('preview')}
          className="admin-chip"
        >
          <Eye size={15} aria-hidden="true" /> {t('admin.wiki.tab_preview', 'Vista Previa en Vivo')}
        </button>
      </div>

      {viewMode === 'preview' ? (
        <WikiArticlePreview formData={formData} />
      ) : (
        <WikiArticleEditorFields formData={formData} setFormData={setFormData} t={t} />
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '1rem', marginTop: '2rem' }}>
        <button
          type="button"
          onClick={onClose}
          className="modal-btn-secondary"
        >
          {t('admin.wiki.cancel')}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="modal-btn-primary"
        >
          {saving ? (
            <Loader2 className="animate-spin" size={20} aria-hidden="true" />
          ) : (
            <>
              {isEditing ? (
                <>
                  <Save size={18} aria-hidden="true" /> {t('admin.wiki.update_btn')}
                </>
              ) : (
                <>
                  <Save size={18} aria-hidden="true" /> {t('admin.wiki.publish_btn')}
                </>
              )}
            </>
          )}
        </button>
      </div>
    </form>
  );
}

export default function WikiArticleFormModal({
  isOpen,
  onClose,
  onSave,
  initialData,
  isEditing,
  saving,
}: Readonly<WikiArticleFormModalProps>) {
  const { t } = useTranslation();
  const { dialogRef } = useAdminDialog({ isOpen, onClose });

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.8)',
            backdropFilter: 'blur(5px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            overscrollBehavior: 'contain',
          }}
        >
          <motion.dialog
            ref={dialogRef}
            open
            aria-modal="true"
            tabIndex={-1}
            onCancel={(e) => {
              e.preventDefault();
              onClose();
            }}
            aria-labelledby="wiki-article-modal-title"
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            style={{
              position: 'relative',
              margin: 0,
              color: 'inherit',
              background: '#101215',
              border: INPUT_BORDER,
              borderRadius: '22px',
              width: '100%',
              maxWidth: '1000px',
              maxHeight: '90dvh',
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              padding: 'clamp(1.25rem, 3vw, 2rem)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
                marginBottom: '2rem',
              }}
            >
              <h2 id="wiki-article-modal-title" style={{ color: '#fff', margin: 0 }}>
                {isEditing ? t('admin.wiki.edit_title') : t('admin.wiki.new_title')}
              </h2>
              <button
                aria-label={t('common.close', 'Cerrar ventana')}
                type="button"
                onClick={onClose}
                className="btn-close-mini"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            {/* 
                            Key forces a fresh instance when opening/switching articles (create vs edit). 
                            This ensures state is initialized from initialData prop without needing useEffect sync.
                        */}
            <WikiArticleForm
              key={initialData ? `edit-${initialData.slug}` : 'create-new'}
              initialData={initialData}
              onSave={onSave}
              onClose={onClose}
              isEditing={isEditing}
              saving={saving}
              t={t}
            />
          </motion.dialog>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
