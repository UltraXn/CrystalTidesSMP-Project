import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { LoadingRegion, RowBones } from '../Skeletons/SkeletonBlocks';
import { Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  roadmapConfigResponseSchema,
  updateRoadmapConfigResponseSchema,
  type RoadmapConfigResponse,
} from '@crystaltides/shared';
import { apiRequest } from '../../services/apiClient';
import { API_ERROR_CODES, ApiError, getApiErrorMessage } from '../../services/apiError';
import { RoadmapDayCard } from './Roadmap/RoadmapDayCard';

export type RoadmapDayConfig = RoadmapConfigResponse['data'][number];

const saveRoadmapConfig = (days: RoadmapDayConfig[]) =>
  apiRequest('/roadmap/admin/config', updateRoadmapConfigResponseSchema, {
    auth: 'admin',
    method: 'PUT',
    body: JSON.stringify({ days }),
  });

export default function RoadmapAdminManager() {
  const { t } = useTranslation();
  const [msg, setMsg] = useState<string | null>(null);

  const {
    data: daysData = [],
    isLoading: loading,
    error: loadError,
  } = useQuery<RoadmapDayConfig[]>({
    queryKey: ['roadmapAdminConfig'],
    queryFn: async ({ signal }) => {
      const { data } = await apiRequest('/roadmap/config', roadmapConfigResponseSchema, {
        auth: 'public',
        signal,
      });
      return data;
    },
    staleTime: 60_000,
  });

  const [daysOverride, setDaysOverride] = useState<RoadmapDayConfig[] | null>(null);
  const days = daysOverride ?? daysData;

  const handleChange = <K extends keyof RoadmapDayConfig>(
    index: number,
    field: K,
    value: RoadmapDayConfig[K],
  ) => {
    const updated = [...days];
    updated[index] = { ...updated[index], [field]: value };
    setDaysOverride(updated);
  };

  const { mutate: save, isPending: saving } = useMutation({ mutationFn: saveRoadmapConfig });

  const describeSaveError = (error: Error): string => {
    if (error instanceof ApiError && error.code === API_ERROR_CODES.NETWORK) {
      return t('admin.roadmap.save_conn_error', 'Error de conexión al guardar.');
    }
    const title = t('admin.roadmap.save_error', 'Error guardando configuración.');
    return `${title} ${getApiErrorMessage(t, error)}`;
  };

  const handleSave = () => {
    setMsg(null);
    save(days, {
      onSuccess: () =>
        setMsg(
          t('admin.roadmap.save_success', 'Configuración de Roadmap actualizada correctamente.'),
        ),
      onError: (error) => {
        console.error('Save error:', error);
        setMsg(describeSaveError(error));
      },
    });
  };

  if (loading) {
    return (
      <LoadingRegion
        label={t('admin.roadmap.loading', 'Cargando Gestor de Recompensas del Roadmap...')}
      >
        <RowBones />
      </LoadingRegion>
    );
  }

  // Without the stored calendar there is nothing to edit, and saving would send an empty one.
  if (loadError && days.length === 0) {
    return (
      <div role="alert" style={{ padding: 40, textAlign: 'center', color: '#fca5a5' }}>
        {getApiErrorMessage(t, loadError)}
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="admin-toolbar">
        <p className="admin-section-intro">
          {t(
            'admin.roadmap.subtitle',
            'Configura los KilluCoins, tiradas de Gacha y el Logro Único Legendario del Día 30 para el Launcher.',
          )}
        </p>

        <button
          aria-label={t('admin.roadmap.save_aria', 'Guardar configuración del roadmap')}
          aria-busy={saving}
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="btn-primary"
        >
          <Save size={16} aria-hidden="true" />{' '}
          {saving
            ? t('admin.roadmap.saving', 'Guardando...')
            : t('admin.roadmap.save_btn', 'Guardar Cambios')}
        </button>
      </div>

      {msg && (
        <output
          aria-live="polite"
          style={{
            display: 'block',
            padding: '12px 16px',
            borderRadius: 14,
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.16)',
            color: '#fff',
            fontSize: '0.9375rem',
          }}
        >
          {msg}
        </output>
      )}

      {/* Grid 30 días */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: 16,
        }}
      >
        {days.map((day, idx) => (
          <RoadmapDayCard key={day.day} day={day} index={idx} onChange={handleChange} />
        ))}
      </div>
    </div>
  );
}
