import { useState, useEffect } from 'react';
import { Save, Info, AlertTriangle, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '../../../styles/admin/broadcast_manager.css';

interface BroadcastConfig {
  message: string;
  type: 'info' | 'alert' | 'error';
  active: boolean;
}

interface BroadcastManagerProps {
  settings: {
    broadcast_config?: string | BroadcastConfig;
  };
  onUpdate: (key: string, value: string) => void;
  saving: string | null;
}

const TYPE_ICONS = { info: Info, alert: AlertTriangle, error: XCircle } as const;

const getTypeColor = (type: BroadcastConfig['type']) => {
  switch (type) {
    case 'alert':
      return '#facc15'; // Yellow
    case 'error':
      return '#f87171'; // Red
    default:
      return '#60a5fa'; // Blue
  }
};

export default function BroadcastManager({
  settings,
  onUpdate,
  saving,
}: Readonly<BroadcastManagerProps>) {
  const { t } = useTranslation();

  // Internal state for the form
  const [config, setConfig] = useState<BroadcastConfig>({
    message: '',
    type: 'info', // info, alert, error
    active: false,
  });

  const broadcastConfig = settings?.broadcast_config;

  // Load initial settings
  useEffect(() => {
    if (broadcastConfig) {
      try {
        const parsed =
          typeof broadcastConfig === 'string' ? JSON.parse(broadcastConfig) : broadcastConfig;

        // Sync state with props asynchronously to avoid effect warning
        const timer = setTimeout(() => {
          setConfig((prev) => {
            if (JSON.stringify(prev) !== JSON.stringify(parsed)) return parsed;
            return prev;
          });
        }, 0);
        return () => clearTimeout(timer);
      } catch (e) {
        console.error('Error parsing broadcast config', e);
      }
    }
  }, [broadcastConfig]);

  const handleSave = () => {
    // Save as JSON string
    onUpdate('broadcast_config', JSON.stringify(config));
  };

  const isSaving = saving === 'broadcast_config';
  const PreviewIcon = TYPE_ICONS[config.type];

  return (
    <div className="admin-form-stack">
      <div className="admin-setting-row">
        <div>
          <strong>{t('admin.settings.broadcast.status_label')}</strong>
          <p>
            {config.active
              ? t('admin.settings.broadcast.active')
              : t('admin.settings.broadcast.inactive')}
          </p>
        </div>
        <label className="switch" htmlFor="broadcast-active-toggle">
          <input
            id="broadcast-active-toggle"
            type="checkbox"
            checked={config.active}
            aria-label={t('admin.settings.broadcast.title')}
            onChange={(e) => setConfig({ ...config, active: e.target.checked })}
          />
          <span className="slider round"></span>
        </label>
      </div>

      <div>
        <label htmlFor="broadcast-message" className="admin-label-premium">
          {t('admin.settings.broadcast.message_label')}
        </label>
        <input
          id="broadcast-message"
          className="admin-input-premium"
          value={config.message}
          onChange={(e) => setConfig({ ...config, message: e.target.value })}
          placeholder={t(
            'admin.settings.broadcast.placeholder',
            'Ej: Mantenimiento programado para el sábado a las 20:00',
          )}
        />
      </div>

      <div>
        <div className="admin-label-premium">{t('admin.settings.broadcast.type_label')}</div>
        <div className="admin-choice-row">
          {(['info', 'alert', 'error'] as const).map((type) => {
            const Icon = TYPE_ICONS[type];
            return (
              <button
                type="button"
                key={type}
                className="admin-chip"
                aria-pressed={config.type === type}
                onClick={() => setConfig({ ...config, type })}
              >
                <Icon size={18} color={getTypeColor(type)} aria-hidden="true" />
                {t(`admin.settings.broadcast.types.${type}`)}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="admin-label-premium">{t('admin.settings.broadcast.preview')}</div>
        {config.active ? (
          <div className="broadcast-preview" style={{ background: getTypeColor(config.type) }}>
            <PreviewIcon size={20} aria-hidden="true" />
            {config.message || t('admin.settings.broadcast.empty_msg')}
          </div>
        ) : (
          <div className="broadcast-preview off">
            {t('admin.settings.broadcast.disabled_msg', 'La alerta está desactivada')}
          </div>
        )}
      </div>

      <div className="admin-form-actions">
        <button
          type="button"
          className="modal-btn-primary"
          onClick={handleSave}
          disabled={isSaving}
        >
          <Save size={18} aria-hidden="true" />
          {isSaving
            ? t('admin.common.saving', 'Guardando...')
            : t('admin.settings.broadcast.save_btn', 'Guardar configuración')}
        </button>
      </div>
    </div>
  );
}
