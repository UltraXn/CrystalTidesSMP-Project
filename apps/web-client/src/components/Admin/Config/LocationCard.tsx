import { Edit2, Trash2, Ghost, ImageOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WorldLocation } from '../../../services/locationService';

interface LocationCardProps {
  location: WorldLocation;
  onEdit: (loc: WorldLocation) => void;
  onDelete: (id: number) => void;
}

export function LocationCard({ location, onEdit, onDelete }: Readonly<LocationCardProps>) {
  const { t } = useTranslation();

  return (
    <div
      style={{
        overflow: 'hidden',
        background: '#111316',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '18px',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ height: '180px', position: 'relative', overflow: 'hidden' }}>
        {location.is_coming_soon || !location.image_url ? (
          <div
            style={{
              height: '100%',
              background: 'rgba(0,0,0,0.4)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'rgba(255,255,255,0.72)',
            }}
          >
            {location.is_coming_soon ? (
              <Ghost size={40} aria-hidden="true" />
            ) : (
              <ImageOff size={32} aria-hidden="true" />
            )}
            <span
              style={{
                fontSize: '0.8125rem',
                fontWeight: 600,
                marginTop: '10px',
              }}
            >
              {location.is_coming_soon
                ? t('admin.locations.protocol_mystery', 'Protocol Mystery')
                : t('admin.locations.no_image', 'Sin imagen')}
            </span>
          </div>
        ) : (
          <img
            src={location.image_url}
            alt={location.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.88 }}
          />
        )}
        <div
          style={{ position: 'absolute', top: '12px', right: '12px', display: 'flex', gap: '8px' }}
        >
          <button
            aria-label={t(
              'locations_manager.edit_location',
              `Editar localización: ${location.title}`,
              { title: location.title },
            )}
            type="button"
            onClick={() => onEdit(location)}
            className="admin-icon-btn on-media"
          >
            <Edit2 size={16} aria-hidden="true" />
          </button>
          <button
            aria-label={t(
              'locations_manager.delete_location',
              `Eliminar localización: ${location.title}`,
              { title: location.title },
            )}
            type="button"
            onClick={() => onDelete(location.id)}
            className="admin-icon-btn on-media delete"
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
        <div
          className="tabular-nums"
          style={{
            position: 'absolute',
            bottom: '15px',
            left: '15px',
            background: 'rgba(0,0,0,0.72)',
            padding: '4px 10px',
            borderRadius: '8px',
            fontSize: '0.75rem',
            fontWeight: 600,
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.16)',
          }}
        >
          {location.coords}
        </div>
      </div>
      <div style={{ padding: '1.25rem', flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <h5 style={{ margin: '0 0 10px 0', fontSize: '1.1rem', fontWeight: '700', color: '#fff' }}>
          {location.title}
        </h5>
        <p
          style={{
            margin: 0,
            fontSize: '0.85rem',
            color: 'rgba(255,255,255,0.74)',
            lineHeight: '1.5',
            textWrap: 'pretty',
          }}
        >
          {location.description}
        </p>

        <div
          style={{
            marginTop: 'auto',
            paddingTop: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ display: 'flex', marginLeft: '5px' }}>
              {location.authors?.slice(0, 3).map((auth) => (
                <img
                  key={auth.name}
                  src={`https://minotar.net/helm/${auth.name}/24.png`}
                  style={{
                    width: '24px',
                    height: '24px',
                    flexShrink: 0,
                    objectFit: 'cover',
                    borderRadius: '6px',
                    border: '2px solid #0a0a0f',
                    marginLeft: '-8px',
                  }}
                  title={auth.name}
                  alt=""
                />
              ))}
            </div>
            <span
              className="tabular-nums"
              style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.72)', fontWeight: 500 }}
            >
              #{location.sort_order}
            </span>
          </div>
          <span
            style={{
              fontSize: '0.75rem',
              color: 'rgba(255,255,255,0.68)',
              fontWeight: 500,
            }}
          >
            {t('admin.locations.lore_entry', 'Entrada de Lore')}
          </span>
        </div>
      </div>
    </div>
  );
}
