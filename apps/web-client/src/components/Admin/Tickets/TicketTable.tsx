import { useMemo } from 'react';
import { Users, Eye, Ticket as TicketIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../../utils/date';
import { Ticket } from './types';
import { PriorityBadge, StatusBadge } from './Shared';
import Loader from '../../UI/Loader';

const CELL_PADDING = '1.5rem 1rem';
const TEXT_MUTED_75 = 'rgba(255,255,255,0.75)';

interface TicketTableProps {
  tickets: Ticket[];
  loading: boolean;
  selectedTicketIds: number[];
  toggleSelectAll: () => void;
  toggleSelectTicket: (id: number) => void;
  onViewTicket: (ticket: Ticket) => void;
}

export default function TicketTable({
  tickets,
  loading,
  selectedTicketIds,
  toggleSelectAll,
  toggleSelectTicket,
  onViewTicket,
}: Readonly<TicketTableProps>) {
  const { t } = useTranslation();
  const selectedSet = useMemo(() => new Set(selectedTicketIds), [selectedTicketIds]);

  if (loading) {
    return (
      <div style={{ padding: '4rem', display: 'flex', justifyContent: 'center' }}>
        <Loader text={t('admin.tickets.searching', 'Buscando tickets...')} minimal size={40} />
      </div>
    );
  }

  if (tickets.length === 0) {
    return (
      <div style={{ padding: '4rem', textAlign: 'center', color: 'rgba(255,255,255,0.72)' }}>
        <TicketIcon size={48} style={{ marginBottom: '1rem', opacity: 0.7 }} aria-hidden="true" />
        <p style={{ fontSize: '1.1rem' }}>
          {t('admin.tickets.empty', 'No se encontraron tickets')}
        </p>
      </div>
    );
  }

  return (
    <div style={{ overflowX: 'auto', scrollbarGutter: 'stable', overscrollBehaviorX: 'contain' }}>
      <table className="admin-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr
            style={{
              borderBottom: '1px solid rgba(255,255,255,0.08)',
              background: 'rgba(255,255,255,0.02)',
            }}
          >
            <th scope="col" style={{ width: '50px', padding: CELL_PADDING, textAlign: 'center' }}>
              <input
                aria-label={t('admin.tickets.select_all', 'Seleccionar todos los tickets')}
                type="checkbox"
                checked={tickets.length > 0 && selectedTicketIds.length === tickets.length}
                onChange={toggleSelectAll}
                style={{ cursor: 'pointer', accentColor: 'var(--accent)' }}
              />
            </th>
            <th
              scope="col"
              style={{
                padding: CELL_PADDING,
                textAlign: 'left',
                color: TEXT_MUTED_75,
                fontSize: '0.8rem',
                textTransform: 'uppercase',
                letterSpacing: '1px',
              }}
            >
              {t('admin.tickets.table.id', 'ID')}
            </th>
            <th
              scope="col"
              style={{
                padding: CELL_PADDING,
                textAlign: 'left',
                color: TEXT_MUTED_75,
                fontSize: '0.8rem',
                textTransform: 'uppercase',
                letterSpacing: '1px',
              }}
            >
              {t('admin.tickets.table.user', 'Usuario')}
            </th>
            <th
              scope="col"
              style={{
                padding: CELL_PADDING,
                textAlign: 'left',
                color: TEXT_MUTED_75,
                fontSize: '0.8rem',
                textTransform: 'uppercase',
                letterSpacing: '1px',
              }}
            >
              {t('admin.tickets.table.subject', 'Asunto')}
            </th>
            <th
              scope="col"
              style={{
                padding: CELL_PADDING,
                textAlign: 'left',
                color: TEXT_MUTED_75,
                fontSize: '0.8rem',
                textTransform: 'uppercase',
                letterSpacing: '1px',
                width: '120px',
              }}
            >
              {t('admin.tickets.table.priority', 'Prioridad')}
            </th>
            <th
              scope="col"
              style={{
                padding: CELL_PADDING,
                textAlign: 'left',
                color: TEXT_MUTED_75,
                fontSize: '0.8rem',
                textTransform: 'uppercase',
                letterSpacing: '1px',
                width: '120px',
              }}
            >
              {t('admin.tickets.table.status', 'Estado')}
            </th>
            <th
              scope="col"
              style={{
                padding: CELL_PADDING,
                textAlign: 'left',
                color: TEXT_MUTED_75,
                fontSize: '0.8rem',
                textTransform: 'uppercase',
                letterSpacing: '1px',
                width: '150px',
              }}
            >
              {t('admin.tickets.table.date', 'Fecha')}
            </th>
            <th
              scope="col"
              style={{
                padding: CELL_PADDING,
                textAlign: 'right',
                color: TEXT_MUTED_75,
                fontSize: '0.8rem',
                textTransform: 'uppercase',
                letterSpacing: '1px',
                width: '80px',
              }}
            >
              {t('admin.tickets.table.action', 'Acción')}
            </th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticketItem) => (
            <tr
              key={ticketItem.id}
              onClick={() => onViewTicket(ticketItem)}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
                  e.preventDefault();
                  onViewTicket(ticketItem);
                }
              }}
              tabIndex={0}
              className="hover-bg-glass focus:outline-hidden focus:ring-1 focus:ring-cyan-400"
              style={{
                cursor: 'pointer',
                borderBottom: '1px solid rgba(255,255,255,0.04)',
                background: selectedSet.has(ticketItem.id)
                  ? 'color-mix(in oklab, var(--accent) 8%, transparent)'
                  : 'transparent',
                transition: 'background-color 0.2s ease',
              }}
            >
              <td style={{ textAlign: 'center', padding: '1rem' }}>
                <input
                  aria-label={t(
                    'admin.tickets.select_ticket',
                    `Seleccionar ticket #${ticketItem.id}`,
                    { id: ticketItem.id },
                  )}
                  type="checkbox"
                  checked={selectedSet.has(ticketItem.id)}
                  onChange={() => toggleSelectTicket(ticketItem.id)}
                  onClick={(e) => e.stopPropagation()}
                  style={{ cursor: 'pointer', accentColor: 'var(--accent)' }}
                />
              </td>
              <td
                style={{
                  fontFamily: 'monospace',
                  fontVariantNumeric: 'tabular-nums',
                  color: 'var(--accent)',
                  fontWeight: 'bold',
                  padding: '1rem',
                }}
              >
                #{ticketItem.id}
              </td>
              <td style={{ color: '#ccc', fontSize: '0.95rem', padding: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                  {ticketItem.profiles?.avatar_url ? (
                    <img
                      src={ticketItem.profiles.avatar_url}
                      alt=""
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        objectFit: 'cover',
                        border: '1px solid rgba(255,255,255,0.1)',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        background: 'rgba(255,255,255,0.1)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Users size={14} color="#cbd5e1" aria-hidden="true" />
                    </div>
                  )}
                  <span style={{ fontWeight: '500' }}>
                    {ticketItem.profiles?.username ?? ticketItem.user_id?.substring(0, 8) ?? 'Anon'}
                  </span>
                </div>
              </td>
              <td style={{ fontWeight: '600', color: '#fff', padding: '1rem' }}>
                {ticketItem.subject}
              </td>
              <td style={{ padding: '1rem' }}>
                <PriorityBadge priority={ticketItem.priority} />
              </td>
              <td style={{ padding: '1rem' }}>
                <StatusBadge status={ticketItem.status} />
              </td>
              <td
                style={{
                  color: TEXT_MUTED_75,
                  fontSize: '0.85rem',
                  fontVariantNumeric: 'tabular-nums',
                  padding: '1rem',
                }}
              >
                {formatDate(ticketItem.created_at)}
              </td>
              <td style={{ padding: '1rem', textAlign: 'right' }}>
                <button
                  type="button"
                  aria-label={`${t('admin.tickets.view_details_tooltip', 'Ver detalles')} #${ticketItem.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewTicket(ticketItem);
                  }}
                  className="hover-scale"
                  style={{
                    minWidth: '40px',
                    minHeight: '40px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0.5rem',
                    border: '1px solid rgba(255,255,255,0.16)',
                    background: 'rgba(255,255,255,0.06)',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    color: 'var(--accent)',
                  }}
                  title={t('admin.tickets.view_details_tooltip', 'Ver detalles')}
                >
                  <Eye size={16} aria-hidden="true" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
