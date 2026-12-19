import { useTranslation } from 'react-i18next';
import { Donor } from './DonorFormModal';

interface DonorPreviewCardProps {
  formData: Donor;
}

export function DonorPreviewCard({ formData }: Readonly<DonorPreviewCardProps>) {
  const { t } = useTranslation();
  const resolvedAvatarSrc = formData.isPremium
    ? `https://mc-heads.net/avatar/${formData.name || 'Steve'}/64`
    : formData.skinUrl?.trim() || 'https://mc-heads.net/avatar/Steve/64';

  return (
    <div className="donor-preview-pane">
      <span
        style={{
          fontSize: '0.75rem',
          fontWeight: 900,
          color: 'rgba(255,255,255,0.72)',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
        }}
      >
        {t('admin.donors.form.preview', 'Vista previa')}
      </span>
      <div
        className="donor-card-premium"
        style={{
          width: '100%',
          pointerEvents: 'none',
          background: 'rgba(255,255,255,0.03)',
        }}
      >
        <div className="donor-card-header">
          <div className="donor-avatar-wrapper">
            <img
              className="donor-avatar"
              src={resolvedAvatarSrc}
              alt={formData.name || t('admin.donors.form.preview', 'Vista previa')}
              onError={(e) => {
                e.currentTarget.src = 'https://mc-heads.net/avatar/Steve/64';
              }}
            />
          </div>
          <div className="donor-info">
            <h4 className="donor-name">{formData.name || 'New Donor'}</h4>
            <div className="donor-ranks">
              {formData.ranks.map((r) => (
                <span key={r} className="donor-rank-badge">
                  {r}
                </span>
              ))}
            </div>
          </div>
        </div>
        <p className="donor-description" style={{ fontSize: '0.8rem' }}>
          "{formData.description || 'Description goes here...'}"
        </p>
      </div>
    </div>
  );
}
