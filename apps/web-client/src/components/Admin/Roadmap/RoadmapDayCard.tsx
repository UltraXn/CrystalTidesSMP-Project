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
    <div
      style={{
        padding: 16,
        borderRadius: 14,
        backgroundColor: isJackpot ? 'rgba(177, 80, 179, 0.18)' : 'rgba(15, 23, 42, 0.65)',
        border: isJackpot ? '1.5px solid #B150B3' : '1px solid rgba(255,255,255,0.12)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span
          className="tabular-nums"
          style={{
            fontWeight: 800,
            fontSize: 13,
            color: isJackpot ? '#E879F9' : '#2DD4BF',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          {isJackpot ? (
            <Trophy size={16} aria-hidden="true" />
          ) : (
            <Calendar size={14} aria-hidden="true" />
          )}{' '}
          {t('admin.roadmap.day_label', 'Día')} {day.day}
        </span>
        {isJackpot && (
          <span
            style={{
              fontSize: 10,
              fontWeight: 800,
              background: '#B150B3',
              color: '#FFF',
              padding: '2px 8px',
              borderRadius: 10,
            }}
          >
            {t('admin.roadmap.jackpot_badge', 'JACKPOT X50')}
          </span>
        )}
      </div>

      <div>
        <label
          htmlFor={`roadmap-day-${day.day}-title`}
          style={{
            display: 'block',
            fontSize: 11,
            fontWeight: 700,
            color: 'rgba(255,255,255,0.78)',
            textTransform: 'uppercase',
            marginBottom: 4,
          }}
        >
          {t('admin.roadmap.field_title', 'Título')}
        </label>
        <input
          id={`roadmap-day-${day.day}-title`}
          type="text"
          value={day.title}
          onChange={(e) => handleChange(idx, 'title', e.target.value)}
          style={{
            width: '100%',
            minHeight: 40,
            background: 'rgba(0,0,0,0.45)',
            border: '1px solid rgba(255,255,255,0.18)',
            borderRadius: 8,
            padding: '8px 10px',
            color: '#FFF',
            fontSize: 13,
            boxSizing: 'border-box',
          }}
        />
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ flex: 1 }}>
          <label
            htmlFor={`roadmap-day-${day.day}-type`}
            style={{
              display: 'block',
              fontSize: 11,
              fontWeight: 700,
              color: 'rgba(255,255,255,0.78)',
              textTransform: 'uppercase',
              marginBottom: 4,
            }}
          >
            {t('admin.roadmap.field_type', 'Tipo')}
          </label>
          <select
            id={`roadmap-day-${day.day}-type`}
            value={day.reward_type}
            onChange={(e) =>
              handleChange(idx, 'reward_type', e.target.value as RoadmapDayConfig['reward_type'])
            }
            style={{
              width: '100%',
              minHeight: 40,
              background: '#0F172A',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRadius: 8,
              padding: '8px',
              color: '#FFF',
              fontSize: 12.5,
              boxSizing: 'border-box',
            }}
          >
            <option value="killucoins">{t('admin.roadmap.type_killucoins', 'KilluCoins')}</option>
            <option value="gacha_spin">{t('admin.roadmap.type_gacha', 'Tirada Gacha')}</option>
            <option value="achievement">
              {t('admin.roadmap.type_achievement', 'Logro Único')}
            </option>
          </select>
        </div>

        <div style={{ flex: 1 }}>
          <label
            htmlFor={`roadmap-day-${day.day}-value`}
            style={{
              display: 'block',
              fontSize: 11,
              fontWeight: 700,
              color: 'rgba(255,255,255,0.78)',
              textTransform: 'uppercase',
              marginBottom: 4,
            }}
          >
            {t('admin.roadmap.field_value', 'Valor Base')}
          </label>
          <input
            id={`roadmap-day-${day.day}-value`}
            type="number"
            value={day.reward_value}
            onChange={(e) =>
              handleChange(idx, 'reward_value', e.target.value ? Number(e.target.value) : 0)
            }
            style={{
              width: '100%',
              minHeight: 40,
              background: 'rgba(0,0,0,0.45)',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRadius: 8,
              padding: '8px',
              color: '#FFF',
              fontSize: 13,
              fontVariantNumeric: 'tabular-nums',
              boxSizing: 'border-box',
            }}
          />
        </div>

        <div style={{ width: 70 }}>
          <label
            htmlFor={`roadmap-day-${day.day}-multiplier`}
            style={{
              display: 'block',
              fontSize: 11,
              fontWeight: 700,
              color: 'rgba(255,255,255,0.78)',
              textTransform: 'uppercase',
              marginBottom: 4,
            }}
          >
            {t('admin.roadmap.field_multiplier', 'Mult.')}
          </label>
          <input
            id={`roadmap-day-${day.day}-multiplier`}
            type="number"
            value={day.multiplier ?? 1}
            onChange={(e) =>
              handleChange(idx, 'multiplier', e.target.value ? Number(e.target.value) : 1)
            }
            style={{
              width: '100%',
              minHeight: 40,
              background: 'rgba(0,0,0,0.45)',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRadius: 8,
              padding: '8px',
              color: '#2DD4BF',
              fontWeight: 700,
              fontSize: 13,
              fontVariantNumeric: 'tabular-nums',
              boxSizing: 'border-box',
            }}
          />
        </div>
      </div>
    </div>
  );
}
