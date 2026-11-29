import React, { useState } from 'react';
import { Sliders, ToggleLeft, ToggleRight } from 'lucide-react';

export const TogglesSection: React.FC = () => {
  const [toggleState1, setToggleState1] = useState(true);
  const [toggleState2, setToggleState2] = useState(false);
  const [toggleState3, setToggleState3] = useState(true);

  return (
    <div className="space-y-5 rounded-2xl border border-white/10 bg-[#0c0714] p-6 shadow-2xl">
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Sliders className="size-4 text-purple-400" aria-hidden="true" />
          <h3 className="text-sm font-bold text-white">Switches de Mods & Opciones</h3>
        </div>
        <span className="font-mono text-[11px] uppercase text-slate-300">Interactive State</span>
      </div>

      <div className="space-y-3">
        {/* Switch 1 */}
        <button
          type="button"
          role="switch"
          aria-checked={toggleState1}
          onClick={() => setToggleState1(!toggleState1)}
          className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-left transition-colors hover:border-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
        >
          <div>
            <div className="text-xs font-bold text-white">Sodium / Embeddium Engine</div>
            <div className="text-xs text-slate-300">
              Optimizador de renderizado y chunks (+140% FPS)
            </div>
          </div>
          {toggleState1 ? (
            <ToggleRight aria-hidden="true" className="size-7 shrink-0 text-teal-400 drop-shadow-[0_0_8px_rgba(45,212,191,0.5)] transition-transform" />
          ) : (
            <ToggleLeft aria-hidden="true" className="size-7 shrink-0 text-slate-400 transition-transform" />
          )}
        </button>

        {/* Switch 2 */}
        <button
          type="button"
          role="switch"
          aria-checked={toggleState2}
          onClick={() => setToggleState2(!toggleState2)}
          className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-left transition-colors hover:border-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
        >
          <div>
            <div className="text-xs font-bold text-white">Iris Shaders (Sildur's Vibrant)</div>
            <div className="text-xs text-slate-300">Soporte nativo para sombreadores PBR</div>
          </div>
          {toggleState2 ? (
            <ToggleRight aria-hidden="true" className="size-7 shrink-0 text-purple-400 drop-shadow-[0_0_8px_rgba(168,85,247,0.5)] transition-transform" />
          ) : (
            <ToggleLeft aria-hidden="true" className="size-7 shrink-0 text-slate-400 transition-transform" />
          )}
        </button>

        {/* Switch 3 */}
        <button
          type="button"
          role="switch"
          aria-checked={toggleState3}
          onClick={() => setToggleState3(!toggleState3)}
          className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-left transition-colors hover:border-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
        >
          <div>
            <div className="text-xs font-bold text-white">Sincronización Automática en la Nube</div>
            <div className="text-xs text-slate-300">
              Respaldo instantáneo de capas y presets
            </div>
          </div>
          {toggleState3 ? (
            <ToggleRight aria-hidden="true" className="size-7 shrink-0 text-teal-400 drop-shadow-[0_0_8px_rgba(45,212,191,0.5)] transition-transform" />
          ) : (
            <ToggleLeft aria-hidden="true" className="size-7 shrink-0 text-slate-400 transition-transform" />
          )}
        </button>
      </div>
    </div>
  );
};
