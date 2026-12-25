import {
  Edit2,
  Trash2,
  Globe,
  X,
  CircleDollarSign,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LoadingRegion, TableBones } from '../../Skeletons/SkeletonBlocks';
import { formatDate } from '../../../utils/date';
import { Donation } from './types';

interface DonationsTableProps {
  donations: Donation[];
  loading: boolean;
  onEdit: (donation: Donation) => void;
  onDelete: (id: number) => void;
  page: number;
  totalPages: number;
  setPage: (page: number | ((prev: number) => number)) => void;
}

export default function DonationsTable({
  donations,
  loading,
  onEdit,
  onDelete,
  page,
  totalPages,
  setPage,
}: Readonly<DonationsTableProps>) {
  const { t } = useTranslation();
  const donorName = (donation: Donation) => donation.from_name || t('admin.donations.anonymous');

  if (loading && donations.length === 0) {
    return (
      <LoadingRegion>
        <TableBones />
      </LoadingRegion>
    );
  }

  if (donations.length === 0) {
    return (
      <div className="empty-donations">
        <div className="empty-icon-pulse">
          <CircleDollarSign aria-hidden="true" />
        </div>
        <h4 style={{ color: '#fff', margin: 0 }}>{t('admin.donations.empty')}</h4>
        <p
          style={{
            color: 'rgba(255,255,255,0.72)',
            maxWidth: '300px',
            margin: 0,
          }}
        >
          {t(
            'admin.donations.empty_desc',
            'No hay registros de donaciones que coincidan con tu búsqueda.',
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="donations-table-wrapper">
      <div
        tabIndex={0}
        role="region"
        aria-label={t('admin.donations.table_label', 'Tabla de donaciones')}
        style={{
          flex: 1,
          overflowX: 'auto',
          scrollbarGutter: 'stable',
          overscrollBehaviorX: 'contain',
        }}
      >
        <table className="premium-table">
          <thead>
            <tr>
              <th scope="col">{t('admin.tickets.table.user')}</th>
              <th scope="col">{t('admin.donations.form.message')}</th>
              <th scope="col">{t('admin.donations.form.amount')}</th>
              <th scope="col">{t('admin.tickets.table.date')}</th>
              <th scope="col">{t('admin.tickets.table.status')}</th>
              <th scope="col" style={{ textAlign: 'right' }}>
                {t('admin.donations.table.actions', 'Acciones')}
              </th>
            </tr>
          </thead>
          <tbody>
            {donations.map((donation) => (
              <tr key={donation.id}>
                <td aria-label={donorName(donation)}>
                  <div className="donor-cell">
                    <div className="donor-mini-avatar">
                      {donation.from_name ? donation.from_name.charAt(0).toUpperCase() : '?'}
                    </div>
                    <div className="donor-name-link">
                      <span className="donor-name-text">{donorName(donation)}</span>
                      <span className="donor-email-text">{donation.buyer_email ?? '---'}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <div className={`message-cell ${!donation.message ? 'empty' : ''}`}>
                    {donation.message || t('admin.donations.no_msg')}
                  </div>
                </td>
                <td>
                  <div
                    className={`donation-amount-badge ${Number(donation.amount) >= 50 ? 'high' : ''}`}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {donation.currency} {Number(donation.amount || 0).toFixed(2)}
                  </div>
                </td>
                <td>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.6rem',
                      color: 'rgba(255,255,255,0.74)',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    <Calendar size={12} aria-hidden="true" />
                    {donation.created_at ? formatDate(donation.created_at) : '---'}
                  </div>
                </td>
                <td>
                  <span className={`visibility-badge ${donation.is_public ? 'public' : 'private'}`}>
                    {donation.is_public ? (
                      <Globe size={10} aria-hidden="true" />
                    ) : (
                      <X size={10} aria-hidden="true" />
                    )}
                    {donation.is_public
                      ? t('admin.donations.public')
                      : t('admin.donations.private')}
                  </span>
                </td>
                <td style={{ textAlign: 'right' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: '0.6rem',
                    }}
                  >
                    <button
                      aria-label={t(
                        'admin.donations.edit_donation',
                        `Editar donación de ${donorName(donation)}`,
                        { name: donorName(donation) },
                      )}
                      type="button"
                      onClick={() => onEdit(donation)}
                      className="donor-btn-action edit"
                      title={t('admin.polls.edit_btn')}
                    >
                      <Edit2 size={14} aria-hidden="true" />
                    </button>
                    <button
                      aria-label={t(
                        'admin.donations.delete_donation',
                        `Eliminar donación de ${donorName(donation)}`,
                        { name: donorName(donation) },
                      )}
                      type="button"
                      onClick={() => onDelete(donation.id)}
                      className="donor-btn-action delete"
                      title={t('admin.donors.delete_btn')}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="premium-pagination">
          <button
            aria-label={t('common.prev_page', 'Página anterior')}
            type="button"
            className="page-btn"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            <ChevronLeft size={12} aria-hidden="true" />
          </button>
          <div className="page-info">
            {t('admin.donations.page_label', 'PÁGINA')} <span className="tabular-nums">{page}</span>{' '}
            {t('admin.donations.of_label', 'DE')} <span className="tabular-nums">{totalPages}</span>
          </div>
          <button
            aria-label={t('common.next_page', 'Página siguiente')}
            type="button"
            className="page-btn"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
          >
            <ChevronRight size={12} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
