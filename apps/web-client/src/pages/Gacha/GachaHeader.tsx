import { AlertTriangle, CheckCircle, RefreshCcw, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GachaTier } from './types';

interface GachaHeaderProps {
  canAccessDev: boolean;
  isDevMode: boolean;
  setIsDevMode: (val: boolean) => void;
  testForceResult: 'random' | 'win' | 'loss';
  setTestForceResult: (val: 'random' | 'win' | 'loss') => void;
  forceDeduction: boolean;
  setForceDeduction: (val: boolean) => void;
  addFunds: (amount: number) => void;
  devBarRef: React.RefObject<HTMLDivElement | null>;
  GACHA_TIERS: GachaTier[];
  selectedTier: GachaTier;
  setSelectedTier: (tier: GachaTier) => void;
  isOpening: boolean;
}

export const GachaHeader: React.FC<Readonly<GachaHeaderProps>> = ({
  canAccessDev,
  isDevMode,
  setIsDevMode,
  testForceResult,
  setTestForceResult,
  forceDeduction,
  setForceDeduction,
  addFunds,
  devBarRef,
  GACHA_TIERS,
  selectedTier,
  setSelectedTier,
  isOpening,
}) => {
  const { t } = useTranslation();

  return (
    <header className="gacha-header" id="gacha_header">
      <h1 id="gacha_title">{t('gacha.hero_title')}</h1>
      <p id="gacha_sub">{t('gacha.hero_subtitle')}</p>
      {canAccessDev && (
        <div className="admin-toggle-wrapper">
          <button
            type="button"
            aria-pressed={isDevMode}
            aria-label={isDevMode ? t('gacha.admin.disable') : t('gacha.admin.enable')}
            className={`admin-mode-toggle ${isDevMode ? 'active' : ''}`}
            onClick={() => setIsDevMode(!isDevMode)}
          >
            <AlertTriangle size={14} aria-hidden="true" className="warn-icon" />
            <span className="toggle-label">
              {isDevMode ? t('gacha.admin.disable') : t('gacha.admin.enable')}
            </span>
          </button>
        </div>
      )}

      {canAccessDev && isDevMode && (
        <div className="dev-test-bar glass-morphism" ref={devBarRef}>
          <div className="dev-section result-mode">
            <span className="dev-label">{t('gacha.dev.forced_result', 'RESULTADO FORZADO:')}</span>
            <div className="dev-btn-group">
              {(['random', 'win', 'loss'] as const).map((mode) => (
                <button
                  aria-label={t('gacha.dev.mode_aria', 'Modo forzado: {{mode}}', {
                    mode: t('gacha.dev.' + mode),
                  })}
                  aria-pressed={testForceResult === mode}
                  type="button"
                  key={mode}
                  className={`dev-btn ${testForceResult === mode ? 'active' : ''} ${mode}`}
                  onClick={() => setTestForceResult(mode)}
                >
                  {mode === 'win' && <CheckCircle size={12} aria-hidden="true" />}
                  {mode === 'loss' && <XCircle size={12} aria-hidden="true" />}
                  {mode === 'random' && <RefreshCcw size={12} aria-hidden="true" />}
                  <span>{t('gacha.dev.' + mode)}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="dev-separator" aria-hidden="true"></div>
          <div className="dev-section consumption-mode">
            <span className="dev-label">{t('gacha.dev.real_consumption', 'CONSUMO REAL:')}</span>
            <button
              aria-label={t('gacha.dev.toggle_consumption', 'Alternar consumo real de saldo')}
              aria-pressed={forceDeduction}
              type="button"
              className={`dev-toggle-btn ${forceDeduction ? 'active' : ''}`}
              onClick={() => setForceDeduction(!forceDeduction)}
            >
              <div className="toggle-track" aria-hidden="true">
                <div className="toggle-thumb"></div>
              </div>
              <span>{t(forceDeduction ? 'gacha.dev.on' : 'gacha.dev.off')}</span>
            </button>
          </div>
          <div className="dev-separator" aria-hidden="true"></div>
          <div className="dev-section add-coins">
            <span className="dev-label">{t('gacha.dev.inject_funds', 'INYECTAR SALDO:')}</span>
            <div className="dev-btn-group">
              <button type="button" className="dev-btn add-btn" onClick={() => addFunds(500000)}>
                <span className="tabular-nums">{t('gacha.dev.add_small')}</span>
              </button>
              <button type="button" className="dev-btn add-btn" onClick={() => addFunds(5000000)}>
                <span className="tabular-nums">{t('gacha.dev.add_large')}</span>
              </button>
            </div>
          </div>
          <div className="dev-separator" aria-hidden="true"></div>
          <div className="dev-section quick-tiers">
            <span className="dev-label">{t('gacha.dev.test_machine', 'PROBAR MÁQUINA:')}</span>
            <div className="dev-btn-group">
              {GACHA_TIERS.map((tier) => (
                <button
                  aria-label={t('gacha.dev.select_machine', 'Seleccionar máquina {{name}}', {
                    name: tier.name,
                  })}
                  aria-pressed={selectedTier.id === tier.id}
                  type="button"
                  key={tier.id}
                  className={`dev-tier-btn ${selectedTier.id === tier.id ? 'active' : ''}`}
                  onClick={() => {
                    if (isOpening) return;
                    setSelectedTier(tier);
                    addFunds(tier.cost || 5000000);
                  }}
                  style={{ '--tier-color': tier.color } as React.CSSProperties}
                >
                  <div className="btn-stack">
                    <span className="tier-name">{tier.name}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
