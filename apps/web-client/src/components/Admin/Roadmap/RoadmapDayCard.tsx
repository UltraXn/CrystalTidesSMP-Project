import { Calendar, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { RoadmapDayConfig } from '../RoadmapAdminManager';

interface RoadmapDayCardProps {
  day: RoadmapDayConfig;
  index: number;
  onChange: <K extends keyof RoadmapDayConfig>(
    index: number,
    field: K,
    value: RoadmapDayConfig[K],
  ) => void;
}

export function RoadmapDayCard({
  day,
  index: idx,
  onChange: handleChange,
}: Readonly<RoadmapDayCardProps>) {
  const { t } = useTranslation();
  const isJackpot = day.day === 30;

  return (
    <div className={`roadmap-day-card ${isJackpot ? 'jackpot' : ''}`}>
      <div className="roadmap-day-head tabular-nums">
        {isJackpot ? (
          <Trophy size={16} aria-hidden="true" />
        ) : (
          <Calendar size={16} aria-hidden="true" />
        )}
        <span>
          {t('admin.roadmap.day_label', 'Día')} {day.day}
        </span>
        {isJackpot && (
          <span className="roadmap-day-badge">
            {t('admin.roadmap.jackpot_badge', 'JACKPOT X50')}
          </span>
        )}
      </div>

      <div className="wide">
        <label htmlFor={`roadmap-day-${day.day}-title`} className="admin-label-premium">
          {t('admin.roadmap.field_title', 'Título')}
        </label>
        <input
          id={`roadmap-day-${day.day}-title`}
          type="text"
          className="admin-input-premium"
          value={day.title}
          onChange={(e) => handleChange(idx, 'title', e.target.value)}
        />
      </div>

      <div className="wide">
        <label htmlFor={`roadmap-day-${day.day}-type`} className="admin-label-premium">
          {t('admin.roadmap.field_type', 'Tipo')}
        </label>
        <select
          id={`roadmap-day-${day.day}-type`}
          className="admin-select-premium"
          value={day.reward_type}
          onChange={(e) =>
            handleChange(idx, 'reward_type', e.target.value as RoadmapDayConfig['reward_type'])
          }
        >
          <option value="killucoins">{t('admin.roadmap.type_killucoins', 'KilluCoins')}</option>
          <option value="gacha_spin">{t('admin.roadmap.type_gacha', 'Tirada Gacha')}</option>
          <option value="achievement">{t('admin.roadmap.type_achievement', 'Logro Único')}</option>
        </select>
      </div>

      <div>
        <label htmlFor={`roadmap-day-${day.day}-value`} className="admin-label-premium">
          {t('admin.roadmap.field_value', 'Valor Base')}
        </label>
        <input
          id={`roadmap-day-${day.day}-value`}
          type="number"
          className="admin-input-premium tabular-nums"
          value={day.reward_value}
          onChange={(e) =>
            handleChange(idx, 'reward_value', e.target.value ? Number(e.target.value) : 0)
          }
        />
      </div>

      <div>
        <label htmlFor={`roadmap-day-${day.day}-multiplier`} className="admin-label-premium">
          {t('admin.roadmap.field_multiplier', 'Mult.')}
        </label>
        <input
          id={`roadmap-day-${day.day}-multiplier`}
          type="number"
          className="admin-input-premium tabular-nums"
          value={day.multiplier ?? 1}
          onChange={(e) =>
            handleChange(idx, 'multiplier', e.target.value ? Number(e.target.value) : 1)
          }
        />
      </div>
    </div>
  );
}
