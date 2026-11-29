import { WikiArticle } from '../../../../services/wikiService';

type BossPhase = NonNullable<WikiArticle['boss_phases']>[number];

interface BossPhaseHeaderProps {
  phases: BossPhase[];
  selectedPhaseIdx: number;
  onSelectPhase: (idx: number) => void;
  onAddPhase: () => void;
}

export function BossPhaseHeader({
  phases,
  selectedPhaseIdx,
  onSelectPhase,
  onAddPhase,
}: Readonly<BossPhaseHeaderProps>) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '0.5rem',
        marginBottom: '0.8rem',
        borderBottom: '1px solid rgba(255,255,255,0.1)',
        paddingBottom: '0.6rem',
      }}
    >
      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
        {phases.map((phase, pIdx) => (
          <button
            key={`phase-selector-${phase.phase_number}-${pIdx}`}
            type="button"
            aria-pressed={selectedPhaseIdx === pIdx}
            onClick={() => onSelectPhase(pIdx)}
            style={{
              minHeight: '40px',
              padding: '0.35rem 0.75rem',
              borderRadius: '6px',
              fontSize: '0.78rem',
              fontWeight: 'bold',
              border: '1px solid',
              borderColor: selectedPhaseIdx === pIdx ? '#f87171' : 'rgba(255,255,255,0.16)',
              background: selectedPhaseIdx === pIdx ? 'rgba(239, 68, 68, 0.25)' : 'rgba(0,0,0,0.35)',
              color: selectedPhaseIdx === pIdx ? '#fca5a5' : '#cbd5e1',
              cursor: 'pointer',
            }}
          >
            🔥 {phase.phase_name || `Fase ${phase.phase_number}`} ({(phase.attacks || []).length})
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={onAddPhase}
        style={{
          minHeight: '40px',
          background: 'rgba(34, 197, 94, 0.2)',
          border: '1px solid rgba(74, 222, 128, 0.45)',
          color: '#86efac',
          padding: '0.35rem 0.8rem',
          borderRadius: '6px',
          fontSize: '0.78rem',
          fontWeight: 'bold',
          cursor: 'pointer',
        }}
      >
        + Añadir Fase
      </button>
    </div>
  );
}
