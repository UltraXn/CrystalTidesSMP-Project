import { X, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LocationAuthor } from '../../../services/locationService';

const AUTHOR_ROLES = ['architect', 'co_founder', 'staff', 'team', 'builder', 'developer'];

interface LocationAuthorsSectionProps {
  authors?: LocationAuthor[];
  newAuthor: LocationAuthor;
  setNewAuthor: React.Dispatch<React.SetStateAction<LocationAuthor>>;
  onAddAuthor: () => void;
  onRemoveAuthor: (idx: number) => void;
}

export function LocationAuthorsSection({
  authors,
  newAuthor,
  setNewAuthor,
  onAddAuthor,
  onRemoveAuthor,
}: Readonly<LocationAuthorsSectionProps>) {
  const { t } = useTranslation();

  return (
    <div>
      <div className="admin-label-premium">
        {t('locations_manager.form.authors', 'Arquitectos / Autores')}
      </div>

      <div className="location-authors">
        {authors?.map((auth, idx) => (
          <div
            key={auth.name}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: 'rgba(255, 255, 255, 0.06)',
              padding: '0.4rem 0.5rem 0.4rem 0.8rem',
              borderRadius: '50px',
              border: '1px solid rgba(255, 255, 255, 0.12)',
            }}
          >
            <img
              src={`https://minotar.net/helm/${auth.name}/24.png`}
              alt=""
              style={{ width: '20px', height: '20px', borderRadius: '4px' }}
            />
            <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#fff' }}>
              {auth.name}
            </span>
            <span
              style={{
                fontSize: '0.75rem',
                color: 'rgba(255,255,255,0.74)',
              }}
            >
              {AUTHOR_ROLES.includes(auth.role)
                ? t(`locations_manager.form.roles.${auth.role}`)
                : auth.role}
            </span>
            <button
              aria-label={t(
                'locations_manager.form.remove_author',
                `Eliminar autor: ${auth.name}`,
                { name: auth.name },
              )}
              type="button"
              onClick={() => onRemoveAuthor(idx)}
              style={{
                background: 'none',
                border: 'none',
                color: 'rgba(255,255,255,0.78)',
                cursor: 'pointer',
                minWidth: '40px',
                minHeight: '40px',
                margin: '-8px -4px -8px 0',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <div className="author-controls">
        <input
          aria-label={t('locations_manager.form.author_nick', 'Nick del Autor')}
          className="admin-input-premium"
          placeholder={t('locations_manager.form.author_nick', 'Nick del Autor')}
          value={newAuthor.name}
          onChange={(e) => setNewAuthor({ ...newAuthor, name: e.target.value })}
          style={{ flex: 1, minWidth: 0 }}
        />
        <select
          aria-label={t('locations_manager.form.author_role', 'Rol del autor')}
          className="admin-select-premium"
          value={newAuthor.role}
          onChange={(e) =>
            setNewAuthor({
              ...newAuthor,
              role: e.target.value,
            })
          }
          style={{ width: '180px' }}
        >
          {AUTHOR_ROLES.map((r) => (
            <option key={r} value={r} style={{ background: '#0b0b10' }}>
              {t(`locations_manager.form.roles.${r}`)}
            </option>
          ))}
        </select>
        <button
          aria-label={t('locations_manager.form.add_author', 'Añadir autor')}
          type="button"
          onClick={onAddAuthor}
          className="modal-btn-secondary"
        >
          <Plus size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
