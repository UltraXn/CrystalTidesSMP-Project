import React from 'react';
import type { ScreenItem } from './screenShowcaseData';
import { ScreenIcon } from './ScreenIcon';

export interface ScreenSelectorStripProps {
  screens: ScreenItem[];
  activeScreen: number;
  onSelectScreen: (index: number) => void;
}

export const ScreenSelectorStrip: React.FC<Readonly<ScreenSelectorStripProps>> = ({
  screens,
  activeScreen,
  onSelectScreen,
}) => {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {screens.map((s, idx) => {
        const isActive = activeScreen === idx;
        return (
          <button
            key={s.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectScreen(idx)}
            aria-label={s.title}
            className={`flex min-h-11 cursor-pointer flex-col justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) ${
              isActive
                ? 'border-teal-500/50 bg-[#130b1e] shadow-lg shadow-teal-500/10 ring-1 ring-teal-500/30'
                : 'border-white/15 bg-[#09050e]/90 hover:border-white/25 hover:bg-white/5'
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`font-mono text-xs font-bold tabular-nums ${isActive ? 'text-teal-300' : 'text-slate-300'}`}
              >
                {s.num}
              </span>
              <span
                aria-hidden="true"
                className={`rounded-lg p-1.5 ${isActive ? 'bg-teal-500/20 text-teal-300' : 'bg-white/5 text-slate-300'}`}
              >
                <ScreenIcon iconName={s.iconName} />
              </span>
            </div>
            <div>
              <div className={`text-xs font-bold ${isActive ? 'text-white' : 'text-slate-200'}`}>
                {s.title.split('&')[0]}
              </div>
              <div className="truncate text-xs text-slate-300">{s.subtitle}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
};
