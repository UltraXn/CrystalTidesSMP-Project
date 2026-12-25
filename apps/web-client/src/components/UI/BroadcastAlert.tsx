import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Info, AlertTriangle, XCircle, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { API_URL } from '../../utils/apiConfig';

interface BroadcastConfig {
  active: boolean;
  type: 'alert' | 'error' | 'info';
  message: string;
}

interface BroadcastAlertProps {
  mockConfig?: BroadcastConfig;
}

export default function BroadcastAlert({ mockConfig }: BroadcastAlertProps = {}) {
  const { t } = useTranslation();
  const [overrideConfig, setOverrideConfig] = useState<BroadcastConfig | null>(mockConfig ?? null);
  const [visible, setVisible] = useState(true);

  const { data: fetchedConfig = null } = useQuery<BroadcastConfig | null>({
    queryKey: ['broadcastAlertConfig'],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/settings`);
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.broadcast_config) {
        try {
          return typeof data.broadcast_config === 'string'
            ? JSON.parse(data.broadcast_config)
            : data.broadcast_config;
        } catch (e) {
          console.warn('BroadcastAlert: Failed to parse broadcast_config', e);
        }
      }
      return null;
    },
    staleTime: 30_000,
  });

  const config = overrideConfig ?? fetchedConfig;

  useEffect(() => {
    // Listen for real-time updates from Admin Panel
    const handleUpdate = (e: CustomEvent) => {
      try {
        const parsed = JSON.parse(e.detail);
        setOverrideConfig(parsed);
        setVisible(true); // Re-show if updated
      } catch (err) {
        console.error(err);
      }
    };

    window.addEventListener('broadcastChanged', handleUpdate as EventListener);
    return () => window.removeEventListener('broadcastChanged', handleUpdate as EventListener);
  }, []);

  if (!config || !config.active || !visible) return null;

  const getStyles = () => {
    switch (config.type) {
      case 'alert':
        return { bg: '#facc15', color: '#000', icon: <AlertTriangle aria-hidden="true" /> };
      case 'error':
        return { bg: '#dc2626', color: '#fff', icon: <XCircle aria-hidden="true" /> };
      default: // info
        return { bg: '#1d4ed8', color: '#fff', icon: <Info aria-hidden="true" /> };
    }
  };

  const style = getStyles();

  return (
    <div
      role="region"
      aria-label={t('common.announcement', 'Aviso del servidor')}
      style={{
        background: style.bg,
        color: style.color,
        padding: '0.6rem 3.5rem',
        textAlign: 'center',
        fontWeight: '600',
        fontSize: '0.95rem',
        position: 'relative',
        zIndex: 9999,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '0.5rem',
        boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
      }}
    >
      {style.icon}
      <span>{config.message}</span>
      <button
        aria-label={t('common.close_alert', 'Cerrar aviso')}
        type="button"
        onClick={() => setVisible(false)}
        className="active:scale-[0.96]"
        style={{
          position: 'absolute',
          right: '0.5rem',
          background: 'transparent',
          border: 'none',
          color: 'inherit',
          cursor: 'pointer',
          fontSize: '1rem',
          minWidth: '44px',
          minHeight: '44px',
          padding: '0.25rem',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '8px',
          transition: 'opacity 0.15s ease, transform 0.15s ease',
        }}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
