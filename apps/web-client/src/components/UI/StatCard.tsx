import React from 'react';

export interface StatCardProps {
  title: string;
  value: React.ReactNode;
  percent: string;
  color?: string;
  icon: React.ReactNode;
}
export function StatCard({
  title,
  value,
  percent,
  color = 'var(--accent)',
  icon,
}: Readonly<StatCardProps>) {
  const isHex = typeof color === 'string' && color.startsWith('#') && color.length === 7;
  const iconBg = isHex
    ? `rgba(${Number.parseInt(color.slice(1, 3), 16)}, ${Number.parseInt(color.slice(3, 5), 16)}, ${Number.parseInt(color.slice(5, 7), 16)}, 0.1)`
    : `color-mix(in srgb, ${color} 10%, transparent)`;
  const iconBorder = isHex ? `${color}20` : `color-mix(in srgb, ${color} 20%, transparent)`;

  return (
    <div
      style={{
        background: '#111316',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '18px',
        padding: '1.25rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'start',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <h4
          style={{
            margin: 0,
            color: 'rgba(255,255,255,0.78)',
            fontSize: '0.875rem',
            fontWeight: 500,
          }}
        >
          {title}
        </h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <span
            style={{
              fontSize: '1.625rem',
              fontWeight: 700,
              color: '#fff',
              lineHeight: 1,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {value}
          </span>
          <span
            style={{
              color: color,
              fontSize: '0.8125rem',
              fontWeight: 500,
              fontVariantNumeric: 'tabular-nums',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            {percent}
          </span>
        </div>
      </div>
      <div
        aria-hidden="true"
        style={{
          background: iconBg,
          width: '44px',
          height: '44px',
          flexShrink: 0,
          borderRadius: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: color,
          fontSize: '1.25rem',
          border: `1px solid ${iconBorder}`,
        }}
      >
        {icon}
      </div>
    </div>
  );
}

export default StatCard;
