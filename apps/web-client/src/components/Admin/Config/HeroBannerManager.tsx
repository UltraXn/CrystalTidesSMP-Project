import { useState, useRef } from 'react';
import { Image, Plus, Trash2, Edit2, Check, Link, Loader2, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TFunction } from 'i18next';
import { uploadImage as uploadImageSecure } from '../../../services/uploadService';

export interface HeroSlide {
  id?: number;
  image: string;
  title: string;
  text: string;
  buttonText: string;
  link: string;
}

interface HeroBannerManagerProps {
  settings: {
    hero_slides?: string | HeroSlide[];
  };
  onUpdate: (key: string, value: string) => void;
  saving: string | null;
}

const DEFAULT_SLIDES: HeroSlide[] = [
  {
    id: 1,
    image: 'https://images.unsplash.com/photo-1599939571322-792a326991f2?q=80&w=2574',
    title: '¡Bienvenido a CrystalTides SMP!',
    text: 'La experiencia survival definitiva en la versión 1.21.1',
    buttonText: 'Jugar Ahora',
    link: '/play',
  },
  {
    id: 2,
    image: 'https://images.unsplash.com/photo-1627850604058-52e40de1b847?q=80&w=2673',
    title: 'Nueva Temporada: Frostbite',
    text: 'Explora las tierras heladas y derrota al Rey Lich.',
    buttonText: 'Ver Detalles',
    link: '/news/frostbite',
  },
];

const generateId = () => Date.now();

const getHeroSlidesString = (hero_slides?: string | HeroSlide[]): string | null => {
  if (!hero_slides) return null;
  return typeof hero_slides === 'string' ? hero_slides : JSON.stringify(hero_slides);
};

const parseSlides = (slidesStr: string | null): HeroSlide[] => {
  if (!slidesStr) return DEFAULT_SLIDES;
  try {
    const parsed = JSON.parse(slidesStr);
    return Array.isArray(parsed) ? (parsed as HeroSlide[]) : DEFAULT_SLIDES;
  } catch {
    return DEFAULT_SLIDES;
  }
};

function HeroSlideEditor({
  formData,
  setFormData,
  activeEditIndex,
  uploading,
  fileInputRef,
  handleFileChange,
  handleFormSave,
  onCancel,
  saving,
  t,
}: Readonly<{
  formData: HeroSlide;
  setFormData: React.Dispatch<React.SetStateAction<HeroSlide>>;
  activeEditIndex: number | null;
  uploading: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  handleFormSave: () => void;
  onCancel: () => void;
  saving: string | null;
  t: TFunction;
}>) {
  return (
    <div style={{ animation: 'fadeIn 0.3s' }}>
      <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        {activeEditIndex !== null
          ? t('admin.settings.hero.edit_slide')
          : t('admin.settings.hero.new_slide')}
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div>
          <label htmlFor="hero-slide-image" className="admin-label">
            {t('admin.settings.hero.image_url')}
          </label>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              id="hero-slide-image"
              className="admin-input"
              value={formData.image}
              onChange={(e) => setFormData({ ...formData, image: e.target.value })}
              placeholder="https://..."
              style={{ flex: 1 }}
            />
            <input
              aria-label={t('admin.settings.hero.upload_image', 'Subir imagen de banner')}
              type="file"
              ref={fileInputRef}
              style={{ display: 'none' }}
              onChange={handleFileChange}
              accept="image/*"
            />
            <button
              aria-label={t(
                'admin.settings.hero.upload_image_btn',
                'Subir imagen de banner desde archivo',
              )}
              aria-busy={uploading}
              type="button"
              className="btn-secondary"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', whiteSpace: 'nowrap' }}
            >
              {uploading ? (
                <Loader2 className="spin" aria-hidden="true" />
              ) : (
                <Upload aria-hidden="true" />
              )}{' '}
              Subir
            </button>
          </div>
          {formData.image && (
            <img
              src={formData.image}
              alt="Preview"
              style={{
                width: '100%',
                height: '150px',
                objectFit: 'cover',
                marginTop: '0.5rem',
                borderRadius: '4px',
                opacity: 0.7,
              }}
            />
          )}
        </div>
        <div>
          <label htmlFor="hero-slide-title" className="admin-label">
            {t('admin.settings.hero.title_label')}
          </label>
          <input
            id="hero-slide-title"
            className="admin-input"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="Ej: Nueva Temporada"
          />
        </div>
        <div>
          <label htmlFor="hero-slide-subtitle" className="admin-label">
            {t('admin.settings.hero.subtitle_label')}
          </label>
          <input
            id="hero-slide-subtitle"
            className="admin-input"
            value={formData.text}
            onChange={(e) => setFormData({ ...formData, text: e.target.value })}
            placeholder="Descripción corta..."
          />
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: '1rem',
          }}
        >
          <div>
            <label htmlFor="hero-slide-btn-text" className="admin-label">
              {t('admin.settings.hero.btn_text')}
            </label>
            <input
              id="hero-slide-btn-text"
              className="admin-input"
              value={formData.buttonText}
              onChange={(e) => setFormData({ ...formData, buttonText: e.target.value })}
              placeholder="Ej: Jugar Ahora"
            />
          </div>
          <div>
            <label htmlFor="hero-slide-btn-link" className="admin-label">
              {t('admin.settings.hero.btn_link')}
            </label>
            <input
              id="hero-slide-btn-link"
              className="admin-input"
              value={formData.link}
              onChange={(e) => setFormData({ ...formData, link: e.target.value })}
              placeholder="/tienda o https://..."
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-primary"
            onClick={handleFormSave}
            disabled={saving === 'hero_slides'}
          >
            <Check />{' '}
            {saving === 'hero_slides'
              ? t('admin.settings.saving')
              : t('admin.settings.hero.save_btn')}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={onCancel}
            style={{ background: 'transparent', border: '1px solid #444' }}
          >
            {t('admin.settings.hero.cancel_btn')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function HeroBannerManager({
  settings,
  onUpdate,
  saving,
}: Readonly<HeroBannerManagerProps>) {
  const { t } = useTranslation();
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [activeEditIndex, setActiveEditIndex] = useState<number | null>(null);
  const [prevSlidesStr, setPrevSlidesStr] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [formData, setFormData] = useState<HeroSlide>({
    id: 0,
    image: '',
    title: '',
    text: '',
    buttonText: '',
    link: '',
  });

  const slidesStr = getHeroSlidesString(settings?.hero_slides);

  if (slidesStr !== prevSlidesStr) {
    setPrevSlidesStr(slidesStr);
    setSlides(parseSlides(slidesStr));
  }

  const uploadImage = async (file: File): Promise<string | null> => {
    try {
      setUploading(true);
      return await uploadImageSecure(file, 'forum-uploads', 'hero-banners');
    } catch (error) {
      console.error('Error uploading image:', error);
      alert('Error al subir imagen');
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const url = await uploadImage(file);
    if (url) {
      setFormData((prev) => ({ ...prev, image: url }));
    }
  };

  const handleEdit = (index: number) => {
    setActiveEditIndex(index);
    setFormData(slides[index]);
    setIsEditing(true);
  };

  const handleCreate = () => {
    setActiveEditIndex(null);
    setFormData({ id: 0, image: '', title: '', text: '', buttonText: '', link: '' });
    setIsEditing(true);
  };

  const saveSlides = (newSlides: HeroSlide[]) => {
    setSlides(newSlides);
    onUpdate('hero_slides', JSON.stringify(newSlides));
  };

  const handleDelete = (index: number) => {
    if (!window.confirm(t('admin.settings.hero.delete_confirm'))) return;
    const newSlides = slides.filter((_, i) => i !== index);
    saveSlides(newSlides);
  };

  const handleFormSave = () => {
    const newSlides = [...slides];
    if (activeEditIndex !== null) {
      newSlides[activeEditIndex] = { ...formData };
    } else {
      newSlides.push({ ...formData, id: generateId() });
    }
    saveSlides(newSlides);
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <HeroSlideEditor
        formData={formData}
        setFormData={setFormData}
        activeEditIndex={activeEditIndex}
        uploading={uploading}
        fileInputRef={fileInputRef}
        handleFileChange={handleFileChange}
        handleFormSave={handleFormSave}
        onCancel={() => setIsEditing(false)}
        saving={saving}
        t={t}
      />
    );
  }

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Image aria-hidden="true" /> {t('admin.settings.hero.title')}
        </h3>
        <button
          type="button"
          onClick={handleCreate}
          className="btn-primary"
          style={{
            padding: '0.5rem 1rem',
            minHeight: '42px',
            fontSize: '0.9rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <Plus aria-hidden="true" /> {t('admin.settings.hero.new_slide')}
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {slides.map((slide, i) => (
          <div
            key={slide.id ?? slide.image}
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid #333',
              borderRadius: '8px',
              overflow: 'hidden',
              position: 'relative',
              display: 'flex',
            }}
          >
            <div style={{ width: '120px', height: '100px', flexShrink: 0 }}>
              <img
                src={slide.image}
                alt={slide.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>

            <div
              style={{
                padding: '1rem',
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              }}
            >
              <h4 style={{ margin: '0 0 0.3rem', fontSize: '1rem' }}>{slide.title}</h4>
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#cbd5e1', textWrap: 'pretty' }}>
                {slide.text}
              </p>
              {slide.buttonText && (
                <span
                  style={{
                    fontSize: '0.75rem',
                    marginTop: '0.5rem',
                    color: 'var(--accent)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Link size={12} aria-hidden="true" /> {slide.buttonText} ({slide.link})
                </span>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', borderLeft: '1px solid rgba(255,255,255,0.12)' }}>
              <button
                aria-label={t('admin.settings.hero.edit_slide', `Editar slide: ${slide.title}`)}
                type="button"
                onClick={() => handleEdit(i)}
                style={{
                  flex: 1,
                  minWidth: '44px',
                  minHeight: '44px',
                  padding: '0 0.9rem',
                  background: 'transparent',
                  border: 'none',
                  color: '#fff',
                  cursor: 'pointer',
                  borderBottom: '1px solid rgba(255,255,255,0.12)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Edit2 aria-hidden="true" />
              </button>
              <button
                aria-label={t(
                  'admin.settings.hero.delete_slide',
                  `Eliminar slide: ${slide.title}`,
                  { title: slide.title },
                )}
                type="button"
                onClick={() => handleDelete(i)}
                style={{
                  flex: 1,
                  minWidth: '44px',
                  minHeight: '44px',
                  padding: '0 0.9rem',
                  background: 'transparent',
                  border: 'none',
                  color: '#f87171',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Trash2 aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}

        {slides.length === 0 && (
          <div
            style={{
              textAlign: 'center',
              padding: '2rem',
              color: '#cbd5e1',
              border: '1px dashed rgba(255,255,255,0.22)',
              borderRadius: '8px',
            }}
          >
            {t('admin.settings.hero.no_slides')}
          </div>
        )}
      </div>
    </div>
  );
}
